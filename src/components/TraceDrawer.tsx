import { useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import { useI18n } from '../i18n';
import type { RagResponse } from '../types/rag';

export default function TraceDrawer({ response, runtimeMode }: { response: RagResponse; runtimeMode: RuntimeMode }) {
  const t = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { latency_ms, threshold } = response;
  const trace = [...response.trace].sort((a, b) => b.rerank_score - a.rerank_score);

  return (
    <div className="border-t border-paper-line bg-paper">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-[13px] font-medium text-ink-soft hover:bg-navy-tint hover:text-ink sm:px-5"
      >
        <ChevronRight className={`size-4 transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
        {t.trace.title}
        <span className="ml-auto font-mono text-xs font-normal">
          {t.trace.candidates(trace.length, latency_ms)}
        </span>
      </button>

      {open && (
        <div id={panelId} className="border-t border-line">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t.trace.region}>
            <table className="w-full min-w-[620px] text-left font-mono text-[11.5px] tabular-nums">
              <thead className="border-b border-navy text-navy">
                <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:align-bottom [&>th]:font-medium">
                  <th scope="col" className="pl-4! sm:pl-5!">{t.trace.chunkDoc}</th>
                  <th scope="col" className="text-right">{t.trace.page}</th>
                  <th scope="col" className="text-right">{t.trace.denseRank}</th>
                  <th scope="col" className="text-right">{t.trace.bm25Rank}</th>
                  <th scope="col" className="text-right">{t.trace.rrfScore}</th>
                  <th scope="col" className="w-36 pr-4! sm:pr-5!">{t.trace.rerankScore}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-line text-ink">
                {trace.map((c) => (
                  <tr key={c.chunk_id} title={c.excerpt} className="[&>td]:px-2 [&>td]:py-2">
                    <td className="max-w-48 normal-nums pl-4! sm:pl-5!">
                      <span className="block truncate font-medium">{c.chunk_id}</span>
                      <span className="block truncate text-ink-soft">{c.doc_title}</span>
                    </td>
                    <td className="text-right">{c.page_no}</td>
                    <td className="text-right">{c.dense_rank ?? '–'}</td>
                    <td className="text-right">{c.sparse_rank ?? '–'}</td>
                    <td className="text-right">{c.rrf_score.toFixed(4)}</td>
                    <td className="pr-4! sm:pr-5!">
                      <div className="flex items-center gap-2">
                        <div className="relative h-1.5 flex-1 bg-slate-200">
                          <div
                            className={`h-full ${c.rerank_score >= threshold ? 'bg-verified' : 'bg-slate-400'}`}
                            style={{ width: `${Math.min(100, c.rerank_score * 100)}%` }}
                          />
                          <div className="absolute -inset-y-1 w-px bg-navy" style={{ left: `${threshold * 100}%` }} />
                        </div>
                        <span className="w-7 text-right">{c.rerank_score.toFixed(2)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-4 py-2.5 text-xs text-ink-soft sm:px-5">
            {t.trace.thresholdLine(threshold.toFixed(2))}
            {runtimeMode === 'demo' && t.trace.simulated}
            {t.trace.sorted}
          </p>
        </div>
      )}
    </div>
  );
}
