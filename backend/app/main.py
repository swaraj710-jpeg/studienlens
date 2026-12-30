from __future__ import annotations

import json
import logging
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import MANIFEST_PATH, settings
from .generator import generate_answer
from .retrieval import RetrievalEngine, RetrievedChunk
from .schemas import (
    AskRequest,
    Citation,
    DocumentRecord,
    RagResponse,
    TraceCandidate,
)
from .verifier import verify_generated_answer

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def is_llm_unavailable_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None)
    status = getattr(exc, "status", None)
    text = str(exc).upper()
    return (
        code == 503
        or status == "UNAVAILABLE"
        or status == 503
        or "503" in text
        or "UNAVAILABLE" in text
    )


def load_documents(engine: RetrievalEngine) -> list[DocumentRecord]:
    with MANIFEST_PATH.open("r", encoding="utf-8") as manifest_file:
        manifest: list[dict[str, Any]] = json.load(manifest_file)

    indexed_documents = engine.indexed_documents()
    documents: list[DocumentRecord] = []
    for item in manifest:
        indexed = indexed_documents.get(item["doc_id"])
        if indexed is None:
            continue
        page_count = indexed["page_count"]
        documents.append(
            DocumentRecord(
                doc_id=item["doc_id"],
                title=item["title"],
                university=item["university"],
                doc_type=item["doc_type"],
                version_date=item["version_date"],
                language=item["language"],
                page_count=page_count,
                source_url=item["source_url"],
                is_demo_placeholder=item["is_demo_placeholder"],
            )
        )
    return documents


def _trace(retrieved: list[RetrievedChunk]) -> list[TraceCandidate]:
    return [
        TraceCandidate(
            chunk_id=str(chunk.payload["chunk_id"]),
            doc_title=str(chunk.payload["doc_title"]),
            page_no=int(chunk.payload["page_no"]),
            dense_rank=chunk.dense_rank,
            sparse_rank=chunk.sparse_rank,
            rrf_score=chunk.rrf_score,
            rerank_score=chunk.rerank_score,
            excerpt=str(chunk.payload.get("text", ""))[:240],
        )
        for chunk in retrieved
    ]


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = RetrievalEngine()
    app.state.retrieval_engine = engine
    try:
        yield
    finally:
        engine.close()


app = FastAPI(title="StudienLens API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/")
def root() -> dict[str, str]:
    return {"status": "ok", "service": "StudienLens API"}


@app.get("/api/health")
def health() -> dict[str, object]:
    engine: RetrievalEngine = app.state.retrieval_engine
    return {
        "status": "ok",
        "indexed_docs": engine.indexed_doc_count,
        "chunk_count": engine.chunk_count,
        "embedding_model": settings.embedding_model,
        "llm_model": settings.gemini_model,
        "abstention_threshold": settings.abstention_threshold,
    }


@app.get("/api/documents", response_model=list[DocumentRecord])
def documents() -> list[DocumentRecord]:
    engine: RetrievalEngine = app.state.retrieval_engine
    return load_documents(engine)


@app.post("/api/ask", response_model=RagResponse)
def ask(request_body: AskRequest, request: Request) -> RagResponse:
    started = time.perf_counter()
    engine: RetrievalEngine = request.app.state.retrieval_engine
    unindexed_university = engine.unindexed_university_name(request_body.question)
    if unindexed_university:
        return RagResponse(
            answerable=False,
            answer="",
            citations=[],
            limitations_note=f"The requested university '{unindexed_university}' is not indexed.",
            threshold=settings.abstention_threshold,
            max_rerank_score=0.0,
            latency_ms=round((time.perf_counter() - started) * 1000),
            trace=[],
        )

    try:
        retrieved = engine.search(
            query=request_body.question,
            university=request_body.university,
            doc_type=request_body.doc_type,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Retrieval failed.")
        raise HTTPException(status_code=502, detail="Retrieval failed.") from exc

    max_rerank_score = max(
        (chunk.cosine_score for chunk in retrieved if chunk.cosine_score is not None),
        default=0.0,
    )
    trace = _trace(retrieved)
    if not retrieved or max_rerank_score < settings.abstention_threshold:
        return RagResponse(
            answerable=False,
            answer="",
            citations=[],
            limitations_note=None,
            threshold=settings.abstention_threshold,
            max_rerank_score=max_rerank_score,
            latency_ms=round((time.perf_counter() - started) * 1000),
            trace=trace,
        )

    try:
        generated = generate_answer(
            question=request_body.question,
            language=request_body.language,
            retrieved=retrieved,
        )
    except RuntimeError as exc:
        text = str(exc).upper()
        status = getattr(exc, "status", None)
        code = getattr(exc, "code", None)
        if is_llm_unavailable_error(exc):
            raise HTTPException(
                status_code=503,
                detail="LLM service temporarily busy — please retry in a moment.",
            ) from exc
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Answer generation failed.")
        if is_llm_unavailable_error(exc):
            raise HTTPException(
                status_code=503,
                detail="LLM service temporarily busy — please retry in a moment.",
            ) from exc
        raise HTTPException(status_code=502, detail="Answer generation failed.") from exc

    citations, limitations_note = verify_generated_answer(generated, retrieved)
    verified_citations = [citation for citation in citations if citation.verified]
    answerable = bool(generated.answer.strip() and verified_citations)
    if not verified_citations and generated.answer.strip() and limitations_note is None:
        limitations_note = "The generated answer could not be tied to a verified retrieved quote."
    return RagResponse(
        answerable=answerable,
        answer=generated.answer if answerable else "",
        citations=citations,
        limitations_note=limitations_note,
        threshold=settings.abstention_threshold,
        max_rerank_score=max_rerank_score,
        latency_ms=round((time.perf_counter() - started) * 1000),
        trace=trace,
    )
