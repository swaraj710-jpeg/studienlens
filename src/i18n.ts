import { createContext, useContext } from 'react';

export type UiLocale = 'en' | 'de';
export type AnswerLanguage = 'Auto' | 'EN' | 'DE';

interface StarterPrompt {
  question: string;
  tag: string;
  abstains?: boolean;
}

interface Messages {
  header: {
    demoMode: string;
    demoShort: string;
    liveApi: string;
    liveShort: string;
    connecting: string;
    unavailable: string;
    documents: (count: number | null) => string;
    resetChat: string;
  };
  nav: {
    workspace: string;
    answers: string;
    source: string;
  };
  filters: {
    university: string;
    type: string;
    allUniversities: string;
    kassel: string;
    relocationGuides: string;
    allTypes: string;
    examRegulations: string;
    moduleHandbook: string;
    checklist: string;
    answerLanguage: string;
    languageHelp: Record<AnswerLanguage, string>;
    demoLanguageHelp: Record<AnswerLanguage, string>;
  };
  hero: {
    title: string;
    subtitle: string;
    starters: StarterPrompt[];
    footnote: string;
  };
  answer: {
    searching: string;
    couldNotGetAnswer: string;
    retry: string;
    useDemoMode: string;
    questionLabel: string;
    placeholder: string;
    send: string;
    citedPassages: string;
    updatingLanguage: string;
    languageUpdateFailed: string;
  };
  documents: {
    title: string;
    subtitle: string;
    close: string;
    loading: string;
    couldNotLoad: string;
    noDocuments: string;
    university: string;
    docType: string;
    version: string;
    demoEntry: string;
    pages: string;
    demoPages: (count: number) => string;
    preview: string;
    officialSource: string;
    noOfficialSource: string;
    retry: string;
    useDemoMode: string;
    note2026: string;
  };
  source: {
    preview: string;
    source: string;
    originalLanguage: (language: string) => string;
    previousPage: string;
    nextPage: string;
    pageOf: (page: number, total: number) => string;
    noOfficialSource: string;
    openOfficialSource: string;
    demoPreview: string;
    noMatchingSource: string;
    noMatchingDetails: string;
    noSourceSelected: string;
    noSourceDetails: string;
    openDocuments: string;
    lens: string;
    lensOn: string;
    lensOff: string;
    verified: string;
    unverified: string;
    demoExcerpt: string;
    copyQuote: string;
    copied: string;
    copyFailed: string;
    previewExcerpt: string;
    backToCitedPage: (page: number) => string;
    demoEntryNotice: string;
    noExcerptForPage: (page: number) => string;
    citedInAnswer: string;
    otherPages: string;
    openSourceToRead: string;
    pageCitedLabel: (page: number) => string;
    pageLabel: (page: number) => string;
    matchedQuote: string;
  };
  citation: {
    pageShort: string;
  };
  disclaimers: {
    tuDortmund2020: string;
    kasselRegulations: string;
  };
  abstention: {
    scoreDescription: (score: string, threshold: string) => string;
    bestMatch: string;
    threshold: string;
    notFoundSkipped: string;
    notFoundAbstained: string;
    viewDocuments: string;
    searchAllDocuments: string;
  };
  trace: {
    title: string;
    candidates: (count: number, latency: number) => string;
    region: string;
    chunkDoc: string;
    page: string;
    denseRank: string;
    bm25Rank: string;
    rrfScore: string;
    rerankScore: string;
    thresholdLine: (threshold: string) => string;
    simulated: string;
    sorted: string;
  };
  errors: {
    unreachable: string;
    timedOut: string;
    generic: string;
    wakingHint: string;
    httpStatus: (status: number) => string;
  };
  lens: {
    samplePreview: string;
    notInIndex: string;
  };
  formats: {
    notDated: string;
    pdfPage: (page: number) => string;
    printedPage: (page: number) => string;
    docTypeShort: Record<string, string>;
  };
}

export interface UiError {
  kind: 'unreachable' | 'timeout' | 'http' | 'other' | 'generic';
  status?: number;
  detail?: string;
  liveApiRequest: boolean;
}

export const messages: Record<UiLocale, Messages> = {
  en: {
    header: {
      demoMode: 'Demo Mode · Mock API Ready',
      demoShort: 'Demo',
      liveApi: 'Live API',
      liveShort: 'Live',
      connecting: 'Live API · Connecting…',
      unavailable: 'Live API · Unavailable',
      documents: (count) => count === null ? 'Documents' : `Documents (${count})`,
      resetChat: 'Reset chat',
    },
    nav: { workspace: 'Workspace', answers: 'Answers', source: 'Source' },
    filters: {
      university: 'University',
      type: 'Type',
      allUniversities: 'All universities',
      kassel: 'University of Kassel',
      relocationGuides: 'Relocation Guides',
      allTypes: 'All types',
      examRegulations: 'Examination regulations',
      moduleHandbook: 'Module handbook',
      checklist: 'Checklist',
      answerLanguage: 'Answer language',
      languageHelp: {
        Auto: "UI in English; answers match your question's language",
        EN: 'UI & answers in English',
        DE: 'UI & answers in German',
      },
      demoLanguageHelp: {
        Auto: 'UI and sample Demo answers are in English',
        EN: 'UI and sample Demo answers are in English',
        DE: 'UI in German; sample Demo answers remain in English',
      },
    },
    hero: {
      title: 'Find the rule, and the page it’s on',
      subtitle: 'Ask questions about indexed German Master’s study regulations and relocation docs — every answer is verified against page citations.',
      starters: [
        {
          question: "What is the standard duration and credit load for TU Dortmund's Data Science Master?",
          tag: 'TU Dortmund · DE',
        },
        {
          question: 'What documents are required for the University of Kassel Examination Regulations overview?',
          tag: 'Uni Kassel · DE',
        },
        {
          question: "How does the 5.0 failing grade work in TU Dortmund's PO?",
          tag: 'Exam rules · DE',
        },
        {
          question: 'What is the admission cutoff rank for Universität Augsburg?',
          tag: 'Abstention test',
          abstains: true,
        },
      ],
      footnote: 'Hybrid RRF · Exact quote check · Threshold abstention · Public PDFs only',
    },
    answer: {
      searching: 'Searching indexed pages…',
      couldNotGetAnswer: 'Could not get an answer.',
      retry: 'Retry',
      useDemoMode: 'Use Demo Mode',
      questionLabel: 'Your question',
      placeholder: 'Ask about credits, exam duration, retake rules, or Anmeldung…',
      send: 'Send',
      citedPassages: 'Cited passages',
      updatingLanguage: 'Updating the answer language…',
      languageUpdateFailed: 'Could not update the answer language.',
    },
    documents: {
      title: 'Indexed documents',
      subtitle: 'Answers only use these sources.',
      close: 'Close',
      loading: 'Loading documents…',
      couldNotLoad: 'Could not load the documents.',
      noDocuments: 'No documents are indexed yet.',
      university: 'University',
      docType: 'Document type',
      version: 'Version',
      demoEntry: 'Demo entry',
      pages: 'Pages',
      demoPages: (count) => `${count} (demo)`,
      preview: 'Preview',
      officialSource: 'Open official source',
      noOfficialSource: 'No official source',
      retry: 'Retry',
      useDemoMode: 'Use Demo Mode',
      note2026: 'Draft study plans for the TU Dortmund M.Sc. Data Science PO 2026 are available on the faculty website. They are not indexed here.',
    },
    source: {
      preview: 'Source preview',
      source: 'Source',
      originalLanguage: (language) => `Original document language: ${language} (read-only)`,
      previousPage: 'Previous page',
      nextPage: 'Next page',
      pageOf: (page, total) => `Page ${page} of ${total}`,
      noOfficialSource: 'No official source',
      openOfficialSource: 'Open official source',
      demoPreview: 'Demo preview excerpt — connect the real PDF backend for full page rendering',
      noMatchingSource: 'No matching source for this query',
      noMatchingDetails: 'No indexed passage met the answer threshold, so there is no source page to preview.',
      noSourceSelected: 'No source selected',
      noSourceDetails: 'Select a citation in an answer to see the quoted passage here, or open Documents to browse the index.',
      openDocuments: 'Open Documents',
      lens: 'Lens',
      lensOn: 'On',
      lensOff: 'Off',
      verified: 'Verified',
      unverified: 'Unverified',
      demoExcerpt: 'Demo excerpt',
      copyQuote: 'Copy quote',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      previewExcerpt: 'Preview excerpt',
      backToCitedPage: (page) => `Back to cited p. ${page}`,
      demoEntryNotice: 'Demo entry. This is placeholder text, not an official document.',
      noExcerptForPage: (page) => `No excerpt loaded for page ${page}`,
      citedInAnswer: 'Cited in this answer',
      otherPages: 'Other pages with excerpts',
      openSourceToRead: 'Open the official source to read this page.',
      pageCitedLabel: (page) => `Page ${page}, cited in this answer`,
      pageLabel: (page) => `Page ${page}`,
      matchedQuote: 'Matched quote',
    },
    citation: { pageShort: 'p.' },
    disclaimers: {
      tuDortmund2020: 'This citation is from the 2020 version; verify that it still applies. English translation is for information purposes only; only the German version is legally binding.',
      kasselRegulations: 'The Uni Kassel FPO supplements its general AB Bachelor/Master regulations.',
    },
    abstention: {
      scoreDescription: (score, threshold) => `Best rerank score ${score}, below the threshold of ${threshold}`,
      bestMatch: 'Best match',
      threshold: 'Threshold',
      notFoundSkipped: 'Not found in indexed documents — LLM generation skipped to prevent hallucination.',
      notFoundAbstained: 'Not found in indexed documents — checked top passages and abstained.',
      viewDocuments: 'View indexed documents',
      searchAllDocuments: 'Search all documents',
    },
    trace: {
      title: 'Retrieval trace',
      candidates: (count, latency) => `${count} candidates, ${latency} ms`,
      region: 'Retrieval candidates',
      chunkDoc: 'Chunk / Doc',
      page: 'Page',
      denseRank: 'Dense rank',
      bm25Rank: 'BM25 rank',
      rrfScore: 'RRF score',
      rerankScore: 'Rerank score',
      thresholdLine: (threshold) => `The vertical line marks the ${threshold} answer threshold.`,
      simulated: ' Ranks and scores are simulated in demo mode.',
      sorted: ' Sorted by rerank score.',
    },
    errors: {
      unreachable: 'The API could not be reached. Check your connection.',
      timedOut: 'The API request timed out.',
      generic: 'Something went wrong.',
      wakingHint: 'The backend may be waking from sleep; startup can take about a minute. Retry or use Demo Mode.',
      httpStatus: (status) => `The API responded with status ${status}.`,
    },
    lens: {
      samplePreview: 'Sample preview',
      notInIndex: 'Not in index · Abstention test',
    },
    formats: {
      notDated: 'Not dated',
      pdfPage: (page) => `PDF p. ${page}`,
      printedPage: (page) => `printed p. ${page}`,
      docTypeShort: {
        Prüfungsordnung: 'PO',
        Modulhandbuch: 'Module Handbook',
        Checklist: '',
      },
    },
  },
  de: {
    header: {
      demoMode: 'Demo-Modus · Beispieldaten bereit',
      demoShort: 'Demo',
      liveApi: 'Live-API',
      liveShort: 'Live',
      connecting: 'Live-API · Verbindet…',
      unavailable: 'Live-API · Nicht erreichbar',
      documents: (count) => count === null ? 'Dokumente' : `Dokumente (${count})`,
      resetChat: 'Chat zurücksetzen',
    },
    nav: { workspace: 'Arbeitsbereich', answers: 'Antworten', source: 'Quelle' },
    filters: {
      university: 'Hochschule',
      type: 'Typ',
      allUniversities: 'Alle Hochschulen',
      kassel: 'Universität Kassel',
      relocationGuides: 'Umzugsleitfäden',
      allTypes: 'Alle Dokumenttypen',
      examRegulations: 'Prüfungsordnung',
      moduleHandbook: 'Modulhandbuch',
      checklist: 'Checkliste',
      answerLanguage: 'Sprache der Antwort',
      languageHelp: {
        Auto: 'Oberfläche auf Englisch; Antworten in der Sprache deiner Frage',
        EN: 'Oberfläche und Antworten auf Englisch',
        DE: 'Oberfläche und Antworten auf Deutsch',
      },
      demoLanguageHelp: {
        Auto: 'Oberfläche auf Englisch; Demo-Beispielantworten bleiben Englisch',
        EN: 'Oberfläche und Demo-Beispielantworten auf Englisch',
        DE: 'Oberfläche auf Deutsch; Demo-Beispielantworten bleiben Englisch',
      },
    },
    hero: {
      title: 'Finde die Regel und die passende Seite',
      subtitle: 'Frage zu den indexierten deutschen Master-Prüfungsordnungen und Umzugsunterlagen — jede Antwort wird anhand von Seitenzitaten geprüft.',
      starters: [
        {
          question: 'Wie lange dauert der Master Data Science an der TU Dortmund und wie viele Leistungspunkte umfasst er?',
          tag: 'TU Dortmund · DE',
        },
        {
          question: 'Welche Unterlagen verlangt die Prüfungsordnung der Universität Kassel?',
          tag: 'Uni Kassel · DE',
        },
        {
          question: 'Wie funktioniert die Note 5,0 in der Prüfungsordnung der TU Dortmund?',
          tag: 'Prüfungsregeln · DE',
        },
        {
          question: 'Welcher Grenzrang gilt für die Zulassung an der Universität Augsburg?',
          tag: 'Enthaltungstest',
          abstains: true,
        },
      ],
      footnote: 'Hybride RRF-Suche · Prüfung exakter Zitate · Enthaltung bei Unterschreitung des Schwellenwerts · Nur öffentliche PDFs',
    },
    answer: {
      searching: 'Indexierte Seiten werden durchsucht…',
      couldNotGetAnswer: 'Eine Antwort konnte nicht erstellt werden.',
      retry: 'Erneut versuchen',
      useDemoMode: 'Demo-Modus verwenden',
      questionLabel: 'Deine Frage',
      placeholder: 'Frage zu Leistungspunkten, Prüfungsdauer, Wiederholungen oder Anmeldung…',
      send: 'Senden',
      citedPassages: 'Zitierte Textstellen',
      updatingLanguage: 'Antwortsprache wird aktualisiert…',
      languageUpdateFailed: 'Die Antwortsprache konnte nicht aktualisiert werden.',
    },
    documents: {
      title: 'Indexierte Dokumente',
      subtitle: 'Antworten stützen sich ausschließlich auf diese Quellen.',
      close: 'Schließen',
      loading: 'Dokumente werden geladen…',
      couldNotLoad: 'Die Dokumente konnten nicht geladen werden.',
      noDocuments: 'Es sind noch keine Dokumente indexiert.',
      university: 'Hochschule',
      docType: 'Dokumenttyp',
      version: 'Fassung',
      demoEntry: 'Demo-Eintrag',
      pages: 'Seiten',
      demoPages: (count) => `${count} (Demo)`,
      preview: 'Vorschau',
      officialSource: 'Offizielle Quelle öffnen',
      noOfficialSource: 'Keine offizielle Quelle',
      retry: 'Erneut versuchen',
      useDemoMode: 'Demo-Modus verwenden',
      note2026: 'Entwürfe der Studienverlaufspläne zur PO 2026 des M.Sc. Data Science der TU Dortmund sind auf der Fakultätswebsite verfügbar. Sie sind hier nicht indexiert.',
    },
    source: {
      preview: 'Quellenvorschau',
      source: 'Quelle',
      originalLanguage: (language) => `Originalsprache des Dokuments: ${language} (nur lesbar)`,
      previousPage: 'Vorherige Seite',
      nextPage: 'Nächste Seite',
      pageOf: (page, total) => `Seite ${page} von ${total}`,
      noOfficialSource: 'Keine offizielle Quelle',
      openOfficialSource: 'Offizielle Quelle öffnen',
      demoPreview: 'Demo-Auszug — für die vollständige Seitenansicht muss das PDF-Backend verbunden sein',
      noMatchingSource: 'Keine passende Quelle für diese Frage',
      noMatchingDetails: 'Keine indexierte Textstelle erreicht den Antwort-Schwellenwert. Daher gibt es keine Quellenseite zur Vorschau.',
      noSourceSelected: 'Keine Quelle ausgewählt',
      noSourceDetails: 'Wähle ein Zitat in einer Antwort aus, um die Textstelle hier zu sehen, oder öffne die Dokumente, um den Index zu durchsuchen.',
      openDocuments: 'Dokumente öffnen',
      lens: 'Linse',
      lensOn: 'An',
      lensOff: 'Aus',
      verified: 'Geprüft',
      unverified: 'Nicht geprüft',
      demoExcerpt: 'Demo-Auszug',
      copyQuote: 'Zitat kopieren',
      copied: 'Kopiert',
      copyFailed: 'Kopieren fehlgeschlagen',
      previewExcerpt: 'Vorschauauszug',
      backToCitedPage: (page) => `Zurück zum Zitat auf S. ${page}`,
      demoEntryNotice: 'Demo-Eintrag. Dies ist Platzhaltertext und kein offizielles Dokument.',
      noExcerptForPage: (page) => `Für Seite ${page} ist kein Auszug geladen`,
      citedInAnswer: 'In dieser Antwort zitiert',
      otherPages: 'Weitere Seiten mit Auszügen',
      openSourceToRead: 'Öffne die offizielle Quelle, um diese Seite zu lesen.',
      pageCitedLabel: (page) => `Seite ${page}, in dieser Antwort zitiert`,
      pageLabel: (page) => `Seite ${page}`,
      matchedQuote: 'Übereinstimmendes Zitat',
    },
    citation: { pageShort: 'S.' },
    disclaimers: {
      tuDortmund2020: 'Dieses Zitat stammt aus der Fassung von 2020. Bitte prüfe, ob es noch gilt. Die englische Übersetzung dient nur der Information; rechtsverbindlich ist ausschließlich die deutsche Fassung.',
      kasselRegulations: 'Die Prüfungsordnung der Universität Kassel wird durch die Allgemeinen Bestimmungen für Bachelor- und Masterstudiengänge (AB Bachelor/Master) ergänzt.',
    },
    abstention: {
      scoreDescription: (score, threshold) => `Bester Neusortierungswert ${score}, unter dem Schwellenwert ${threshold}`,
      bestMatch: 'Bester Treffer',
      threshold: 'Schwellenwert',
      notFoundSkipped: 'In den indexierten Dokumenten nicht gefunden — die Sprachmodell-Antwort wurde zur Vermeidung unbelegter Aussagen übersprungen.',
      notFoundAbstained: 'In den indexierten Dokumenten nicht gefunden — die besten Textstellen wurden geprüft, aber es wird keine Antwort gegeben.',
      viewDocuments: 'Indexierte Dokumente anzeigen',
      searchAllDocuments: 'Alle Dokumente durchsuchen',
    },
    trace: {
      title: 'Retrieval-Verlauf',
      candidates: (count, latency) => `${count} Kandidaten, ${latency} ms`,
      region: 'Retrieval-Kandidaten',
      chunkDoc: 'Textabschnitt / Dokument',
      page: 'Seite',
      denseRank: 'Dense-Rang',
      bm25Rank: 'BM25-Rang',
      rrfScore: 'RRF-Wert',
      rerankScore: 'Neusortierungswert',
      thresholdLine: (threshold) => `Die senkrechte Linie markiert den Antwort-Schwellenwert ${threshold}.`,
      simulated: ' Ränge und Werte werden im Demo-Modus simuliert.',
      sorted: ' Nach Neusortierungswert sortiert.',
    },
    errors: {
      unreachable: 'Die API ist nicht erreichbar. Prüfe deine Verbindung.',
      timedOut: 'Die API-Anfrage hat das Zeitlimit überschritten.',
      generic: 'Ein Fehler ist aufgetreten.',
      wakingHint: 'Das Backend wacht möglicherweise gerade auf; der Start kann etwa eine Minute dauern. Versuche es erneut oder nutze den Demo-Modus.',
      httpStatus: (status) => `Die API hat den Status ${status} zurückgegeben.`,
    },
    lens: {
      samplePreview: 'Beispielvorschau',
      notInIndex: 'Nicht im Index · Enthaltungstest',
    },
    formats: {
      notDated: 'Ohne Datumsangabe',
      pdfPage: (page) => `PDF S. ${page}`,
      printedPage: (page) => `Druckseite ${page}`,
      docTypeShort: {
        Prüfungsordnung: 'PO',
        Modulhandbuch: 'Modulhandbuch',
        Checklist: '',
      },
    },
  },
};

export function localizeDisclaimer(note: string, locale: UiLocale): string {
  if (locale !== 'de') return note;
  const normalized = note.trim().replace(/\s+/g, ' ').toLowerCase();
  const versionDisclaimer = messages.en.disclaimers.tuDortmund2020
    .trim().replace(/\s+/g, ' ').toLowerCase();
  if (normalized === versionDisclaimer) return messages.de.disclaimers.tuDortmund2020;
  if (
    /\bab bachelor\/master\b/i.test(note)
    && /\b(?:supplement(?:s|ed)?|complement(?:s|ed)?|read together|alongside)\b/i.test(note)
  ) {
    return messages.de.disclaimers.kasselRegulations;
  }
  return note;
}

export const LocaleContext = createContext<UiLocale>('en');

export function classifyUiError(error: unknown, liveApiRequest: boolean): UiError {
  if (error instanceof TypeError) return { kind: 'unreachable', liveApiRequest };
  if (error instanceof Error && /timed out/i.test(error.message)) {
    return { kind: 'timeout', liveApiRequest };
  }
  const status = error instanceof Error ? error.message.match(/status (\d+)/i)?.[1] : undefined;
  if (status) return { kind: 'http', status: Number(status), liveApiRequest };
  if (error instanceof Error) return { kind: 'other', detail: error.message, liveApiRequest };
  return { kind: 'generic', liveApiRequest };
}

export function formatUiError(error: UiError, locale: UiLocale): string {
  const copy = messages[locale].errors;
  const detail = error.kind === 'unreachable'
    ? copy.unreachable
    : error.kind === 'timeout'
      ? copy.timedOut
      : error.kind === 'http'
        ? copy.httpStatus(error.status ?? 0)
        : error.kind === 'other'
          ? error.detail ?? copy.generic
          : copy.generic;
  return error.liveApiRequest ? `${detail} ${copy.wakingHint}` : detail;
}

export function useLocale(): UiLocale {
  return useContext(LocaleContext);
}

export function useI18n(): Messages {
  return messages[useLocale()];
}
