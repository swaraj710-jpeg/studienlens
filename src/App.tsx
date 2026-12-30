import { useCallback, useEffect, useRef, useState } from 'react';
import {
  askQuestion,
  fetchDocuments,
  initialRuntimeMode,
  isLiveApiConfigured,
  type RuntimeMode,
} from './api/askClient';
import AnswerPane, { type Turn } from './components/AnswerPane';
import DocumentsModal from './components/DocumentsModal';
import FilterBar from './components/FilterBar';
import Header from './components/Header';
import SourcePreviewPane from './components/SourcePreviewPane';
import type { StarterIndex } from './components/LensSheet';
import { DEFAULT_FILTERS, type Filters } from './components/filterModel';
import type { Citation, DocumentRecord, RagResponse } from './types/rag';
import { classifyUiError, LocaleContext, messages, type UiError } from './i18n';

interface Preview {
  docId: string;
  page: number;
  citation: Citation | null;
  turnId: number | null;
  pulseKey: number;
}

type Tab = 'answers' | 'source';

function responseCacheKey(turn: Turn, language: Filters['language']) {
  return JSON.stringify([turn.id, turn.question, turn.filters.university, turn.filters.docType, language]);
}

function detectResponseLanguage(answer: string): Exclude<Filters['language'], 'Auto'> {
  const text = answer.toLowerCase();
  const german = (text.match(/\b(?:der|die|das|ein|eine|einer|einen|einem|eines|den|dem|des|und|ist|sind|mit|wird|werden|wurde|nicht|beträgt|regelstudienzeit|leistungspunkte)\b/g) ?? []).length
    + (text.match(/[äöüß]/g) ?? []).length * 2;
  const english = (text.match(/\b(?:the|and|is|are|for|with|from|this|that|in|of|to|you|your|according|normally|usually)\b/g) ?? []).length;
  return german > english ? 'DE' : 'EN';
}

export default function App() {
  const [documents, setDocuments] = useState<DocumentRecord[] | null>(null);
  const [documentsError, setDocumentsError] = useState<UiError | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [hoveredStarter, setHoveredStarter] = useState<StarterIndex>(null);
  const [tab, setTab] = useState<Tab>('answers');
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>(initialRuntimeMode);
  const [liveApiStatus, setLiveApiStatus] = useState<'connecting' | 'connected' | 'unavailable'>(
    isLiveApiConfigured ? 'connecting' : 'connected',
  );
  const [noMatchingSource, setNoMatchingSource] = useState(false);
  const request = useRef<AbortController | null>(null);
  const responseCache = useRef(new Map<string, RagResponse>());
  const nextId = useRef(1);
  const locale = filters.language === 'DE' ? 'de' : 'en';
  const t = messages[locale];

  const busy = turns.some((t) => t.status === 'loading' || t.languageLoading);

  const loadDocuments = useCallback(() => fetchDocuments(undefined, runtimeMode), [runtimeMode]);
  const applyDocuments = useCallback((docs: DocumentRecord[]) => {
    setDocuments(docs);
    setDocumentsError(null);
    if (runtimeMode === 'live') setLiveApiStatus('connected');
  }, [runtimeMode]);
  const reportDocumentsError = useCallback((err: unknown) => {
    setDocumentsError(classifyUiError(err, runtimeMode === 'live'));
    if (runtimeMode === 'live') setLiveApiStatus('unavailable');
  }, [runtimeMode]);

  useEffect(() => {
    let active = true;
    void loadDocuments().then(
      (docs) => { if (active) applyDocuments(docs); },
      (err: unknown) => { if (active) reportDocumentsError(err); },
    );
    return () => { active = false; };
  }, [applyDocuments, loadDocuments, reportDocumentsError]);

  const retryDocuments = () => {
    setDocumentsError(null);
    void loadDocuments().then(applyDocuments, reportDocumentsError);
  };

  const openPreview = (next: Omit<Preview, 'pulseKey'>) => {
    setNoMatchingSource(false);
    setPreview((prev) => ({ ...next, pulseKey: (prev?.pulseKey ?? 0) + 1 }));
  };

  const showResponseSource = (turn: Turn, response: RagResponse) => {
    const [first] = response.citations;
    if (response.answerable && first) {
      setNoMatchingSource(false);
      openPreview({ docId: first.doc_id, page: first.page_no, citation: first, turnId: turn.id });
    } else {
      setPreview(null);
      setNoMatchingSource(true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      setTab('answers');
      requestAnimationFrame(() => document.getElementById('question-input')?.focus());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const run = async (turn: Turn, mode: RuntimeMode = runtimeMode) => {
    const controller = new AbortController();
    request.current = controller;
    const update = (patch: Partial<Turn>) =>
      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, ...patch } : t)));
    try {
      const { university, docType, language } = turn.filters;
      const response = await askQuestion({
        question: turn.question,
        university,
        doc_type: docType,
        language,
      }, controller.signal, mode);
      update({
        status: 'done',
        response,
        languageLoading: false,
        languageError: undefined,
        pendingLanguage: undefined,
      });
      if (mode === 'live') {
        responseCache.current.set(responseCacheKey(turn, language), response);
        if (language === 'Auto') {
          responseCache.current.set(responseCacheKey(turn, detectResponseLanguage(response.answer)), response);
        }
      }
      if (mode === 'live') setLiveApiStatus('connected');
      showResponseSource(turn, response);
    } catch (err) {
      if (controller.signal.aborted) return;
      update({ status: 'error', error: classifyUiError(err, mode === 'live') });
      if (mode === 'live') setLiveApiStatus('unavailable');
    }
  };

  const updateAnswerLanguage = async (turn: Turn, language: Filters['language']) => {
    request.current?.abort();
    const key = responseCacheKey(turn, language);
    const cached = responseCache.current.get(key);
    if (cached) {
      setTurns((prev) => prev.map((item) => item.id === turn.id
        ? {
            ...item,
            filters: { ...item.filters, language },
            status: 'done',
            response: cached,
            languageLoading: false,
            languageError: undefined,
            pendingLanguage: undefined,
          }
        : item));
      showResponseSource(turn, cached);
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setTurns((prev) => prev.map((item) => item.id === turn.id
      ? { ...item, languageLoading: true, languageError: undefined, pendingLanguage: language }
      : item));
    try {
      const response = await askQuestion({
        question: turn.question,
        university: turn.filters.university,
        doc_type: turn.filters.docType,
        language,
      }, controller.signal, 'live');
      if (controller.signal.aborted) return;
      const updatedTurn = { ...turn, filters: { ...turn.filters, language } };
      responseCache.current.set(key, response);
      if (language === 'Auto') {
        responseCache.current.set(responseCacheKey(turn, detectResponseLanguage(response.answer)), response);
      }
      setTurns((prev) => prev.map((item) => item.id === turn.id
        ? {
            ...item,
            filters: updatedTurn.filters,
            status: 'done',
            response,
            languageLoading: false,
            languageError: undefined,
            pendingLanguage: undefined,
          }
        : item));
      setLiveApiStatus('connected');
      showResponseSource(updatedTurn, response);
    } catch (err) {
      if (controller.signal.aborted) return;
      setTurns((prev) => prev.map((item) => item.id === turn.id
        ? {
            ...item,
            languageLoading: false,
            languageError: classifyUiError(err, true),
          }
        : item));
      setLiveApiStatus('unavailable');
    }
  };

  const updateFilters = (next: Filters) => {
    setFilters(next);
    if (next.language === filters.language) return;
    const current = turns[turns.length - 1];
    if (
      runtimeMode === 'live'
      && current?.status === 'done'
      && current.response?.answerable
    ) {
      void updateAnswerLanguage(current, next.language);
    }
  };

  const ask = (question: string, withFilters = filters) => {
    if (busy) return;
    const turn: Turn = { id: nextId.current++, question, filters: withFilters, status: 'loading' };
    setTurns((prev) => [...prev, turn]);
    setNoMatchingSource(false);
    setHoveredStarter(null);
    setTab('answers');
    void run(turn);
  };

  const retry = (turn: Turn, withoutFilters = false) => {
    if (busy) return;
    if (withoutFilters) {
      const cleared = { ...turn.filters, university: '', docType: '', language: 'Auto' as const };
      setFilters(cleared);
      ask(turn.question, cleared);
      return;
    }
    setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, status: 'loading', error: undefined } : t)));
    void run(turn);
  };

  const retryInDemoMode = (turn: Turn) => {
    if (busy) return;
    setRuntimeMode('demo');
    setLiveApiStatus('connected');
    setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, status: 'loading', error: undefined } : t)));
    void run(turn, 'demo');
  };

  const reset = () => {
    request.current?.abort();
    responseCache.current.clear();
    setTurns([]);
    setPreview(null);
    setNoMatchingSource(false);
    setTab('answers');
  };

  const showSource = (next: Omit<Preview, 'pulseKey'>) => {
    openPreview(next);
    setTab('source');
  };

  // Citations of the answer being inspected, or of the latest one when browsing from Documents.
  const currentTurn = turns.find((t) => t.id === preview?.turnId) ?? turns[turns.length - 1];
  const currentCitations = (currentTurn?.response?.citations ?? []).filter((c) => c.doc_id === preview?.docId);

  const changePage = (page: number) => {
    if (!preview) return;
    const cited = preview.citation?.page_no === page ? preview.citation : currentCitations.find((c) => c.page_no === page);
    if (cited) openPreview({ docId: preview.docId, page, citation: cited, turnId: currentTurn.id });
    else setPreview({ ...preview, page });
  };

  // Active only while the viewer actually shows the cited page.
  const activeCitation = preview?.citation && preview.turnId !== null && preview.page === preview.citation.page_no
    ? { turnId: preview.turnId, chunkId: preview.citation.chunk_id }
    : null;

  return (
    <LocaleContext.Provider value={locale}>
    <div className="flex h-dvh flex-col overflow-hidden desk text-ink">
      <Header
        documentCount={documents?.length ?? null}
        runtimeMode={runtimeMode}
        liveApiStatus={liveApiStatus}
        canReset={turns.length > 0 || preview !== null}
        onOpenDocuments={() => setModalOpen(true)}
        onReset={reset}
      />

      <nav aria-label={t.nav.workspace} className="grid shrink-0 grid-cols-2 border-b border-line bg-white lg:hidden">
        {(['answers', 'source'] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`border-b-2 py-2.5 text-sm font-medium ${
              tab === id ? 'border-navy text-navy' : 'border-transparent text-ink-soft'
            }`}
          >
            {id === 'answers' ? t.nav.answers : t.nav.source}
          </button>
        ))}
      </nav>

      <main className="min-h-0 flex-1 lg:grid lg:grid-cols-[54fr_46fr]">
        <div className={`h-full min-h-0 min-w-0 flex-col ${tab === 'answers' ? 'flex' : 'hidden'} lg:flex`}>
          <FilterBar filters={filters} runtimeMode={runtimeMode} onChange={updateFilters} />
          <AnswerPane
            turns={turns}
            documents={documents ?? []}
            runtimeMode={runtimeMode}
            activeCitation={activeCitation}
            busy={busy}
            onAsk={(q) => ask(q)}
            onHoverStarter={setHoveredStarter}
            onOpenDocuments={() => setModalOpen(true)}
            onRetry={retry}
            onRetryLanguage={(turn) => {
              if (turn.pendingLanguage) void updateAnswerLanguage(turn, turn.pendingLanguage);
            }}
            onUseDemoMode={isLiveApiConfigured && runtimeMode === 'live' ? retryInDemoMode : undefined}
            onSelectCitation={(turnId, citation) =>
              showSource({ docId: citation.doc_id, page: citation.page_no, citation, turnId })}
          />
        </div>
        <div className={`h-full min-h-0 min-w-0 border-line lg:block lg:border-l ${tab === 'source' ? 'block' : 'hidden'}`}>
          <SourcePreviewPane
            document={documents?.find((d) => d.doc_id === preview?.docId) ?? null}
            citation={preview?.citation ?? null}
            runtimeMode={runtimeMode}
            noMatchingSource={noMatchingSource}
            page={preview?.page ?? 1}
            pulseKey={preview?.pulseKey ?? 0}
            starter={hoveredStarter}
            citedPages={currentCitations.map((c) => c.page_no)}
            onPageChange={changePage}
            onOpenDocuments={() => setModalOpen(true)}
          />
        </div>
      </main>

      <DocumentsModal
        open={modalOpen}
        documents={documents ?? []}
        error={documentsError}
        loading={!documents && !documentsError}
        onClose={() => setModalOpen(false)}
        onRetry={retryDocuments}
        onUseDemoMode={isLiveApiConfigured && runtimeMode === 'live'
          ? () => { setDocumentsError(null); setRuntimeMode('demo'); }
          : undefined}
        onPreview={(doc) => {
          setModalOpen(false);
          showSource({ docId: doc.doc_id, page: 1, citation: null, turnId: null });
        }}
      />
    </div>
    </LocaleContext.Provider>
  );
}
