from __future__ import annotations

import random
import re
import time

import numpy as np
from google import genai
from google.genai import types

from .config import settings

RETRY_BACKOFF_SECONDS = (15, 25, 40, 60, 65)
RETRYABLE_CODES = {429, 503}
_LAST_PACED_EMBED_REQUEST = 0.0


def create_client() -> genai.Client:
    if not settings.gemini_api_key.strip():
        raise RuntimeError(
            "GEMINI_API_KEY is empty. Add your rotated key to backend/.env before embedding or asking."
        )
    return genai.Client(api_key=settings.gemini_api_key)


def embed_texts(
    client: genai.Client,
    texts: list[str],
    task_type: str,
    max_attempts: int = 6,
    min_interval_seconds: float = 0.0,
) -> list[list[float]]:
    if not texts:
        return []

    last_error: Exception | None = None
    for attempt in range(max_attempts):
        try:
            _pace_embedding_request(min_interval_seconds)
            response = client.models.embed_content(
                model=settings.embedding_model,
                contents=texts,
                config=types.EmbedContentConfig(
                    output_dimensionality=settings.embedding_dim,
                    task_type=task_type,
                ),
            )
            embeddings = response.embeddings or []
            if len(embeddings) != len(texts):
                raise RuntimeError(
                    f"Embedding service returned {len(embeddings)} vectors for {len(texts)} inputs."
                )
            normalized: list[list[float]] = []
            for embedding in embeddings:
                vector = np.asarray(embedding.values, dtype=np.float32)
                if vector.shape != (settings.embedding_dim,):
                    raise RuntimeError(
                        f"Expected an embedding of {settings.embedding_dim} dimensions, got {vector.size}."
                    )
                norm = float(np.linalg.norm(vector))
                vector /= max(norm, 1e-12)
                normalized.append(vector.tolist())
            return normalized
        except Exception as exc:
            last_error = exc
            if attempt + 1 == max_attempts:
                break
            if not _is_retryable_embedding_error(exc):
                break
            retry_delay = _retry_delay_seconds(exc)
            if retry_delay is None:
                backoff = RETRY_BACKOFF_SECONDS[min(attempt, len(RETRY_BACKOFF_SECONDS) - 1)]
                retry_delay = random.uniform(backoff * 0.9, backoff * 1.1)
            else:
                retry_delay += random.uniform(0.0, min(1.0, retry_delay * 0.1))
            time.sleep(retry_delay)

    raise RuntimeError(f"Embedding request failed after {max_attempts} attempts.") from last_error


def _error_details(exc: Exception) -> str:
    parts = [str(exc)]
    for attribute in ("details", "response_json", "message", "status"):
        value = getattr(exc, attribute, None)
        if value is not None:
            parts.append(str(value))
    return " ".join(parts)


def _is_retryable_embedding_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None)
    status_code = getattr(exc, "status_code", None)
    status = getattr(exc, "status", None)
    if code in RETRYABLE_CODES or status_code in RETRYABLE_CODES:
        return True
    details = _error_details(exc).upper()
    return any(marker in details for marker in ("429", "RESOURCE_EXHAUSTED", "503", "UNAVAILABLE"))


def _retry_delay_seconds(exc: Exception) -> float | None:
    details = _error_details(exc)
    patterns = (
        r"retry\s+in\s+(\d+(?:\.\d+)?)\s*s",
        r"retryDelay[\"']?\s*[:=]\s*[\"']?(\d+(?:\.\d+)?)\s*s",
    )
    for pattern in patterns:
        match = re.search(pattern, details, re.IGNORECASE)
        if match:
            return float(match.group(1))
    return None


def _pace_embedding_request(min_interval_seconds: float) -> None:
    global _LAST_PACED_EMBED_REQUEST
    if min_interval_seconds <= 0:
        return
    now = time.monotonic()
    wait = min_interval_seconds - (now - _LAST_PACED_EMBED_REQUEST)
    if wait > 0:
        time.sleep(wait)
    _LAST_PACED_EMBED_REQUEST = time.monotonic()


def embed_document_batches(
    client: genai.Client,
    texts: list[str],
    batch_size: int = 20,
    progress_label: str | None = None,
) -> list[list[float]]:
    vectors: list[list[float]] = []
    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        vectors.extend(
            embed_texts(
                client,
                batch,
                "RETRIEVAL_DOCUMENT",
                min_interval_seconds=21.0,
            )
        )
        if progress_label:
            print(f"[{progress_label}] embedded {min(start + len(batch), len(texts))}/{len(texts)} chunks")
    return vectors
