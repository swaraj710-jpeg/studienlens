import type { Citation, DocumentRecord } from '../types/rag';

const TYPE_SHORT: Record<string, string> = {
  Prüfungsordnung: 'PO',
  Modulhandbuch: 'Module Handbook',
  Checklist: '',
};

/** Compact name for citation pills, e.g. "TU Dortmund PO". */
export function shortDocLabel(citation: Citation, documents: DocumentRecord[]): string {
  const doc = documents.find((d) => d.doc_id === citation.doc_id);
  if (!doc) {
    return citation.doc_title.length > 28 ? `${citation.doc_title.slice(0, 27)}…` : citation.doc_title;
  }
  const university = doc.university.replace(/^University of /, 'Uni ');
  return `${university} ${TYPE_SHORT[doc.doc_type] ?? doc.doc_type}`.trim();
}

export function formatVersionDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (!iso || Number.isNaN(date.getTime())) return 'Not dated';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const PRINTED_PAGE = /\s*\(Seite (\d+)\)$/;

/** Section title without the trailing gazette page, e.g. "(Seite 48)". */
export const sectionName = (citation: Citation) => citation.section_title.replace(PRINTED_PAGE, '');

/** "PDF p. 14 · printed p. 48", or just the PDF page if the printed one is unknown or identical. */
export function pageLabel(citation: Citation): string {
  const printed = citation.section_title.match(PRINTED_PAGE)?.[1];
  const pdf = `PDF p. ${citation.page_no}`;
  return printed && Number(printed) !== citation.page_no ? `${pdf} · printed p. ${printed}` : pdf;
}

/** Returns a safe external link, opening PDFs at the given page, or null if there is none. */
export function officialUrl(url: string, page?: number): string | null {
  if (!/^https?:\/\//i.test(url)) return null;
  return page && /\.pdf$/i.test(url) ? `${url}#page=${page}` : url;
}
