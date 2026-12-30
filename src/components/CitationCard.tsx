import { Check, FlaskConical, TriangleAlert } from 'lucide-react';
import { pageLabel, sectionName } from '../lib/format';
import { useI18n, useLocale } from '../i18n';
import type { Citation } from '../types/rag';

interface CitationCardProps {
  citation: Citation;
  isDemo: boolean;
  active: boolean;
  onSelect: () => void;
}

function MarginBadge({ citation, isDemo }: { citation: Citation; isDemo: boolean }) {
  const t = useI18n();
  const [Icon, label, tone] = isDemo
    ? ([FlaskConical, t.source.demoExcerpt, 'bg-slate-100 text-ink-soft'] as const)
    : citation.verified
      ? ([Check, t.source.verified, 'bg-verified-tint text-verified-ink'] as const)
      : ([TriangleAlert, t.source.unverified, 'bg-warn-tint text-warn-ink'] as const);
  return (
    <span className={`mt-auto flex w-full flex-col items-center gap-0.5 px-1 py-2 text-center text-[11px] leading-tight font-semibold ${tone}`}>
      <Icon className={`size-4 ${citation.verified && !isDemo ? 'text-verified' : ''}`} strokeWidth={2.5} aria-hidden="true" />
      {label}
    </span>
  );
}

export default function CitationCard({ citation, isDemo, active, onSelect }: CitationCardProps) {
  const t = useI18n();
  const locale = useLocale();
  const displayQuote = citation.exact_quote.replace(/\s+/g, ' ').trim();
  // Quotes can stop mid-sentence at a page break.
  const cutOff = !/[.!?…,;:]$/.test(displayQuote);
  const continuation = cutOff ? citation.surrounding_text.match(/\[continues on page \d+\]\s*$/)?.[0] : undefined;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`group grid w-full grid-cols-[4.75rem_minmax(0,1fr)] rounded-lg border text-left transition-[border-color,background-color,box-shadow] duration-200 ${
        active
          ? 'border-navy bg-white shadow-[0_10px_24px_-14px_rgb(33_50_99/0.7)]'
          : 'border-paper-line bg-white hover:border-navy'
      }`}
    >
      <span
        className={`flex flex-col items-center border-r pt-3 transition-colors duration-200 ${
          active ? 'border-navy bg-navy text-white' : 'border-paper-line bg-navy-tint text-navy'
        }`}
      >
        <span className="font-mono text-xs leading-none">{t.citation.pageShort}</span>
        <span className="mt-1 font-display text-[32px] leading-none font-semibold tabular-nums">
          {citation.page_no}
        </span>
        <span className="h-3" />
        <MarginBadge citation={citation} isDemo={isDemo} />
      </span>
      <span className="min-w-0 p-3.5">
        <span className="block">
          <span className="block text-[13px] leading-snug font-semibold text-ink">{citation.doc_title}</span>
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{sectionName(citation)}</span>
          <span className="mt-1 block font-mono text-[11px] text-ink-soft">{pageLabel(citation, locale)}</span>
        </span>
        <span
          lang={citation.language.toLowerCase()}
          className="mt-2.5 line-clamp-3 font-serif text-[14px] leading-relaxed whitespace-pre-line text-ink"
        >
          {citation.language === 'DE'
            ? `„${displayQuote}“`
            : `"${displayQuote}"`}
          {cutOff && <span className="font-mono text-[11px] text-ink-soft"> {continuation ?? '[…]'}</span>}
        </span>
      </span>
    </button>
  );
}
