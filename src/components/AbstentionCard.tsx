import { ShieldAlert } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import type { RagResponse } from '../types/rag';
import TraceDrawer from './TraceDrawer';

const percent = (n: number) => `${Math.min(100, Math.max(0, n * 100))}%`;

function ScoreMeter({ score, threshold }: { score: number; threshold: number }) {
  return (
    <div
      role="img"
      aria-label={`Best rerank score ${score.toFixed(2)}, below the threshold of ${threshold.toFixed(2)}`}
      className="mt-4 border border-amber-300 bg-warn-tint p-3.5 font-mono"
    >
      <div className="flex justify-between text-xs text-ink-soft">
        <span>Best match <strong className="font-semibold text-warn-ink tabular-nums">{score.toFixed(2)}</strong></span>
        <span>Threshold <strong className="font-semibold text-navy tabular-nums">{threshold.toFixed(2)}</strong></span>
      </div>
      <div className="relative mt-3 h-2.5 bg-amber-100">
        <div className="meter-fill h-full bg-warn" style={{ width: percent(score) }} />
        <div className="absolute -inset-y-1.5 w-0.5 rounded bg-navy" style={{ left: percent(threshold) }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-soft tabular-nums">
        <span>0</span>
        <span>1</span>
      </div>
    </div>
  );
}

interface AbstentionCardProps {
  response: RagResponse;
  runtimeMode: RuntimeMode;
  /** Provided when source filters were active for this question. */
  onRetryUnfiltered?: () => void;
  onOpenDocuments: () => void;
}

export default function AbstentionCard({
  response,
  runtimeMode,
  onRetryUnfiltered,
  onOpenDocuments,
}: AbstentionCardProps) {
  return (
    <section className="arrive overflow-hidden rounded-xl border-2 border-warn bg-paper">
      <div className="p-4 sm:p-5">
        <div className="flex gap-3">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden="true" />
          <div>
            <p className="font-display text-[21px] leading-[1.2] font-semibold text-pretty text-warn-ink">
              {response.max_rerank_score < response.threshold
                ? 'Not found in indexed documents — LLM generation skipped to prevent hallucination.'
                : 'Not found in indexed documents — checked top passages and abstained.'}
            </p>
            {response.limitations_note && (
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{response.limitations_note}</p>
            )}
          </div>
        </div>
        <ScoreMeter score={response.max_rerank_score} threshold={response.threshold} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onOpenDocuments} className="btn-outline border-navy text-navy">
            View indexed docs
          </button>
          {onRetryUnfiltered && (
            <button type="button" onClick={onRetryUnfiltered} className="btn-outline border-navy text-navy">
              Search all documents
            </button>
          )}
        </div>
      </div>
      <TraceDrawer response={response} runtimeMode={runtimeMode} />
    </section>
  );
}
