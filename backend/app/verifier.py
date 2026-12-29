from __future__ import annotations

import re
from datetime import date

from .retrieval import RetrievedChunk
from .schemas import Citation, GeneratedAnswer

WHITESPACE = re.compile(r"\s+")
STANDALONE_HEADING = re.compile(
    r"^\s*(?:(§\s*\d+[A-Za-z]*)|(Appendix\s+[A-Z]))(?:\b.*)?$",
    re.IGNORECASE,
)


def normalize_quote(text: str) -> str:
    normalized = text.replace("\u00ad", "")
    normalized = re.sub(r"-\s*\n\s*", "", normalized)
    normalized = normalized.translate(str.maketrans({"„": '"', "“": '"', "”": '"'}))
    return WHITESPACE.sub(" ", normalized).strip()


def _normalized_match(text: str, quote: str) -> int | None:
    source = text.replace("\u00ad", "")
    source = re.sub(r"-\s*\n\s*", "", source)
    source = source.translate(str.maketrans({"„": '"', "“": '"', "”": '"'}))
    normalized_chars: list[str] = []
    source_positions: list[int] = []
    pending_whitespace = False
    for index, char in enumerate(source):
        if char.isspace():
            pending_whitespace = True
            continue
        if pending_whitespace and normalized_chars:
            normalized_chars.append(" ")
            source_positions.append(index)
        pending_whitespace = False
        normalized_chars.append(char)
        source_positions.append(index)
    normalized = "".join(normalized_chars)
    quote_normalized = normalize_quote(quote)
    match = normalized.find(quote_normalized)
    if match < 0:
        return None
    if match >= len(source_positions):
        return len(text)
    return source_positions[match]


def section_for_quote(chunk_text: str, quote: str, fallback: str) -> str:
    match_position = _normalized_match(chunk_text, quote)
    if match_position is None:
        return fallback

    for line in chunk_text[:match_position + 1].splitlines()[::-1]:
        match = STANDALONE_HEADING.match(line)
        if match:
            if match.group(1):
                return re.sub(r"\s+", " ", match.group(1))
            if match.group(2):
                return " ".join(match.group(2).split()).title()
    return fallback


def verify_generated_answer(
    generated: GeneratedAnswer,
    retrieved: list[RetrievedChunk],
) -> tuple[list[Citation], str | None]:
    retrieved_by_id = {
        str(chunk.payload.get("chunk_id", "")): chunk.payload for chunk in retrieved
    }
    citations: list[Citation] = []
    limitations: list[str] = []
    seen: set[str] = set()

    for generated_citation in generated.citations:
        chunk_id = generated_citation.chunk_id
        payload = retrieved_by_id.get(chunk_id)
        if payload is None or chunk_id in seen:
            continue
        seen.add(chunk_id)
        exact_quote = generated_citation.exact_quote
        chunk_text = str(payload.get("text", ""))
        verified = bool(exact_quote) and normalize_quote(exact_quote) in normalize_quote(chunk_text)
        section_title = section_for_quote(
            chunk_text,
            exact_quote,
            str(payload["section_title"]),
        )
        citations.append(
            Citation(
                chunk_id=chunk_id,
                doc_id=str(payload["doc_id"]),
                doc_title=str(payload["doc_title"]),
                section_title=section_title,
                page_no=int(payload["page_no"]),
                total_pages=int(payload["total_pages"]),
                language=payload["language"],
                exact_quote=exact_quote,
                surrounding_text=str(payload["text"]),
                verified=verified,
                source_url=str(payload["source_url"]),
            )
        )
        if not verified:
            limitations.append(
                f"The quote for {payload['doc_title']} (PDF p. {payload['page_no']}) did not verify exactly."
            )
        version_date = str(payload.get("version_date", ""))
        if version_date:
            try:
                version_year = date.fromisoformat(version_date).year
            except ValueError:
                version_year = date.today().year
            if version_year < date.today().year - 1:
                limitations.append(
                    f"This citation is from the {version_year} version; verify that it still applies."
                )
        non_binding_note = payload.get("non_binding_note")
        if (
            not non_binding_note
            and str(payload.get("doc_id", "")) == "tu-dortmund-po-ds-2020-en"
        ):
            non_binding_note = (
                "English translation is for information purposes only; "
                "only the German version is legally binding."
            )
        if non_binding_note:
            limitations.append(str(non_binding_note))

    return citations, " ".join(dict.fromkeys(limitations)) or None
