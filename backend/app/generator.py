from __future__ import annotations

import json
import random
import time

from google import genai
from google.genai import types

from .config import settings
from .embeddings import create_client
from .retrieval import RetrievedChunk
from .schemas import GeneratedAnswer


def _parse_structured_response(response: object) -> GeneratedAnswer:
    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, GeneratedAnswer):
        return parsed
    if isinstance(parsed, dict):
        return GeneratedAnswer.model_validate(parsed)
    text = getattr(response, "text", None)
    if text:
        return GeneratedAnswer.model_validate_json(text)
    raise RuntimeError("The generation service returned no structured answer.")


def _is_transient_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None)
    status = getattr(exc, "status", None)
    text = str(exc).upper()
    return (
        code == 503
        or code == 429
        or status == "UNAVAILABLE"
        or status == 503
        or status == 429
        or "503" in text
        or "UNAVAILABLE" in text
        or "429" in text
    )


def _is_unavailable_error(exc: Exception) -> bool:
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


def generate_answer(
    question: str,
    language: str | None,
    retrieved: list[RetrievedChunk],
    client: genai.Client | None = None,
) -> GeneratedAnswer:
    if not retrieved:
        raise ValueError("Generation requires at least one retrieved chunk.")
    client = client or create_client()
    context = [
        {
            "chunk_id": chunk.payload["chunk_id"],
            "doc_title": chunk.payload["doc_title"],
            "section_title": chunk.payload["section_title"],
            "page_no": chunk.payload["page_no"],
            "text": chunk.payload["text"],
        }
        for chunk in retrieved
    ]
    requested_language = (
        "English" if language == "EN"
        else "German" if language == "DE"
        else "the language of the question"
    )
    prompt = f"""Answer the question using only the supplied retrieved passages.
Write in {requested_language}. If the passages do not support an answer, return an
empty answer and an empty citations list. Every citation must use the exact chunk_id
and a verbatim exact_quote substring from that same chunk. Do not put ellipses in
exact_quote. Do not invent facts, documents, pages, titles, or quotes.

Question:
{question}

Retrieved passages (JSON):
{json.dumps(context, ensure_ascii=False)}
"""
    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=GeneratedAnswer,
        thinking_config=types.ThinkingConfig(
            thinking_level=types.ThinkingLevel.MINIMAL
        ),
    )

    primary_error: Exception | None = None
    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
                config=config,
            )
            return _parse_structured_response(response)
        except Exception as exc:
            primary_error = exc
            if not _is_transient_error(exc) or attempt == 2:
                break
            delay = random.uniform(1.0, 2.0) if attempt == 0 else random.uniform(3.0, 4.0)
            time.sleep(delay)

    if (
        primary_error is not None
        and _is_unavailable_error(primary_error)
        and settings.gemini_fallback_model.strip()
        and settings.gemini_fallback_model != settings.gemini_model
    ):
        try:
            response = client.models.generate_content(
                model=settings.gemini_fallback_model,
                contents=prompt,
                config=config,
            )
            return _parse_structured_response(response)
        except Exception:
            raise

    if primary_error is not None:
        raise primary_error
    raise RuntimeError("The generation service returned no structured answer.")
