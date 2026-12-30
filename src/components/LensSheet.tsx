import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { chunkById } from '../data/mockChunks';
import { useI18n, useLocale } from '../i18n';
import { pageLabel, sectionName } from '../lib/format';
import type { Citation } from '../types/rag';

/** Which starter question is hovered or focused: its index, or null when idle. */
export type StarterIndex = number | null;

const ABSTENTION_STARTER = 3;
const ZOOM = { min: 1.4, max: 2.6, start: 1.8 };
/** Lens radius plus the overhang of its handle; the centre never gets closer to an edge. */
const LENS_MARGIN = 108;

const credits = chunkById('tud-po-s5-p5')!;
const duration = chunkById('tud-po-s6-p5')!;
const kassel = chunkById('uks-po-s6-3-p3')!;
const failing = chunkById('tud-po-s19-1-p14')!;

interface Sheet {
  id: string;
  sections: { chunk: Citation; text: string }[];
  marked: Citation;
  source: string;
}

const dortmundSections = [
  // Only paragraph (2) of § 5, so that § 6 fits on the visible part of the sheet.
  { chunk: credits, text: credits.surrounding_text.split('\n\n')[1] },
  { chunk: duration, text: duration.surrounding_text },
];
const idleSheet: Sheet = { id: 'dortmund', sections: dortmundSections, marked: credits, source: 'TU Dortmund' };
const starterSheets: Sheet[] = [
  { id: 'dortmund', sections: dortmundSections, marked: duration, source: 'TU Dortmund' },
  {
    id: 'kassel',
    sections: [{ chunk: kassel, text: kassel.surrounding_text }],
    marked: kassel,
    source: 'Uni Kassel',
  },
  {
    id: 'failing',
    sections: [{ chunk: failing, text: failing.surrounding_text.split('\n\n')[1] }],
    marked: failing,
    source: 'TU Dortmund',
  },
];

function SheetText({ sheet }: { sheet: Sheet }) {
  return (
    <div
      key={sheet.id}
      className="sheet-swap space-y-7 px-7 pt-12 font-serif text-[15px] leading-[1.75] whitespace-pre-line sm:px-10"
      lang="de"
    >
      {sheet.sections.map(({ chunk, text }) => {
        const start = chunk === sheet.marked ? text.indexOf(chunk.exact_quote) : -1;
        const end = start + chunk.exact_quote.length;
        return (
          <div key={chunk.chunk_id}>
            <p className="font-display text-xl leading-tight font-semibold">{sectionName(chunk)}</p>
            <p className="mt-3">
              {start < 0 ? (
                text
              ) : (
                <>
                  {text.slice(0, start)}
                  <span data-quote className="sample-mark">
                    {text.slice(start, end)}
                  </span>
                  {text.slice(end)}
                </>
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}

interface LensSheetProps {
  starter: StarterIndex;
  lensOn: boolean;
}

/** Decorative sample page with a lens that rests on a clause and follows the mouse. */
export default function LensSheet({ starter, lensOn }: LensSheetProps) {
  const t = useI18n();
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(ZOOM.start);
  const abstains = starter === ABSTENTION_STARTER;
  const sheet = (starter !== null && starterSheets[starter]) || idleSheet;

  const moveTo = useCallback((x: number, y: number, following: boolean) => {
    const el = ref.current;
    if (!el) return;
    const clamp = (v: number, size: number) => Math.max(LENS_MARGIN, Math.min(size - LENS_MARGIN, v));
    el.toggleAttribute('data-following', following);
    el.style.setProperty('--lx', `${clamp(x, el.clientWidth)}px`);
    el.style.setProperty('--ly', `${clamp(y, el.clientHeight)}px`);
  }, []);

  const rest = useCallback(() => {
    const el = ref.current;
    const quote = el?.querySelector<HTMLElement>('[data-quote]');
    if (!el || !quote) return;
    const s = el.getBoundingClientRect();
    const q = quote.getBoundingClientRect();
    moveTo(q.left - s.left + q.width / 2, q.top - s.top + q.height / 2, false);
  }, [moveTo]);

  useEffect(rest, [rest, sheet]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(rest);
    observer.observe(el);
    void document.fonts.ready.then(rest);
    return () => observer.disconnect();
  }, [rest]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !lensOn) return;
    // Registered by hand because React's wheel listeners cannot prevent scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 33 : e.deltaY;
      const step = Math.max(-0.2, Math.min(0.2, -pixels * 0.002));
      setZoom((z) => Math.max(ZOOM.min, Math.min(ZOOM.max, z + step)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [lensOn]);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    moveTo(e.clientX - box.left, e.clientY - box.top, true);
  };

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-lens={lensOn ? 'on' : 'off'}
      onPointerMove={follow}
      onPointerLeave={rest}
      style={{ '--zoom': zoom } as CSSProperties}
      className="lens-sheet relative h-full w-full overflow-hidden bg-paper select-none"
    >
      <div className="lens-base absolute inset-0 overflow-hidden">
        <SheetText sheet={sheet} />
      </div>
      <div className="absolute inset-x-4 top-3 flex justify-between gap-4 font-mono text-[11px] leading-4 text-ink-soft">
        <span>
          {sheet.source} · {pageLabel(sheet.marked, locale)}
        </span>
        <span className="shrink-0">{t.lens.samplePreview}</span>
      </div>
      <div className="lens-view absolute inset-0 overflow-hidden bg-paper text-ink">
        <div className="lens-zoom h-full">
          <SheetText sheet={sheet} />
        </div>
      </div>
      <div className="lens-ring">
        <span className="lens-glint" />
        <span className="lens-readout">{zoom.toFixed(1)}×</span>
      </div>
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-navy-deep/45 transition-opacity duration-300 ${
          abstains ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span className="border border-warn bg-warn-tint px-3.5 py-2 font-mono text-[13px] font-semibold text-warn-ink shadow-lg">
          {t.lens.notInIndex}
        </span>
      </div>
    </div>
  );
}
