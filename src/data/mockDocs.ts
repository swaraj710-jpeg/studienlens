import type { DocumentRecord } from '../types/rag';

export const TU_PO = 'tu-dortmund-po-ds-2020';
export const KASSEL_PO = 'uni-kassel-po-aids-2026';
export const TU_MHB = 'tu-dortmund-mhb-ds-demo';
export const RELOCATION = 'relocation-first-30-days-demo';

/**
 * page_count for the two official regulations is the length of the published PDF.
 * For the demo placeholders it is the number of demo pages in this app.
 */
export const mockDocs: DocumentRecord[] = [
  {
    doc_id: TU_PO,
    title: 'PO M.Sc. Data Science (Amtliche Mitteilungen Nr. 20/2020)',
    university: 'TU Dortmund',
    doc_type: 'Prüfungsordnung',
    version_date: '2020-09-23',
    language: 'DE',
    page_count: 22,
    source_url:
      'https://statistik.tu-dortmund.de/storages/statistik/r/Downloads/Studium/Ordnungen/Pruefungs-_und_Studienordnungen/PO_MSc_DaSc_2019.pdf',
    is_demo_placeholder: false,
  },
  {
    doc_id: KASSEL_PO,
    title: 'M.Sc. AI & Data Science — Examination Regulations',
    university: 'University of Kassel',
    doc_type: 'Prüfungsordnung',
    version_date: '2026-04-15',
    language: 'DE',
    page_count: 145,
    source_url:
      'https://www.uni-kassel.de/uni/en/studium/artificial-intelligence-and-data-science-master/pruefungsordnung-und-modulhandbuch.html',
    is_demo_placeholder: false,
  },
  {
    doc_id: TU_MHB,
    title: 'Module Handbook M.Sc. Data Science (Demo Entry)',
    university: 'TU Dortmund',
    doc_type: 'Modulhandbuch',
    version_date: '',
    language: 'EN',
    page_count: 1,
    source_url:
      'https://statistik.tu-dortmund.de/studieninteressierte/unsere-studiengaenge/master-data-science/',
    is_demo_placeholder: true,
  },
  {
    doc_id: RELOCATION,
    title: 'Anmeldung & First 30 Days Guide (Demo Entry)',
    university: 'Relocation Checklist',
    doc_type: 'Checklist',
    version_date: '',
    language: 'EN',
    page_count: 2,
    source_url: '#',
    is_demo_placeholder: true,
  },
];
