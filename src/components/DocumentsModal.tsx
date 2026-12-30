import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { formatVersionDate, officialUrl } from '../lib/format';
import { formatUiError, useI18n, useLocale, type UiError } from '../i18n';
import type { DocumentRecord } from '../types/rag';

interface DocumentsModalProps {
  open: boolean;
  documents: DocumentRecord[];
  error: UiError | null;
  loading: boolean;
  onClose: () => void;
  onRetry: () => void;
  onUseDemoMode?: () => void;
  onPreview: (doc: DocumentRecord) => void;
}

export default function DocumentsModal({
  open, documents, error, loading, onClose, onRetry, onUseDemoMode, onPreview,
}: DocumentsModalProps) {
  const t = useI18n();
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby="documents-title"
      className="m-auto max-h-[88dvh] w-[min(940px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/40 open:flex"
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b-2 border-navy px-4 py-4 sm:px-6">
        <div>
          <h2 id="documents-title" className="font-display text-[28px] leading-none font-semibold text-navy">{t.documents.title}</h2>
          <p className="mt-1.5 text-sm text-ink-soft">{t.documents.subtitle}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t.documents.close} className="btn-outline w-9 px-0">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 overflow-y-auto">
        {loading && <p role="status" className="px-6 py-10 text-center text-sm text-ink-soft">{t.documents.loading}</p>}
        {error && (
          <div role="alert" className="px-6 py-10 text-center text-sm">
            <p className="text-red-900">{t.documents.couldNotLoad} {formatUiError(error, locale)}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={onRetry} className="btn-outline">{t.documents.retry}</button>
              {onUseDemoMode && (
                <button type="button" onClick={onUseDemoMode} className="btn-outline">{t.documents.useDemoMode}</button>
              )}
            </div>
          </div>
        )}
        {!loading && !error && documents.length === 0 && (
          <p className="px-6 py-10 text-center text-sm text-ink-soft">{t.documents.noDocuments}</p>
        )}
        <ul className="divide-y divide-paper-line">
          {documents.map((doc) => {
            const link = officialUrl(doc.source_url);
            return (
              <li key={doc.doc_id} className="px-4 py-5 sm:px-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-start gap-2.5">
                      <span className="lang-badge mt-0.5">{doc.language}</span>
                      <h3 className="font-display text-[20px] leading-[1.15] font-semibold text-pretty">{doc.title}</h3>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-[repeat(4,auto)] sm:justify-start sm:gap-x-9">
                      <Meta label={t.documents.university} value={doc.university} />
                      <Meta label={t.documents.docType} value={doc.doc_type} />
                      <Meta label={t.documents.version} value={doc.is_demo_placeholder ? t.documents.demoEntry : formatVersionDate(doc.version_date, locale)} />
                      <Meta label={t.documents.pages} value={doc.is_demo_placeholder ? t.documents.demoPages(doc.page_count) : String(doc.page_count)} />
                    </dl>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button type="button" onClick={() => onPreview(doc)} className="btn-outline">{t.documents.preview}</button>
                    {link ? (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="btn-outline">
                        {t.documents.officialSource} <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[13px] text-ink-soft">{t.documents.noOfficialSource}</span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {documents.some((d) => d.university === 'TU Dortmund') && (
          <p className="border-t border-line bg-navy-tint px-4 py-3 text-[13px] leading-relaxed text-ink-soft sm:px-6">
            {t.documents.note2026}
          </p>
        )}
      </div>
    </dialog>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs leading-5 text-ink tabular-nums">{value}</dd>
    </div>
  );
}
