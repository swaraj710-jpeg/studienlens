export interface Filters {
  university: string;
  docType: string;
  language: 'Auto' | 'EN' | 'DE';
}

export const DEFAULT_FILTERS: Filters = { university: '', docType: '', language: 'Auto' };

const isNarrowingValue = (value: string | undefined) => Boolean(value?.trim() && value !== 'All');

export const hasSourceFilter = (f: Filters) =>
  isNarrowingValue(f.university) || isNarrowingValue(f.docType);
