import { ChevronDown } from 'lucide-react';
import type { RuntimeMode } from '../api/askClient';
import { useI18n } from '../i18n';
import type { Filters } from './filterModel';

const LANGUAGES: Filters['language'][] = ['Auto', 'EN', 'DE'];

interface SelectProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, options, onChange }: SelectProps) {
  return (
    <label
      className={`relative flex h-9 min-w-0 items-center rounded-md border text-[13px] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-navy ${
        value ? 'border-navy-soft bg-navy-tint' : 'border-line bg-white hover:border-slate-300'
      }`}
    >
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-7 pl-2.5 font-medium text-ink outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-ink-soft" aria-hidden="true" />
    </label>
  );
}

interface FilterBarProps {
  filters: Filters;
  runtimeMode: RuntimeMode;
  onChange: (filters: Filters) => void;
}

export default function FilterBar({ filters, runtimeMode, onChange }: FilterBarProps) {
  const t = useI18n();
  const universities = [
    { value: '', label: t.filters.allUniversities },
    { value: 'TU Dortmund', label: 'TU Dortmund' },
    { value: 'University of Kassel', label: t.filters.kassel },
    { value: 'Relocation Checklist', label: t.filters.relocationGuides },
  ];
  const docTypes = [
    { value: '', label: t.filters.allTypes },
    { value: 'Prüfungsordnung', label: t.filters.examRegulations },
    { value: 'Modulhandbuch', label: t.filters.moduleHandbook },
    { value: 'Checklist', label: t.filters.checklist },
  ];

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white/80 px-3 py-2.5 sm:px-5">
      <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto">
        <FilterSelect
          label={t.filters.university}
          value={filters.university}
          options={universities}
          onChange={(university) => onChange({ ...filters, university })}
        />
        <FilterSelect
          label={t.filters.type}
          value={filters.docType}
          options={docTypes}
          onChange={(docType) => onChange({ ...filters, docType })}
        />
      </div>
      <div className="flex flex-col items-start gap-1 sm:ml-auto">
        <fieldset className="flex h-9 items-center rounded-full border border-line bg-canvas p-0.5">
          <legend className="sr-only">{t.filters.answerLanguage}</legend>
          {LANGUAGES.map((lang) => (
            <label
              key={lang}
              className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-ink-soft hover:text-ink has-checked:bg-navy has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-navy"
            >
              <input
                type="radio"
                name="language"
                value={lang}
                checked={filters.language === lang}
                onChange={() => onChange({ ...filters, language: lang })}
                className="sr-only"
              />
              {lang}
            </label>
          ))}
        </fieldset>
        <p aria-live="polite" className="max-w-52 px-1 text-[10px] leading-tight text-ink-soft">
          {runtimeMode === 'demo'
            ? t.filters.demoLanguageHelp[filters.language]
            : t.filters.languageHelp[filters.language]}
        </p>
      </div>
    </div>
  );
}
