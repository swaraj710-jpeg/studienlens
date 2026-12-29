from typing import Literal

from pydantic import BaseModel

Language = Literal["EN", "DE"]


class AskRequest(BaseModel):
    question: str
    university: str | None = None
    doc_type: str | None = None
    language: str | None = None


class Citation(BaseModel):
    chunk_id: str
    doc_id: str
    doc_title: str
    section_title: str
    page_no: int
    total_pages: int
    language: Language
    exact_quote: str
    surrounding_text: str
    verified: bool
    source_url: str


class TraceCandidate(BaseModel):
    chunk_id: str
    doc_title: str
    page_no: int
    dense_rank: int | None
    sparse_rank: int | None
    rrf_score: float
    rerank_score: float
    excerpt: str


class RagResponse(BaseModel):
    answerable: bool
    answer: str
    citations: list[Citation]
    limitations_note: str | None
    threshold: float
    max_rerank_score: float
    latency_ms: int
    trace: list[TraceCandidate]


class DocumentRecord(BaseModel):
    doc_id: str
    title: str
    university: str
    doc_type: str
    version_date: str
    language: Language
    page_count: int
    source_url: str
    is_demo_placeholder: bool


class GeneratedCitation(BaseModel):
    chunk_id: str
    exact_quote: str


class GeneratedAnswer(BaseModel):
    answer: str
    citations: list[GeneratedCitation]
