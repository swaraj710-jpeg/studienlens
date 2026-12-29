import { ChevronDown } from 'lucide-react';

export interface Filters {
  university: string;
  docType: string;
  language: 'Auto' | 'EN' | 'DE';
}

export const DEFAULT_FILTERS: Filters = { university: '', docType: '', language: 'Auto' };

export const hasSourceFilter = (f: Filters) => Boolean(f.university || f.docType);

const UNIVERSITIES = [
  { value: '', label: 'All universities' },
  { value: 'TU Dortmund', label: 'TU Dortmund' },
  { value: 'University of Kassel', label: 'University of Kassel' },
  { value: 'Relocation Checklist', label: 'Relocation Guides' },
];
const DOC_TYPES = [
  { value: '', label: 'All types' },
  { value: 'Prüfungsordnung', label: 'Prüfungsordnung' },
  { value: 'Modulhandbuch', label: 'Modulhandbuch' },
  { value: 'Checklist', label: 'Checklist' },
];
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
  onChange: (filters: Filters) => void;
}

export default function FilterBar({ filters, onChange }: FilterBarProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white/80 px-3 py-2.5 sm:px-5">
      <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto">
        <FilterSelect
          label="University"
          value={filters.university}
          options={UNIVERSITIES}
          onChange={(university) => onChange({ ...filters, university })}
        />
        <FilterSelect
          label="Type"
          value={filters.docType}
          options={DOC_TYPES}
          onChange={(docType) => onChange({ ...filters, docType })}
        />
      </div>
      <fieldset className="flex h-9 items-center rounded-full border border-line bg-canvas p-0.5 sm:ml-auto">
        <legend className="sr-only">Answer language</legend>
        {LANGUAGES.map((lang) => (
          <label
            key={lang}
            title={lang === 'Auto' ? 'Answer in the language of the question' : `Answer in ${lang === 'EN' ? 'English' : 'German'}`}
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
    </div>
  );
}
