export interface AskRequest {
  question: string;
  university?: string;
  doc_type?: string;
  language?: string;
}

export interface Citation {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  section_title: string;
  page_no: number;
  total_pages: number;
  language: 'EN' | 'DE';
  exact_quote: string;
  surrounding_text: string;
  verified: boolean;
  source_url: string;
}

export interface TraceCandidate {
  chunk_id: string;
  doc_title: string;
  page_no: number;
  dense_rank: number | null;
  sparse_rank: number | null;
  rrf_score: number;
  rerank_score: number;
  excerpt: string;
}

/**
 * `answer` is plain text. Paragraphs are separated by a blank line, list items
 * start with "- ". Inline citations are written as [[chunk_id]] (or [1], [2] …
 * as 1-based indexes into `citations`) and rendered as clickable pills.
 */
export interface RagResponse {
  answerable: boolean;
  answer: string;
  citations: Citation[];
  limitations_note: string | null;
  threshold: number;
  max_rerank_score: number;
  latency_ms: number;
  trace: TraceCandidate[];
}

export interface DocumentRecord {
  doc_id: string;
  title: string;
  university: string;
  doc_type: string;
  version_date: string;
  language: 'EN' | 'DE';
  page_count: number;
  source_url: string;
  is_demo_placeholder: boolean;
}
