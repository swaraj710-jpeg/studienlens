import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, FlaskConical } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import { mockChunks } from '../data/mockChunks';
import { useI18n, useLocale } from '../i18n';
import { officialUrl, pageLabel, sectionName } from '../lib/format';
import type { Citation, DocumentRecord } from '../types/rag';
import { GuillocheRosette } from './Guilloche';
import LensSheet, { type StarterIndex } from './LensSheet';

/**
 * Props are the full contract with the rest of the app. To render real PDFs,
 * replace <PageCanvas> with react-pdf's
 *   <Document file={…}><Page pageNumber={page} /></Document>
 * and keep the toolbar and props as they are.
 */
export interface SourcePreviewPaneProps {
  document: DocumentRecord | null;
  citation: Citation | null;
  runtimeMode: RuntimeMode;
  noMatchingSource: boolean;
  page: number;
  /** Changes on every selection so the highlight pulse replays. */
  pulseKey: number;
  /** Pages of this document cited in the current answer. */
  citedPages?: number[];
  /** Optional: hovered starter question, shown as a sample while nothing is selected. */
  starter?: StarterIndex;
  onPageChange: (page: number) => void;
  onOpenDocuments: () => void;
}

export default function SourcePreviewPane({
  document: doc,
  citation,
  runtimeMode,
  noMatchingSource,
  page,
  pulseKey,
  citedPages = [],
  starter = null,
  onPageChange,
  onOpenDocuments,
}: SourcePreviewPaneProps) {
  const t = useI18n();
  const locale = useLocale();

  if (noMatchingSource) return <NoMatchingPreview />;
  const docId = citation?.doc_id ?? doc?.doc_id;
  if (!docId) return <EmptyPreview starter={starter} onOpenDocuments={onOpenDocuments} />;

  const title = citation?.doc_title ?? doc!.title;
  const totalPages = citation?.total_pages ?? doc!.page_count;
  const language = citation?.language ?? doc!.language;
  const link = officialUrl(citation?.source_url ?? doc!.source_url, page);
  const isDemo = doc?.is_demo_placeholder ?? false;
  const languageName = language === 'EN'
    ? locale === 'de' ? 'Englisch' : 'English'
    : locale === 'de' ? 'Deutsch' : 'German';
  // Status and quote only apply while the cited page is on screen.
  const shown = citation?.page_no === page ? citation : null;

  return (
    <section aria-label={t.source.preview} className="on-navy relative flex h-full min-h-0 flex-col overflow-clip">
      <GuillocheRosette className="absolute -right-40 -bottom-40 w-[620px] text-navy-soft/20" />
      <div className="relative shrink-0 border-b border-navy-soft/25 px-3 py-2.5 sm:px-4">
        <div className="flex items-start gap-2">
          <h2 className="min-w-0 flex-1 font-display text-[21px] leading-[1.1] font-semibold text-white">{title}</h2>
          <span
            title={t.source.originalLanguage(languageName)}
            aria-label={t.source.originalLanguage(languageName)}
            className="cursor-default select-none border border-white/25 bg-white/10 px-2 py-1 text-xs font-medium text-white/90"
          >
            {t.source.source}: {language}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={t.source.previousPage}
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="btn-outline w-9 px-0"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span aria-live="polite" className="min-w-26 text-center text-[13px] text-navy-soft tabular-nums">
              {t.source.pageOf(page, totalPages)}
            </span>
            <button
              type="button"
              aria-label={t.source.nextPage}
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="btn-outline w-9 px-0"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          {shown && (
            <div className="flex items-center gap-2">
              <VerificationPill verified={shown.verified} isDemo={isDemo} />
              <CopyQuoteButton key={shown.chunk_id} quote={shown.exact_quote} />
            </div>
          )}
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className="btn-outline">
              {t.source.openOfficialSource} <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          ) : (
            <span className="text-[13px] text-navy-soft">{t.source.noOfficialSource}</span>
          )}
        </div>
      </div>

      <PageCanvas
        key={`${docId}-${page}`}
        docId={docId}
        page={page}
        language={language}
        runtimeMode={runtimeMode}
        citation={shown}
        returnPage={
          citedPages.includes(page)
            ? null
            : citation?.page_no ?? citedPages[0] ?? null
        }
        citedPages={citedPages}
        pulseKey={pulseKey}
        isDemo={isDemo}
        onPageChange={onPageChange}
      />

      {(runtimeMode === 'demo' || isDemo) && (
        <p className="relative shrink-0 border-t border-navy-soft/25 bg-navy-deep/70 px-4 py-2 text-center text-xs text-navy-soft">
          {t.source.demoPreview}
        </p>
      )}
    </section>
  );
}

function NoMatchingPreview() {
  const t = useI18n();

  return (
    <section aria-label={t.source.preview} className="on-navy relative flex h-full flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-[24px] font-semibold text-white">{t.source.noMatchingSource}</p>
      <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-navy-soft">
        {t.source.noMatchingDetails}
      </p>
    </section>
  );
}

function VerificationPill({ verified, isDemo }: { verified: boolean; isDemo: boolean }) {
  const t = useI18n();
  const base = 'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap';
  if (isDemo) return <span className={`${base} bg-slate-200 text-slate-700`}>{t.source.demoExcerpt}</span>;
  if (!verified) return <span className={`${base} bg-amber-100 text-warn-ink`}>{t.source.unverified}</span>;
  return (
    <span className={`${base} bg-verified-ink text-white`}>
      <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> {t.source.verified}
    </span>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The Clipboard API can be blocked inside embedded frames.
    const area = window.document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    window.document.body.append(area);
    area.select();
    const copied = window.document.execCommand('copy');
    area.remove();
    return copied;
  }
}

function CopyQuoteButton({ quote }: { quote: string }) {
  const t = useI18n();
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (status === 'idle') return;
    const timer = setTimeout(() => setStatus('idle'), 1600);
    return () => clearTimeout(timer);
  }, [status]);

  const Icon = status === 'copied' ? Check : Copy;
  return (
    <button
      type="button"
      onClick={async () => setStatus((await copyText(quote)) ? 'copied' : 'failed')}
      className="btn-outline min-w-29"
    >
      <Icon className="size-4" aria-hidden="true" />
      <span aria-live="polite">{{
        idle: t.source.copyQuote,
        copied: t.source.copied,
        failed: t.source.copyFailed,
      }[status]}</span>
    </button>
  );
}

interface EmptyPreviewProps {
  starter: StarterIndex;
  onOpenDocuments: () => void;
}

function EmptyPreview({ starter, onOpenDocuments }: EmptyPreviewProps) {
  const t = useI18n();
  const [lensOn, setLensOn] = useState(true);

  return (
    <section aria-label={t.source.preview} className="on-navy relative flex h-full flex-col overflow-clip">
      <GuillocheRosette className="absolute -top-36 -left-40 w-[620px] text-navy-soft/25" />
      <div className="relative min-h-0 flex-1 overflow-hidden px-6 pt-8 sm:px-12 sm:pt-12">
        <div className="slide-out sheet-shadow mx-auto h-full max-w-[560px] overflow-hidden">
          <LensSheet starter={starter} lensOn={lensOn} />
        </div>
      </div>
      <div className="relative border-t border-navy-soft/25 bg-navy-deep px-6 py-6 sm:px-12">
        <div className="reveal mx-auto max-w-[560px]" style={{ '--i': 8 } as CSSProperties}>
          <h2 className="font-display text-[28px] leading-none font-semibold text-white">{t.source.noSourceSelected}</h2>
          <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-navy-soft">
            {t.source.noSourceDetails}
          </p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={onOpenDocuments} className="btn-outline">
              {t.source.openDocuments}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={lensOn}
              aria-label={t.source.lens}
              onClick={() => setLensOn((on) => !on)}
              className="inline-flex max-lg:hidden pointer-coarse:hidden h-8 items-center gap-2 px-1 font-mono text-xs text-navy-soft hover:text-white"
            >
              {t.source.lens} {lensOn ? t.source.lensOn : t.source.lensOff}
              <span
                className={`flex h-4 w-7 rounded-full p-0.5 transition-colors ${lensOn ? 'bg-highlight' : 'bg-navy-soft/35'}`}
                aria-hidden="true"
              >
                <span
                  className={`size-3 rounded-full transition-transform ${lensOn ? 'translate-x-3 bg-navy' : 'bg-white'}`}
                />
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

interface PageCanvasProps {
  docId: string;
  page: number;
  language: 'EN' | 'DE';
  runtimeMode: RuntimeMode;
  citation: Citation | null;
  /** Set while the viewer is away from the selected citation's page. */
  returnPage: number | null;
  citedPages: number[];
  pulseKey: number;
  isDemo: boolean;
  onPageChange: (page: number) => void;
}

function PageCanvas({
  docId,
  page,
  language,
  runtimeMode,
  citation,
  returnPage,
  citedPages,
  pulseKey,
  isDemo,
  onPageChange,
}: PageCanvasProps) {
  const t = useI18n();
  const locale = useLocale();
  const scrollRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const pane = scrollRef.current;
    const mark = markRef.current;
    if (!pane || !mark) return;
    // Scrolls this pane only, so it cannot interrupt the answer pane's own scrolling.
    const offset = mark.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    pane.scrollTo({ top: pane.scrollTop + offset - pane.clientHeight / 2, behavior: 'smooth' });
  }, [pulseKey]);

  // Demo mode knows a few pages per document. With a live API only the cited page is known.
  const known = runtimeMode === 'demo' ? mockChunks.filter((c) => c.doc_id === docId) : citation ? [citation] : [];
  const sections = known
    .filter((c) => c.page_no === page)
    .filter((c, i, list) => list.findIndex((x) => x.surrounding_text === c.surrounding_text) === i);
  const ascending = (pages: number[]) => [...new Set(pages)].sort((a, b) => a - b);
  const cited = ascending(citedPages);
  const others = ascending(known.map((c) => c.page_no)).filter((p) => !cited.includes(p));

  return (
    <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-6">
      <div className="arrive sheet sheet-shadow relative mx-auto flex min-h-full max-w-[640px] flex-col bg-paper px-5 py-10 text-ink sm:px-10">
        <span className="absolute top-3 right-4 font-mono text-[11px] leading-4 text-ink-soft">{t.source.previewExcerpt}</span>
        {returnPage !== null && (
          <button
            type="button"
            onClick={() => onPageChange(returnPage)}
            className="mb-6 inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-navy underline decoration-navy-soft underline-offset-4 hover:decoration-navy"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t.source.backToCitedPage(returnPage)}
          </button>
        )}
        {isDemo && (
          <p className="mb-6 flex items-start gap-2 rounded-md bg-slate-100 px-3 py-2.5 text-[13px] leading-relaxed text-ink-soft">
            <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t.source.demoEntryNotice}
          </p>
        )}
        {sections.length > 0 ? (
          <div className="space-y-8" lang={language.toLowerCase()}>
            {sections.map((s) => (
              <section key={s.chunk_id}>
                <h3 className="font-display text-[23px] leading-[1.12] font-semibold text-navy">{sectionName(s)}</h3>
                <p className="mt-1.5 font-mono text-[11px] text-ink-soft" lang={locale}>{pageLabel(s, locale)}</p>
                <div className="mt-3 font-serif text-[15px] leading-[1.75] break-words hyphens-auto whitespace-pre-line text-slate-700">
                  {citation && citation.surrounding_text === s.surrounding_text ? (
                    <HighlightedText citation={citation} markRef={markRef} pulseKey={pulseKey} />
                  ) : (
                    s.surrounding_text
                  )}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="my-auto py-10 text-center">
            <p className="text-sm font-medium text-ink">{t.source.noExcerptForPage(page)}</p>
            <PageJumps label={t.source.citedInAnswer} pages={cited} cited onSelect={onPageChange} />
            <PageJumps label={t.source.otherPages} pages={others} onSelect={onPageChange} />
            {cited.length + others.length === 0 && (
              <p className="mt-1.5 text-sm text-ink-soft">{t.source.openSourceToRead}</p>
            )}
          </div>
        )}
        <p className="mt-auto pt-10 text-center font-mono text-xs text-ink-soft tabular-nums">{page}</p>
      </div>
    </div>
  );
}

interface PageJumpsProps {
  label: string;
  pages: number[];
  cited?: boolean;
  onSelect: (page: number) => void;
}

function PageJumps({ label, pages, cited = false, onSelect }: PageJumpsProps) {
  const t = useI18n();
  if (pages.length === 0) return null;
  return (
    <div className="mt-5">
      <p className="text-[13px] text-ink-soft">{label}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            aria-label={cited ? t.source.pageCitedLabel(p) : t.source.pageLabel(p)}
            onClick={() => onSelect(p)}
            className={`btn-outline min-w-10 font-mono ${cited ? 'border-navy text-navy shadow-[inset_0_0_0_1px_#213263]' : ''}`}
          >
            {cited && <span className="size-1.5 rounded-full bg-navy" aria-hidden="true" />}
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

interface HighlightedTextProps {
  citation: Citation;
  markRef: React.RefObject<HTMLElement | null>;
  pulseKey: number;
}

function normalizedMatch(text: string, quote: string): { start: number; end: number } | null {
  const normalizedText = text
    .replace(/\u00ad/g, '')
    .replace(/-\s*\n\s*/g, '')
    .replace(/[„“”]/g, '"');
  const normalizedQuote = quote
    .replace(/\u00ad/g, '')
    .replace(/-\s*\n\s*/g, '')
    .replace(/[„“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

  const chars: string[] = [];
  const positions: number[] = [];
  let pendingWhitespace = false;
  for (let index = 0; index < normalizedText.length; index += 1) {
    const char = normalizedText[index];
    if (/\s/.test(char)) {
      pendingWhitespace = true;
      continue;
    }
    if (pendingWhitespace && chars.length > 0) {
      chars.push(' ');
      positions.push(index);
    }
    pendingWhitespace = false;
    chars.push(char);
    positions.push(index);
  }

  const normalized = chars.join('');
  const matchStart = normalized.indexOf(normalizedQuote);
  if (!normalizedQuote || matchStart < 0) return null;
  const matchEnd = matchStart + normalizedQuote.length;
  if (matchStart >= positions.length) return null;
  const sourceStart = positions[matchStart];
  const endPosition = matchEnd - 1;
  const sourceEnd = endPosition < positions.length ? positions[endPosition] + 1 : text.length;
  return { start: sourceStart, end: sourceEnd };
}

function HighlightedText({ citation, markRef, pulseKey }: HighlightedTextProps) {
  const t = useI18n();
  const { surrounding_text: text, exact_quote: quote } = citation;
  const match = normalizedMatch(text, quote);
  if (!match) {
    return (
      <>
        <span className="mb-2 block font-mono text-[11px] font-semibold text-ink-soft">{t.source.matchedQuote}</span>
        <mark key={pulseKey} ref={markRef} className="cite-mark">{quote}</mark>
        {'\n\n'}
        {text}
      </>
    );
  }
  return (
    <>
      {text.slice(0, match.start)}
      <mark key={pulseKey} ref={markRef} className="cite-mark">
        {text.slice(match.start, match.end)}
      </mark>
      {text.slice(match.end)}
    </>
  );
}
