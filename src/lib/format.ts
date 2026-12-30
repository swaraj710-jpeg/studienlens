import type { Citation, DocumentRecord } from '../types/rag';
import { messages, type UiLocale } from '../i18n';

/** Compact name for citation pills, e.g. "TU Dortmund PO". */
export function shortDocLabel(citation: Citation, documents: DocumentRecord[], locale: UiLocale = 'en'): string {
  const doc = documents.find((d) => d.doc_id === citation.doc_id);
  if (!doc) {
    return citation.doc_title.length > 28 ? `${citation.doc_title.slice(0, 27)}…` : citation.doc_title;
  }
  const university = doc.university.replace(/^University of /, 'Uni ');
  const typeShort = messages[locale].formats.docTypeShort[doc.doc_type] ?? doc.doc_type;
  return `${university} ${typeShort}`.trim();
}

export function formatVersionDate(iso: string, locale: UiLocale = 'en'): string {
  const date = new Date(`${iso}T00:00:00`);
  if (!iso || Number.isNaN(date.getTime())) return messages[locale].formats.notDated;
  return date.toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const PRINTED_PAGE = /\s*\(Seite (\d+)\)$/;

/** Section title without the trailing gazette page, e.g. "(Seite 48)". */
export const sectionName = (citation: Citation) => citation.section_title.replace(PRINTED_PAGE, '');

/** "PDF p. 14 · printed p. 48", or just the PDF page if the printed one is unknown or identical. */
export function pageLabel(citation: Citation, locale: UiLocale = 'en'): string {
  const printed = citation.section_title.match(PRINTED_PAGE)?.[1];
  const copy = messages[locale].formats;
  const pdf = copy.pdfPage(citation.page_no);
  return printed && Number(printed) !== citation.page_no
    ? `${pdf} · ${copy.printedPage(Number(printed))}`
    : pdf;
}

/** Returns a safe external link, opening PDFs at the given page, or null if there is none. */
export function officialUrl(url: string, page?: number): string | null {
  if (!/^https?:\/\//i.test(url)) return null;
  return page && /\.pdf$/i.test(url) ? `${url}#page=${page}` : url;
}
