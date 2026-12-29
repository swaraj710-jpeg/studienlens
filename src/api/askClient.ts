import { mockDocs } from '../data/mockDocs';
import { getMockResponse } from '../data/mockResponses';
import type { AskRequest, DocumentRecord, RagResponse } from '../types/rag';

const API_BASE = import.meta.env.VITE_API_BASE_URL as string | undefined;

/** True when no backend is configured and answers come from src/data. */
export const isMockMode = !API_BASE;

const MOCK_DELAY_MS = 600;

const apiUrl = (path: string) => `${API_BASE!.replace(/\/+$/, '')}${path}`;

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

export async function askQuestion(request: AskRequest, signal?: AbortSignal): Promise<RagResponse> {
  if (isMockMode) {
    const start = performance.now();
    await delay(MOCK_DELAY_MS, signal);
    const response = getMockResponse(request);
    return { ...response, latency_ms: Math.round(performance.now() - start) };
  }
  const res = await fetch(apiUrl('/api/ask'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  return readJson<RagResponse>(res);
}

export async function fetchDocuments(signal?: AbortSignal): Promise<DocumentRecord[]> {
  if (isMockMode) return mockDocs;
  return readJson<DocumentRecord[]>(await fetch(apiUrl('/api/documents'), { signal }));
}
