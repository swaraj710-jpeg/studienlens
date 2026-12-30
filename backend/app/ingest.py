from __future__ import annotations

import argparse
import json
import os
import re
import uuid
from pathlib import Path
from typing import Any

import pymupdf as fitz
from qdrant_client import QdrantClient, models

from .config import COLLECTION_NAME, MANIFEST_PATH, RAW_PDF_DIR, settings
from .embeddings import create_client, embed_document_batches

CHUNK_SIZE = 900
CHUNK_OVERLAP = 180
POINT_NAMESPACE = uuid.NAMESPACE_URL
KASSEL_DOC_ID = "uni-kassel-po-aids-2026"
KASSEL_SECTION_HEADING = re.compile(
    r"^\s*§\s*(?P<number>\d+)\b(?P<title>[^\r\n]*)$",
    re.IGNORECASE,
)
KASSEL_MODULE_CODE = re.compile(
    r"(?:Modulnummer\s*/\s*Modulcode|Modulnummer|Modulcode)\s*:?\s*"
    r"(?:\r?\n\s*)?([A-Z0-9]+(?:-[A-Z0-9]+)+)",
    re.IGNORECASE,
)
KASSEL_MODULE_CODE_FALLBACK = re.compile(r"\b(?:AC|P)\d{1,2}-\d{1,2}\b", re.IGNORECASE)
KASSEL_MODULE_NAME = re.compile(
    r"(?:Modulname|Modulbezeichnung|Modultitel|Module name)\s*:?\s*([^\n]+)",
    re.IGNORECASE,
)
KASSEL_FOOTER = re.compile(
    r"^\s*Mitteilungsblatt der Universit.{1,2}t Kassel\b.*$",
    re.IGNORECASE,
)
PRINTED_PAGE_NUMBER = re.compile(r"^\s*[-–—]?\s*\d{1,4}\s*[-–—]?\s*$")

HEADING_PATTERNS = (
    re.compile(r"^\s*§\s*\d+(?:[A-Za-z]*)?(?:\s*\([^)]*\))?(?:\s+.*)?$", re.IGNORECASE),
    re.compile(r"^\s*Appendix\s+[A-Z](?:\b.*)?$", re.IGNORECASE),
    re.compile(r"^\s*(?:modul|article|section|abschnitt)\b.*$", re.IGNORECASE),
    re.compile(r"^\s*\d+(?:\.\d+)*\.?\s+[A-ZÄÖÜ][^\n]{2,100}$"),
)

STANDALONE_SECTION = re.compile(
    r"^\s*(?:(§\s*\d+[A-Za-z]*)|(Appendix\s+[A-Z]))(?:\b.*)?$",
    re.IGNORECASE,
)


def section_label(candidate: str) -> str | None:
    match = STANDALONE_SECTION.match(" ".join(candidate.split()))
    if not match:
        return None
    if match.group(1):
        return re.sub(r"\s+", " ", match.group(1).replace("§ ", "§ "), flags=re.UNICODE)
    if match.group(2):
        return " ".join(match.group(2).split()).title().replace("Appendix ", "Appendix ")
    return None


def find_section_title(page_text: str, page_no: int) -> str:
    for line in page_text.splitlines():
        candidate = " ".join(line.split())
        label = section_label(candidate)
        if label:
            return label
        if candidate and any(pattern.match(candidate) for pattern in HEADING_PATTERNS):
            return candidate[:180]
    return f"Page {page_no}"


def _sentence_boundary(text: str, start: int, end: int) -> int:
    search_start = start + max(1, (end - start) // 2)
    candidates = [
        text.rfind(mark, search_start, end)
        for mark in (". ", "? ", "! ", ".\n", "?\n", "!\n", "\n\n")
    ]
    boundary = max(candidates)
    return boundary + 1 if boundary >= search_start else end


def split_page_text(
    text: str,
    chunk_size: int = CHUNK_SIZE,
    overlap: int = CHUNK_OVERLAP,
) -> list[str]:
    text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not text:
        return []

    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):
            end = _sentence_boundary(text, start, end)
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(text):
            break
        next_start = max(start + 1, end - overlap)
        while next_start < end and not text[next_start - 1].isspace():
            next_start += 1
        start = next_start
    return chunks


def _manifest() -> list[dict[str, Any]]:
    with MANIFEST_PATH.open("r", encoding="utf-8") as manifest_file:
        records = json.load(manifest_file)
    if not isinstance(records, list):
        raise ValueError(f"{MANIFEST_PATH} must contain a JSON array.")
    return records


def _clean_kassel_text(page_text: str) -> str:
    source_lines = page_text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    cleaned: list[str] = []
    skip_printed_page = False
    for line in source_lines:
        if KASSEL_FOOTER.match(line):
            skip_printed_page = True
            continue
        if skip_printed_page and not line.strip():
            continue
        if skip_printed_page and PRINTED_PAGE_NUMBER.match(line):
            skip_printed_page = False
            continue
        skip_printed_page = False
        cleaned.append(line.rstrip())
    return "\n".join(cleaned).strip()


def _kassel_record(
    document: dict[str, Any],
    page_no: int,
    total_pages: int,
    section_title: str,
    text: str,
    chunk_index: int = 1,
    chunk_kind: str = "core_regulation",
    module_code: str | None = None,
) -> dict[str, Any]:
    return {
        "chunk_id": f"{document['doc_id']}-p{page_no}-c{chunk_index}",
        "doc_id": document["doc_id"],
        "filename": document["filename"],
        "doc_title": document["title"],
        "section_title": section_title,
        "page_no": page_no,
        "total_pages": total_pages,
        "page_count": total_pages,
        "language": document["language"],
        "source_url": document["source_url"],
        "university": document["university"],
        "doc_type": document["doc_type"],
        "version_date": document["version_date"],
        "is_demo_placeholder": document["is_demo_placeholder"],
        "non_binding_note": document.get("non_binding_note"),
        "chunk_kind": chunk_kind,
        "module_code": module_code,
        "text": text,
    }


def _extract_kassel_module_code(text: str) -> str | None:
    match = KASSEL_MODULE_CODE.search(text)
    if match:
        return match.group(1).upper()
    fallback = KASSEL_MODULE_CODE_FALLBACK.search(text)
    return fallback.group(0).upper() if fallback else None


def _extract_kassel_module_name(text: str, module_code: str | None) -> str:
    match = KASSEL_MODULE_NAME.search(text)
    if match:
        name = " ".join(match.group(1).split()).strip(" :–—-")
        if name and name.casefold() not in {"modulname", "modulbezeichnung"}:
            return name

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if module_code:
        for index, line in enumerate(lines):
            if module_code.casefold() not in line.casefold():
                continue
            suffix = re.split(re.escape(module_code), line, maxsplit=1, flags=re.IGNORECASE)[-1]
            suffix = " ".join(suffix.strip(" :–—-\t").split())
            if suffix:
                return suffix
            if index + 1 < len(lines):
                candidate = lines[index + 1].strip(" :–—-\t")
                if candidate and not re.search(r"Modul(?:nummer|code|name|bezeichnung)", candidate, re.IGNORECASE):
                    return " ".join(candidate.split())

    for line in lines:
        if re.search(r"Modul(?:nummer|code|name|bezeichnung)|Modultitel", line, re.IGNORECASE):
            continue
        if module_code and module_code.casefold() in line.casefold():
            candidate = re.sub(re.escape(module_code), "", line, flags=re.IGNORECASE).strip(" :–—-\t")
            if candidate:
                return " ".join(candidate.split())
    return "Module name unavailable"


def _kassel_core_chunks(
    document: dict[str, Any],
    pages: list[str],
    total_pages: int,
) -> list[dict[str, Any]]:
    chunks: list[dict[str, Any]] = []
    active_section: str | None = None
    active_page = 1
    active_lines: list[str] = []
    chunk_indexes_by_page: dict[int, int] = {}

    def flush() -> None:
        if active_section and "\n".join(active_lines).strip():
            chunk_index = chunk_indexes_by_page.get(active_page, 0) + 1
            chunk_indexes_by_page[active_page] = chunk_index
            chunks.append(
                _kassel_record(
                    document,
                    active_page,
                    total_pages,
                    active_section,
                    "\n".join(active_lines).strip(),
                    chunk_index=chunk_index,
                    chunk_kind="core_regulation",
                )
            )

    for page_no, page_text in enumerate(pages[:11], start=1):
        heading_matches = [
            KASSEL_SECTION_HEADING.match(line)
            for line in page_text.splitlines()
        ]
        heading_numbers = [
            int(match.group("number"))
            for match in heading_matches
            if match is not None
        ]
        is_contents_page = (
            re.search(
                r"\bInhaltsverzeichnis\b|\bInhaltsübersicht\b",
                page_text,
                re.IGNORECASE,
            )
            or (
                len(heading_numbers) >= 10
                and heading_numbers[0] == 1
                and heading_numbers[-1] >= 10
            )
        )
        if is_contents_page:
            continue
        for line in page_text.splitlines():
            heading = KASSEL_SECTION_HEADING.match(line)
            if heading:
                flush()
                section_number = int(heading.group("number"))
                section_title = " ".join(heading.group("title").split())
                active_section = f"§ {section_number}"
                if section_title:
                    active_section = f"{active_section} {section_title}"
                active_page = page_no
                active_lines = [line.strip()]
                continue
            if active_section:
                active_lines.append(line)
    flush()
    return chunks


def _kassel_chunks(document: dict[str, Any], pdf: fitz.Document) -> list[dict[str, Any]]:
    total_pages = pdf.page_count
    pages = [_clean_kassel_text(page.get_text("text", sort=True)) for page in pdf]
    chunks = _kassel_core_chunks(document, pages, total_pages)

    goal_pages = [(page_no, pages[page_no - 1]) for page_no in (13, 14) if pages[page_no - 1]]
    if goal_pages:
        for page_no, text in goal_pages:
            chunks.append(
                _kassel_record(
                    document,
                    page_no,
                    total_pages,
                    "Studienziele und Lernergebnisse",
                    text,
                    chunk_kind="qualification_goals",
                )
            )

    for page_no in range(15, min(total_pages, 145) + 1):
        text = pages[page_no - 1]
        if not text:
            continue
        module_code = _extract_kassel_module_code(text)
        module_name = _extract_kassel_module_name(text, module_code)
        code_label = module_code or "Module"
        chunks.append(
            _kassel_record(
                document,
                page_no,
                total_pages,
                f"{code_label} — {module_name}",
                text,
                chunk_kind="module_sheet",
                module_code=module_code,
            )
        )
    return chunks


def _chunk_records(documents: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for document in documents if documents is not None else _manifest():
        pdf_path = RAW_PDF_DIR / document["filename"]
        if not pdf_path.is_file():
            print(f"WARNING: PDF is missing; skipped {pdf_path}")
            continue

        with fitz.open(pdf_path) as pdf:
            total_pages = pdf.page_count
            if document["doc_id"] == KASSEL_DOC_ID:
                records.extend(_kassel_chunks(document, pdf))
                continue

            current_section: str | None = None
            for page_index, page in enumerate(pdf, start=1):
                page_text = page.get_text("text").strip()
                if not page_text:
                    continue
                if current_section is None:
                    current_section = find_section_title(page_text, page_index)

                chunks = split_page_text(page_text)
                search_from = 0
                for chunk_index, chunk_text in enumerate(chunks, start=1):
                    chunk_start = page_text.find(chunk_text, search_from)
                    if chunk_start < 0:
                        chunk_start = search_from
                    chunk_line_end = page_text.find("\n", chunk_start)
                    if chunk_line_end < 0:
                        chunk_line_end = len(page_text)

                    for line in page_text[:chunk_line_end].splitlines():
                        label = section_label(line)
                        if label:
                            current_section = label

                    section_title = current_section or f"Page {page_index}"
                    search_from = chunk_start + len(chunk_text)
                    records.append(
                        {
                            "chunk_id": f"{document['doc_id']}-p{page_index}-c{chunk_index}",
                            "doc_id": document["doc_id"],
                            "filename": document["filename"],
                            "doc_title": document["title"],
                            "section_title": section_title,
                            "page_no": page_index,
                            "total_pages": total_pages,
                            "page_count": total_pages,
                            "language": document["language"],
                            "source_url": document["source_url"],
                            "university": document["university"],
                            "doc_type": document["doc_type"],
                            "version_date": document["version_date"],
                            "is_demo_placeholder": document["is_demo_placeholder"],
                            "non_binding_note": document.get("non_binding_note"),
                            "text": chunk_text,
                        }
                    )
    return records


def _load_existing_corpus(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        return []
    with path.open("r", encoding="utf-8") as corpus_file:
        corpus = json.load(corpus_file)
    if not isinstance(corpus, list):
        raise ValueError(f"{path} must contain a JSON array.")
    return corpus


def _document_point_ids(client: QdrantClient, doc_id: str) -> set[str]:
    point_ids: set[str] = set()
    offset = None
    query_filter = models.Filter(
        must=[models.FieldCondition(key="doc_id", match=models.MatchValue(value=doc_id))]
    )
    while True:
        points, offset = client.scroll(
            collection_name=COLLECTION_NAME,
            scroll_filter=query_filter,
            limit=256,
            offset=offset,
            with_payload=False,
            with_vectors=False,
        )
        point_ids.update(str(point.id) for point in points)
        if offset is None:
            break
    return point_ids


def _write_corpus(path: Path, corpus: list[dict[str, Any]]) -> None:
    temporary_path = path.with_name(f"{path.name}.tmp")
    temporary_path.write_text(
        json.dumps(corpus, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    os.replace(temporary_path, path)


def _ensure_collection(client: QdrantClient) -> None:
    if not client.collection_exists(COLLECTION_NAME):
        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=models.VectorParams(
                size=settings.embedding_dim,
                distance=models.Distance(settings.vector_distance.capitalize()),
            ),
        )


def ingest(force: bool = False, doc_id: str | None = None) -> int:
    settings.resolved_qdrant_path.mkdir(parents=True, exist_ok=True)
    client = QdrantClient(path=str(settings.resolved_qdrant_path))
    try:
        _ensure_collection(client)
        corpus_path = settings.resolved_qdrant_path / "bm25_corpus.json"
        corpus = _load_existing_corpus(corpus_path)
        total_upserted = 0
        gemini_client = None
        documents = _manifest()
        if doc_id is not None:
            documents = [document for document in documents if document["doc_id"] == doc_id]
            if not documents:
                raise ValueError(f"Document ID is not in the manifest: {doc_id}")

        for document in documents:
            current_doc_id = document["doc_id"]
            previous_chunks = [
                chunk for chunk in corpus if chunk.get("doc_id") == current_doc_id
            ]
            old_point_ids = _document_point_ids(client, current_doc_id)
            if doc_id is None and not force and previous_chunks and old_point_ids:
                print(f"[{current_doc_id}] already indexed; skipped (use --force to rebuild)")
                continue

            chunks = _chunk_records([document])
            if not chunks:
                if doc_id is not None:
                    raise RuntimeError(
                        f"No chunks were produced for requested document: {current_doc_id}"
                    )
                continue

            if gemini_client is None:
                gemini_client = create_client()
            vectors = embed_document_batches(
                gemini_client,
                [chunk["text"] for chunk in chunks],
                progress_label=current_doc_id,
            )
            points = [
                models.PointStruct(
                    id=str(uuid.uuid5(POINT_NAMESPACE, chunk["chunk_id"])),
                    vector=vector,
                    payload=chunk,
                )
                for chunk, vector in zip(chunks, vectors, strict=True)
            ]

            new_point_ids = {str(point.id) for point in points}
            client.upsert(collection_name=COLLECTION_NAME, points=points, wait=True)
            stale_point_ids = old_point_ids - new_point_ids
            if stale_point_ids:
                client.delete(
                    collection_name=COLLECTION_NAME,
                    points_selector=models.PointIdsList(points=sorted(stale_point_ids)),
                    wait=True,
                )

            corpus = [
                chunk for chunk in corpus if chunk.get("doc_id") != current_doc_id
            ]
            corpus.extend(chunks)
            _write_corpus(corpus_path, corpus)
            total_upserted += len(points)
            print(f"[{current_doc_id}] indexed {len(points)} chunks.")

        return total_upserted
    finally:
        client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Index manifest PDFs into local Qdrant.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-embed and replace all documents even if already indexed.",
    )
    parser.add_argument(
        "--doc",
        help="Re-embed and replace only the specified manifest document.",
    )
    arguments = parser.parse_args()
    ingest(force=arguments.force, doc_id=arguments.doc)
