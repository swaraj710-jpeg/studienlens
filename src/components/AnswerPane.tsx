import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, KeyboardEvent, ReactNode } from 'react';
import { ArrowRight, ArrowUp, CircleAlert, Info } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import { pageLabel, sectionName, shortDocLabel } from '../lib/format';
import type { Citation, DocumentRecord, RagResponse } from '../types/rag';
import AbstentionCard from './AbstentionCard';
import CitationCard from './CitationCard';
import { hasSourceFilter, type Filters } from './filterModel';
import { GuillocheRosette } from './Guilloche';
import type { StarterIndex } from './LensSheet';
import TraceDrawer from './TraceDrawer';
import { formatUiError, localizeDisclaimer, useI18n, useLocale, type UiError } from '../i18n';

export interface Turn {
  id: number;
  question: string;
  filters: Filters;
  status: 'loading' | 'done' | 'error';
  response?: RagResponse;
  error?: UiError;
  languageLoading?: boolean;
  languageError?: UiError;
  pendingLanguage?: Filters['language'];
}

interface AnswerPaneProps {
  turns: Turn[];
  documents: DocumentRecord[];
  runtimeMode: RuntimeMode;
  activeCitation: { turnId: number; chunkId: string } | null;
  busy: boolean;
  onAsk: (question: string) => void;
  onHoverStarter: (index: StarterIndex) => void;
  onRetry: (turn: Turn, withoutFilters?: boolean) => void;
  onRetryLanguage: (turn: Turn) => void;
  onUseDemoMode?: (turn: Turn) => void;
  onSelectCitation: (turnId: number, citation: Citation) => void;
  onOpenDocuments: () => void;
}

export default function AnswerPane({
  turns,
  documents,
  runtimeMode,
  activeCitation,
  busy,
  onAsk,
  onHoverStarter,
  onRetry,
  onRetryLanguage,
  onUseDemoMode,
  onSelectCitation,
  onOpenDocuments,
}: AnswerPaneProps) {
  const lastTurnRef = useRef<HTMLElement>(null);
  const locale = useLocale();
  const t = useI18n();
  const last = turns[turns.length - 1];

  useEffect(() => {
    lastTurnRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [last?.id, last?.status]);

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite" aria-busy={busy}>
        {turns.length === 0 ? (
          <EmptyState onAsk={onAsk} onHoverStarter={onHoverStarter} />
        ) : (
          <div className="mx-auto max-w-3xl space-y-8 px-3 py-6 sm:px-5">
            {turns.map((turn) => (
              <article key={turn.id} ref={turn === last ? lastTurnRef : undefined} className="scroll-mt-5 space-y-3">
                <div className="flex justify-end">
                  <p className="arrive max-w-[85%] rounded-xl bg-navy px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-white">
                    {turn.question}
                  </p>
                </div>
                {turn.status === 'loading' && <AnswerSkeleton />}
                {turn.status === 'error' && (
                  <ErrorCard
                    message={turn.error}
                    onRetry={() => onRetry(turn)}
                    onUseDemoMode={onUseDemoMode ? () => onUseDemoMode(turn) : undefined}
                    disabled={busy}
                  />
                )}
                {turn.response &&
                  (turn.response.answerable ? (
                    <GroundedAnswer
                      response={turn.response}
                      documents={documents}
                      runtimeMode={runtimeMode}
                      activeChunkId={activeCitation?.turnId === turn.id ? activeCitation.chunkId : null}
                      onSelect={(c) => onSelectCitation(turn.id, c)}
                    />
                  ) : (
                    <AbstentionCard
                      response={turn.response}
                      runtimeMode={runtimeMode}
                      onOpenDocuments={onOpenDocuments}
                      onRetryUnfiltered={hasSourceFilter(turn.filters) && !busy ? () => onRetry(turn, true) : undefined}
                    />
                  ))}
                {turn.languageLoading && (
                  <p role="status" className="flex items-center gap-2 text-xs text-ink-soft">
                    <span className="size-3 animate-spin rounded-full border-2 border-navy/20 border-t-navy" aria-hidden="true" />
                    {t.answer.updatingLanguage}
                  </p>
                )}
                {turn.languageError && (
                  <p role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-red-800">
                    <span>
                      {t.answer.languageUpdateFailed} {formatUiError(turn.languageError, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRetryLanguage(turn)}
                      disabled={busy}
                      className="font-semibold underline underline-offset-2 disabled:opacity-50"
                    >
                      {t.answer.retry}
                    </button>
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
      <Composer busy={busy} onAsk={onAsk} />
    </>
  );
}

function EmptyState({ onAsk, onHoverStarter }: Pick<AnswerPaneProps, 'onAsk' | 'onHoverStarter'>) {
  const t = useI18n();

  return (
    <div className="relative flex min-h-full flex-col justify-center overflow-clip px-4 py-8 sm:px-10">
      <GuillocheRosette className="absolute -right-44 -bottom-52 w-[620px] text-navy/10 max-sm:hidden" />
      <div className="relative mx-auto w-full max-w-2xl">
        <h2 className="reveal sm:max-w-[13ch] font-display text-[46px] leading-[0.95] font-semibold text-navy sm:text-[68px]">
          {t.hero.title}
        </h2>
        <p
          className="reveal mt-5 max-w-[56ch] text-[15px] leading-relaxed text-pretty text-ink-soft"
          style={{ '--i': 2 } as CSSProperties}
        >
          {t.hero.subtitle}
        </p>
        <div className="mt-8 border-t-2 border-navy" onPointerLeave={() => onHoverStarter(null)}>
          {t.hero.starters.map(({ question, tag, abstains }, i) => (
            <button
              key={question}
              type="button"
              onClick={() => onAsk(question)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHoverStarter(i)}
              onFocus={() => onHoverStarter(i)}
              onBlur={() => onHoverStarter(null)}
              style={{ '--i': 4 + i } as CSSProperties}
              className="reveal group flex w-full items-center justify-between gap-5 border-b border-navy-soft py-3.5 text-left text-[15px] leading-[1.5] font-medium text-ink"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-1 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  <span className="marker">{question}</span>
                </span>
                <span
                  className={`shrink-0 font-mono text-[11px] whitespace-nowrap sm:text-right ${
                    abstains ? 'font-semibold text-amber-700' : 'font-normal text-ink-soft'
                  }`}
                >
                  {tag}
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-navy transition-transform duration-300 ease-settle group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
        <p
          className="reveal mt-4 font-mono text-[11px] leading-relaxed text-ink-soft"
          style={{ '--i': 9 } as CSSProperties}
        >
          {t.hero.footnote}
        </p>
      </div>
    </div>
  );
}

function AnswerSkeleton() {
  const t = useI18n();

  return (
    <div role="status" className="rounded-xl border border-line bg-white p-5">
      <span className="text-[13px] text-ink-soft">{t.answer.searching}</span>
      <div className="mt-4 animate-pulse space-y-3" aria-hidden="true">
        <div className="h-3.5 w-11/12 rounded bg-slate-200" />
        <div className="h-3.5 w-full rounded bg-slate-200" />
        <div className="h-3.5 w-2/3 rounded bg-slate-200" />
        <div className="grid gap-3 pt-3 sm:grid-cols-2">
          <div className="h-24 rounded-lg bg-slate-100" />
          <div className="h-24 rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

function ErrorCard({
  message,
  onRetry,
  onUseDemoMode,
  disabled,
}: {
  message?: UiError;
  onRetry: () => void;
  onUseDemoMode?: () => void;
  disabled: boolean;
}) {
  const t = useI18n();
  const locale = useLocale();

  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5">
      <p className="flex items-start gap-2.5 text-sm leading-relaxed text-red-900">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{t.answer.couldNotGetAnswer}</strong>{' '}
          {message ? formatUiError(message, locale) : t.errors.generic}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onRetry} disabled={disabled} className="btn-outline">
          {t.answer.retry}
        </button>
        {onUseDemoMode && (
          <button type="button" onClick={onUseDemoMode} disabled={disabled} className="btn-outline">
            {t.answer.useDemoMode}
          </button>
        )}
      </div>
    </div>
  );
}

interface GroundedAnswerProps {
  response: RagResponse;
  documents: DocumentRecord[];
  runtimeMode: RuntimeMode;
  activeChunkId: string | null;
  onSelect: (citation: Citation) => void;
}

function GroundedAnswer({ response, documents, runtimeMode, activeChunkId, onSelect }: GroundedAnswerProps) {
  const t = useI18n();
  const locale = useLocale();
  const { answer, citations, limitations_note } = response;
  const isDemo = (c: Citation) => documents.find((d) => d.doc_id === c.doc_id)?.is_demo_placeholder ?? false;
  const citationSection = (c: Citation) => sectionName(c).trim();
  const citationKey = (c: Citation) =>
    JSON.stringify([c.doc_id, c.page_no, citationSection(c)]);
  const seenCitationKeys = new Set<string>();
  const uniqueCitations = citations.filter((citation, index) => {
    const key = citationKey(citation);
    return citations.findIndex((candidate) => citationKey(candidate) === key) === index;
  });

  const pill = (c: Citation, key: number | string) => (
    <button
      key={key}
      type="button"
      onClick={() => onSelect(c)}
      aria-pressed={c.chunk_id === activeChunkId}
      title={`${citationSection(c)}, ${pageLabel(c, locale)}`}
      className={`mx-0.5 inline-flex items-center rounded border px-1.5 py-px align-baseline font-mono text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
        c.chunk_id === activeChunkId
          ? 'border-navy bg-navy text-white'
          : 'border-navy-soft bg-navy-tint text-navy hover:border-navy'
      }`}
    >
      {shortDocLabel(c, documents, locale)} · {t.citation.pageShort} {c.page_no}
      {citationSection(c) && (
        <> · {citationSection(c).match(/^§\s*\d+[A-Za-z]?/i)?.[0] ?? citationSection(c)}</>
      )}
    </button>
  );

  const renderInline = (text: string): ReactNode[] => {
    const nodes: ReactNode[] = [];
    let cursor = 0;
    for (const match of text.matchAll(/\[\[([^\]]+)\]\]|\[(\d+)\]/g)) {
      const citation = match[1] ? citations.find((c) => c.chunk_id === match[1]) : citations[Number(match[2]) - 1];
      nodes.push(text.slice(cursor, match.index));
      if (citation) {
        const key = citationKey(citation);
        if (!seenCitationKeys.has(key)) {
          seenCitationKeys.add(key);
          nodes.push(pill(citation, match.index));
        }
      }
      cursor = match.index + match[0].length;
    }
    nodes.push(text.slice(cursor));
    return nodes.map((n, i) => <Fragment key={i}>{n}</Fragment>);
  };

  const hasMarkers = /\[\[[^\]]+\]\]|\[\d+\]/.test(answer);

  return (
    <section className="arrive overflow-hidden rounded-xl border border-navy-soft bg-white shadow-[0_18px_40px_-30px_rgb(33_50_99/0.6)]">
      <div className="space-y-3 p-4 text-[15px] leading-[1.7] text-ink sm:p-5">
        {answer.split(/\n{2,}/).map((block, i) => {
          const lines = block.split('\n');
          const items = lines.filter((l) => l.startsWith('- '));
          const text = lines.filter((l) => !l.startsWith('- ')).join(' ');
          return (
            <Fragment key={i}>
              {text && <p>{renderInline(text)}</p>}
              {items.length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5 marker:text-slate-400">
                  {items.map((item, j) => (
                    <li key={j}>{renderInline(item.slice(2))}</li>
                  ))}
                </ul>
              )}
            </Fragment>
          );
        })}
        {!hasMarkers && uniqueCitations.length > 0 && <p>{uniqueCitations.map((c) => pill(c, c.chunk_id))}</p>}
        {limitations_note && (
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {runtimeMode === 'live' ? localizeDisclaimer(limitations_note, locale) : limitations_note}
          </p>
        )}
      </div>

      {citations.length > 0 && (
        <div className="border-t border-paper-line bg-paper p-4 sm:p-5">
          <h3 className="mb-3 font-display text-[22px] leading-none font-semibold text-navy">{t.answer.citedPassages}</h3>
          <div className="space-y-2.5">
            {citations.map((c, i) => (
              <div key={c.chunk_id} className="arrive" style={{ '--i': i + 2 } as CSSProperties}>
                <CitationCard
                  citation={c}
                  isDemo={isDemo(c)}
                  active={c.chunk_id === activeChunkId}
                  onSelect={() => onSelect(c)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      <TraceDrawer response={response} runtimeMode={runtimeMode} />
    </section>
  );
}

function Composer({ busy, onAsk }: { busy: boolean; onAsk: (q: string) => void }) {
  const t = useI18n();
  const [value, setValue] = useState('');
  const question = value.trim();

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!question || busy) return;
    onAsk(question);
    setValue('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="shrink-0 border-t border-line bg-white px-3 py-3 sm:px-5">
      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-lg border border-slate-300 bg-white p-1.5 focus-within:border-navy focus-within:ring-3 focus-within:ring-navy/10">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          maxLength={1000}
          id="question-input"
          aria-label={t.answer.questionLabel}
          aria-keyshortcuts="/"
          placeholder={t.answer.placeholder}
          className="field-sizing-content max-h-36 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-base leading-6 text-ink outline-none placeholder:text-slate-500 sm:text-[15px]"
        />
        <button
          type="submit"
          disabled={!question || busy}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-navy px-3.5 text-sm font-medium text-white transition-colors hover:bg-navy-deep disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          {t.answer.send} <ArrowUp className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
