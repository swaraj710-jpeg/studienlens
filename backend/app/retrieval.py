from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from qdrant_client import QdrantClient, models
from rank_bm25 import BM25Okapi

from .config import settings
from .embeddings import create_client, embed_texts

COLLECTION_NAME = "studienlens_chunks"
BM25_CORPUS_NAME = "bm25_corpus.json"
TOKEN_PATTERN = re.compile(r"\d+(?:[.,]\d+)?|[^\W\d_]+|§", re.UNICODE)
STOPWORDS = {
    "what", "is", "the", "in", "a", "an", "of", "to", "for", "and", "or",
    "how", "do", "does", "can", "i", "der", "die", "das", "ist", "und",
    "oder", "wie", "kann", "ich", "ein", "eine", "einer", "eines", "mit",
    "im", "in", "zu", "von", "den", "dem", "des", "was", "wer", "wann",
    "universität", "university", "uni", "tu", "kassel", "dortmund",
}
UNIVERSITY_NAME_PATTERN = re.compile(
    r"\b(?:Technische\s+Universität|Technische\s+Universitaet|"
    r"Universität|Universitaet|University\s+of|Fachhochschule|"
    r"Hochschule|TU|FH)\s+([A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]{2,})",
    re.IGNORECASE,
)
NON_UNIVERSITY_NAME_TOKENS = {
    "master", "exam", "data", "po", "applied", "science", "sciences",
}


def tokenize(text: str) -> list[str]:
    return [
        token.casefold()
        for token in TOKEN_PATTERN.findall(text)
        if token.casefold() not in STOPWORDS
    ]


def normalize_filter(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    return None if normalized.casefold() in {"", "all", "all universities", "auto"} else normalized


def _matches_filters(payload: dict[str, Any], filters: dict[str, str | None]) -> bool:
    return all(
        expected is None or payload.get(field) == expected
        for field, expected in filters.items()
    )


@dataclass(frozen=True)
class RetrievedChunk:
    payload: dict[str, Any]
    dense_rank: int | None
    sparse_rank: int | None
    rrf_score: float
    rerank_score: float
    cosine_score: float | None


class RetrievalEngine:
    def __init__(self) -> None:
        settings.resolved_qdrant_path.mkdir(parents=True, exist_ok=True)
        self.client = QdrantClient(path=str(settings.resolved_qdrant_path))
        corpus_path = settings.resolved_qdrant_path / BM25_CORPUS_NAME
        self.corpus: list[dict[str, Any]] = self._load_corpus(corpus_path)

    @property
    def chunk_count(self) -> int:
        return len(self.corpus)

    @property
    def indexed_doc_count(self) -> int:
        return len({
            str(item.get("doc_id"))
            for item in self.corpus
            if item.get("doc_id")
        })

    def indexed_documents(self) -> dict[str, dict[str, Any]]:
        indexed: dict[str, dict[str, Any]] = {}
        for item in self.corpus:
            doc_id = str(item.get("doc_id", ""))
            if not doc_id:
                continue
            total_pages = int(item.get("total_pages", item.get("page_count", 0)))
            existing = indexed.setdefault(doc_id, {"page_count": 0})
            existing["page_count"] = max(existing["page_count"], total_pages)
        return indexed

    @staticmethod
    def _load_corpus(path: Path) -> list[dict[str, Any]]:
        if not path.is_file():
            return []
        with path.open("r", encoding="utf-8") as corpus_file:
            corpus = json.load(corpus_file)
        if not isinstance(corpus, list):
            raise ValueError(f"{path} must contain a JSON array.")
        return corpus

    def close(self) -> None:
        self.client.close()

    def _mentioned_universities(self, query: str) -> set[str]:
        indexed_names = {
            str(item.get("university", "")).strip()
            for item in self.corpus
            if item.get("university")
        }
        mentioned = {
            name
            for name in indexed_names
            if re.search(rf"(?<!\w){re.escape(name)}(?!\w)", query, re.IGNORECASE)
        }
        aliases = {
            "University of Kassel": (r"\bkassel\b",),
            "TU Dortmund": (r"\bdortmund\b", r"\btu\s+do\b"),
        }
        for university, patterns in aliases.items():
            if university in indexed_names and any(
                re.search(pattern, query, re.IGNORECASE) for pattern in patterns
            ):
                mentioned.add(university)
        return mentioned

    def university_scope(self, query: str, university: str | None = None) -> str | None:
        explicit_filter = normalize_filter(university)
        if explicit_filter is not None:
            return explicit_filter
        mentioned = self._mentioned_universities(query)
        return next(iter(mentioned)) if len(mentioned) == 1 else None

    def unindexed_university_name(self, query: str) -> str | None:
        indexed_names = {
            str(item.get("university", "")).strip()
            for item in self.corpus
            if item.get("university")
        }
        if self._mentioned_universities(query):
            return None

        indexed_tokens = {
            token.casefold()
            for university in indexed_names
            for token in re.findall(r"[A-Za-zÄÖÜäöüß-]+", university)
        }
        detected = {
            match.group(1).strip()
            for match in UNIVERSITY_NAME_PATTERN.finditer(query)
            if match.group(1).casefold() not in NON_UNIVERSITY_NAME_TOKENS
        }
        unknown = [
            name for name in detected
            if name.casefold() not in indexed_tokens
        ]
        return unknown[0] if unknown else None

    def search(
        self,
        query: str,
        university: str | None = None,
        doc_type: str | None = None,
    ) -> list[RetrievedChunk]:
        filters = {
            "university": self.university_scope(query, university),
            "doc_type": normalize_filter(doc_type),
        }
        dense_points: list[Any] = []
        collection_exists = self.client.collection_exists(COLLECTION_NAME)

        if collection_exists:
            vector = embed_texts(create_client(), [query], "RETRIEVAL_QUERY")[0]
            conditions = [
                models.FieldCondition(key=field, match=models.MatchValue(value=value))
                for field, value in filters.items()
                if value is not None
            ]
            response = self.client.query_points(
                collection_name=COLLECTION_NAME,
                query=vector,
                query_filter=models.Filter(must=conditions) if conditions else None,
                limit=settings.top_k_per_branch,
                with_payload=True,
            )
            dense_points = response.points

        dense_by_id: dict[str, tuple[int, dict[str, Any], float]] = {}
        for rank, point in enumerate(dense_points, start=1):
            if isinstance(point.payload, dict):
                chunk_id = str(point.payload.get("chunk_id", ""))
                if chunk_id:
                    dense_by_id[chunk_id] = (rank, point.payload, float(point.score))

        filtered_corpus = [
            item for item in self.corpus if _matches_filters(item, filters)
        ]
        tokenized_corpus = [tokenize(str(item.get("text", ""))) for item in filtered_corpus]
        sparse_by_id: dict[str, tuple[int, dict[str, Any]]] = {}
        if tokenized_corpus and any(tokenized_corpus):
            bm25 = BM25Okapi(tokenized_corpus)
            scores = bm25.get_scores(tokenize(query))
            ranked_indices = sorted(
                (index for index, score in enumerate(scores) if float(score) > 0),
                key=lambda index: (-float(scores[index]), index),
            )[: settings.top_k_per_branch]
            for rank, index in enumerate(ranked_indices, start=1):
                payload = filtered_corpus[index]
                chunk_id = str(payload.get("chunk_id", ""))
                if chunk_id:
                    sparse_by_id[chunk_id] = (rank, payload)

        all_ids = set(dense_by_id) | set(sparse_by_id)
        if not all_ids:
            return []

        candidates: list[tuple[RetrievedChunk, float]] = []
        for chunk_id in all_ids:
            dense = dense_by_id.get(chunk_id)
            sparse = sparse_by_id.get(chunk_id)
            if dense is not None:
                payload = dense[1]
                cosine_score = max(0.0, min(1.0, dense[2]))
            elif sparse is not None:
                payload = sparse[1]
                cosine_score = None
            else:
                continue
            dense_rank = dense[0] if dense else None
            sparse_rank = sparse[0] if sparse else None
            rrf_score = (
                (1 / (settings.rrf_k + dense_rank) if dense_rank is not None else 0.0)
                + (1 / (settings.rrf_k + sparse_rank) if sparse_rank is not None else 0.0)
            )
            maximum_rrf = 2 / (settings.rrf_k + 1)
            hybrid_score = max(0.0, min(1.0, rrf_score / maximum_rrf))
            ordering_score = (
                0.85 * cosine_score + 0.15 * hybrid_score
                if cosine_score is not None
                else 0.15 * hybrid_score
            )
            # RRF depends on list ranks, so it must not inflate the abstention score.
            threshold_score = cosine_score if cosine_score is not None else 0.0
            candidates.append((
                RetrievedChunk(
                    payload=payload,
                    dense_rank=dense_rank,
                    sparse_rank=sparse_rank,
                    rrf_score=rrf_score,
                    rerank_score=threshold_score,
                    cosine_score=cosine_score,
                ),
                ordering_score,
            ))

        candidates.sort(
            key=lambda item: (-item[1], str(item[0].payload.get("chunk_id", "")))
        )
        return [item[0] for item in candidates[: settings.top_k_final]]
