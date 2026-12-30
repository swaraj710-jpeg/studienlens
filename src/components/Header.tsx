import { Files, RotateCcw } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import { useI18n } from '../i18n';
import { GuillocheBand } from './Guilloche';

interface HeaderProps {
  documentCount: number | null;
  runtimeMode: RuntimeMode;
  liveApiStatus: 'connecting' | 'connected' | 'unavailable';
  canReset: boolean;
  onOpenDocuments: () => void;
  onReset: () => void;
}

export function LogoMark({ className = 'h-7 w-8' }: { className?: string }) {
  return (
    <svg viewBox="4 6 24 20" className={className} aria-hidden="true">
      <path d="M6 9.5c3.6-1.2 7-.8 10 1.3v13c-3-2.100-6.400-2.500-10-1.300z" fill="#fff" />
      <path d="M26 9.500c-3.600-1.200-7-.8-10 1.300v13c3-2.100 6.400-2.500 10-1.300z" fill="#C9D2EA" />
      <circle cx="20.500" cy="15.500" r="4" fill="#fff" stroke="#213263" strokeWidth="2" />
      <path d="m23.500 18.500 3.200 3.200" stroke="#213263" strokeWidth="2.400" strokeLinecap="round" />
    </svg>
  );
}

export default function Header({
  documentCount,
  runtimeMode,
  liveApiStatus,
  canReset,
  onOpenDocuments,
  onReset,
}: HeaderProps) {
  const t = useI18n();

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 px-3 sm:px-5 on-navy relative overflow-hidden">
      <GuillocheBand className="absolute inset-y-0 right-0 h-full w-full max-w-4xl text-navy-soft/25" />
      <div className="relative flex items-center gap-2.5">
        <LogoMark />
        <h1 className="font-display text-[26px] leading-none font-semibold text-white">
          Studien<span className="text-highlight">Lens</span>
        </h1>
      </div>

      <span className="relative ml-1 inline-flex shrink-0 items-center gap-1 rounded-md border border-navy-soft/40 bg-navy-deep/60 px-1.5 py-1 text-[10px] font-medium text-navy-soft sm:ml-2 sm:gap-2 sm:px-2.5 sm:text-xs">
        <span className="size-2 rounded-full bg-verified ring-2 ring-verified/35" aria-hidden="true" />
        {runtimeMode === 'demo'
          ? <><span className="sm:hidden">{t.header.demoShort}</span><span className="hidden sm:inline">{t.header.demoMode}</span></>
          : <><span className="sm:hidden">{t.header.liveShort}</span><span className="hidden sm:inline">
            {liveApiStatus === 'connected'
              ? t.header.liveApi
              : liveApiStatus === 'connecting'
                ? t.header.connecting
                : t.header.unavailable}
          </span></>}
      </span>

      <div className="relative ml-auto flex items-center gap-2">
        <button type="button" onClick={onOpenDocuments} className="btn-outline">
          <Files className="size-4" aria-hidden="true" />
          {t.header.documents(documentCount)}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={!canReset}
          aria-label={t.header.resetChat}
          title={t.header.resetChat}
          className="btn-outline btn-reset w-9 px-0"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
