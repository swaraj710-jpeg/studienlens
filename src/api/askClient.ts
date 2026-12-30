import { mockDocs } from '../data/mockDocs';
import { getMockResponse } from '../data/mockResponses';
import type { AskRequest, DocumentRecord, RagResponse } from '../types/rag';

const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE = configuredApiBase?.replace(/\/+$/, '')
  || (!import.meta.env.PROD ? 'http://127.0.0.1:8000' : undefined);

export type RuntimeMode = 'demo' | 'live';
export const isLiveApiConfigured = Boolean(API_BASE);
export const initialRuntimeMode: RuntimeMode = isLiveApiConfigured ? 'live' : 'demo';

const MOCK_DELAY_MS = 600;
const API_TIMEOUT_MS = 70_000;

const apiUrl = (path: string) => `${API_BASE}${path}`;

async function fetchApi(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, API_TIMEOUT_MS);
  const forwardAbort = () => controller.abort(signal?.reason);
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    return await fetch(apiUrl(path), { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new Error('The API request timed out.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function normalizeRequest(request: AskRequest): AskRequest {
  const normalizeFilter = (value: string | undefined) => {
    const normalized = value?.trim();
    return normalized && normalized !== 'All' && normalized !== 'Auto' ? normalized : undefined;
  };
  return {
    ...request,
    university: normalizeFilter(request.university),
    doc_type: normalizeFilter(request.doc_type),
    language: request.language?.trim() || undefined,
  };
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`The API responded with status ${res.status}.`);
  return (await res.json()) as T;
}

export async function askQuestion(
  request: AskRequest,
  signal?: AbortSignal,
  mode: RuntimeMode = initialRuntimeMode,
): Promise<RagResponse> {
  const normalizedRequest = normalizeRequest(request);
  if (mode === 'demo' || !API_BASE) {
    const start = performance.now();
    await delay(MOCK_DELAY_MS, signal);
    const response = getMockResponse(normalizedRequest);
    return { ...response, latency_ms: Math.round(performance.now() - start) };
  }
  const res = await fetchApi('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(normalizedRequest),
  }, signal);
  return readJson<RagResponse>(res);
}

export async function fetchDocuments(
  signal?: AbortSignal,
  mode: RuntimeMode = initialRuntimeMode,
): Promise<DocumentRecord[]> {
  if (mode === 'demo' || !API_BASE) return mockDocs;
  return readJson<DocumentRecord[]>(await fetchApi('/api/documents', {}, signal));
}
