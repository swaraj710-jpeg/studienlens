import type { AskRequest, Citation, RagResponse, TraceCandidate } from '../types/rag';
import { chunkById, mockChunks } from './mockChunks';
import { KASSEL_PO, RELOCATION, TU_MHB, TU_PO, mockDocs } from './mockDocs';

export const RERANK_THRESHOLD = 0.45;

type Lang = 'EN' | 'DE';
type Localized = Record<Lang, string>;

type Topic =
  | 'thesis' | 'retake' | 'examRegistration' | 'anmeldung' | 'firstDays'
  | 'examDuration' | 'failing' | 'admission' | 'moduleHandbook' | 'duration';

interface Entry {
  topic: Topic;
  doc_id: string;
  chunks: string[];
  answer: Localized;
  note?: Localized;
  score: number;
}

const PO_NOTE: Localized = {
  EN: 'Based on the 2020 PO. PO 2026 draft study plans are listed on the TU Dortmund faculty page, so check which version applies to you.',
  DE: 'Grundlage ist die PO von 2020. Auf der Fakultätsseite der TU Dortmund gibt es Entwürfe für Studienpläne zur PO 2026. Prüfe, welche Fassung für dich gilt.',
};
const DEMO_NOTE: Localized = {
  EN: 'This answer uses a demo placeholder document, not an official source. Confirm the details with the responsible office.',
  DE: 'Diese Antwort beruht auf einem Demo-Platzhalter und nicht auf einer offiziellen Quelle. Kläre die Details mit der zuständigen Stelle.',
};

const entries: Entry[] = [
  {
    topic: 'duration', doc_id: TU_PO, score: 0.94,
    chunks: ['tud-po-s6-p5', 'tud-po-s5-p5'],
    answer: {
      EN: 'At TU Dortmund, the standard duration of the M.Sc. Data Science is four semesters (two years), including the Master’s thesis. [[tud-po-s6-p5]]\n\nYou normally earn 30 credits per semester, for 120 in total. One credit equals one ECTS point and stands for about 30 hours of work. [[tud-po-s5-p5]]',
      DE: 'An der TU Dortmund beträgt die Regelstudienzeit im M.Sc. Data Science vier Semester (zwei Jahre) einschließlich der Masterarbeit. [[tud-po-s6-p5]]\n\nPro Semester erwirbst du in der Regel 30 Leistungspunkte, insgesamt 120. Ein Leistungspunkt entspricht einem ECTS-Punkt und etwa 30 Stunden Arbeitsaufwand. [[tud-po-s5-p5]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'duration', doc_id: KASSEL_PO, score: 0.92,
    chunks: ['uks-po-s3-p2'],
    answer: {
      EN: 'At the University of Kassel, the M.Sc. Artificial Intelligence and Data Science has a standard duration of four semesters, including the final Master’s module. It carries 120 credits, 30 of them for that final module. [[uks-po-s3-p2]]',
      DE: 'An der Universität Kassel beträgt die Regelstudienzeit im M.Sc. Artificial Intelligence and Data Science vier Semester einschließlich des Masterabschlussmoduls. Insgesamt werden 120 Credits vergeben, davon 30 für das Masterabschlussmodul. [[uks-po-s3-p2]]',
    },
  },
  {
    topic: 'admission', doc_id: KASSEL_PO, score: 0.87,
    chunks: ['uks-po-s6-3-p3', 'uks-po-s6-1-p2', 'uks-po-s6-5-p3'],
    answer: {
      EN: 'Kassel’s examination regulations do not list individual documents. They say the examination board decides on admission from your written application documents. [[uks-po-s6-3-p3]]\n\nThose documents need to show:\n- A relevant Bachelor’s degree, or an equivalent one, of at least six semesters and 180 credits, with a grade of at least “gut” (good). [[uks-po-s6-1-p2]]\n- English at CEFR level B2. [[uks-po-s6-5-p3]]',
      DE: 'Die Kasseler Prüfungsordnung enthält keine Liste einzelner Unterlagen. Der Prüfungsausschuss entscheidet auf Grundlage der schriftlichen Bewerbungsunterlagen. [[uks-po-s6-3-p3]]\n\nDaraus muss hervorgehen:\n- Ein passender oder gleichwertiger Bachelorabschluss mit mindestens sechs Semestern und 180 Credits sowie mindestens der Note „gut“. [[uks-po-s6-1-p2]]\n- Englischkenntnisse auf Niveau B2. [[uks-po-s6-5-p3]]',
    },
    note: {
      EN: 'The exact upload checklist is not in the indexed text. See the application page of the University of Kassel.',
      DE: 'Die genaue Upload-Liste steht nicht im indexierten Text. Sie findet sich auf der Bewerbungsseite der Universität Kassel.',
    },
  },
  {
    topic: 'admission', doc_id: TU_PO, score: 0.9,
    chunks: ['tud-po-s3-p4'],
    answer: {
      EN: 'For TU Dortmund’s M.Sc. Data Science, § 3 asks for a final grade of at least 2.5 (“gut”) in the qualifying degree, English at CEFR level B2, and an account of your academic background of no more than two pages. [[tud-po-s3-p4]]',
      DE: 'Für den M.Sc. Data Science an der TU Dortmund verlangt § 3 mindestens die Gesamtnote 2,5 („gut“) im vorausgesetzten Abschluss, Englisch auf Niveau B2 und eine höchstens zweiseitige Darstellung des fachlichen Werdegangs. [[tud-po-s3-p4]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'failing', doc_id: TU_PO, score: 0.93,
    chunks: ['tud-po-s19-1-p14', 'tud-po-s19-3-p15', 'tud-po-s12-1-p10'],
    answer: {
      EN: 'In TU Dortmund’s PO, 5.0 means “nicht ausreichend”: the work has major shortcomings and no longer meets the requirements, so it is a fail. [[tud-po-s19-1-p14]]\n\nYou only earn a module’s credits once every required exam is graded at least 4.0 (“ausreichend”) or “bestanden”. [[tud-po-s19-3-p15]]\n\nA failed module exam or partial exam can be retaken twice. [[tud-po-s12-1-p10]]',
      DE: 'In der PO der TU Dortmund bedeutet 5,0 „nicht ausreichend“: Die Leistung genügt wegen erheblicher Mängel den Anforderungen nicht mehr und ist damit nicht bestanden. [[tud-po-s19-1-p14]]\n\nLeistungspunkte gibt es erst, wenn alle geforderten Prüfungsleistungen mindestens mit 4,0 („ausreichend“) oder „bestanden“ bewertet sind. [[tud-po-s19-3-p15]]\n\nEine nicht bestandene Modulprüfung oder Teilleistung kann zweimal wiederholt werden. [[tud-po-s12-1-p10]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'failing', doc_id: KASSEL_PO, score: 0.86,
    chunks: ['uks-po-s7-3-p4'],
    answer: {
      EN: 'At the University of Kassel, 4.0 (“ausreichend”) is the pass mark and 5.0 is “nicht ausreichend”. A failed module exam can be retaken twice. [[uks-po-s7-3-p4]]',
      DE: 'An der Universität Kassel ist 4,0 („ausreichend“) die Bestehensgrenze, 5,0 heißt „nicht ausreichend“. Nicht bestandene Modulprüfungen können zweimal wiederholt werden. [[uks-po-s7-3-p4]]',
    },
  },
  {
    topic: 'retake', doc_id: TU_PO, score: 0.95,
    chunks: ['tud-po-s12-1-p10', 'tud-po-s12-2-p10', 'tud-po-s12-3-p10'],
    answer: {
      EN: 'At TU Dortmund, a failed module exam or partial exam can be retaken twice. [[tud-po-s12-1-p10]]\n\nThe retake must happen within three semesters of the failed first attempt, or you lose the right to take the exam unless the delay was not your fault. [[tud-po-s12-2-p10]]\n\nThe Master’s thesis can be repeated only once, with a new topic. [[tud-po-s12-3-p10]]',
      DE: 'An der TU Dortmund kann eine nicht bestandene Modulprüfung oder Teilleistung zweimal wiederholt werden. [[tud-po-s12-1-p10]]\n\nDie Wiederholung muss innerhalb von drei Semestern nach dem erfolglosen Erstversuch erfolgen. Sonst erlischt der Prüfungsanspruch, außer du hast das Versäumnis nicht zu vertreten. [[tud-po-s12-2-p10]]\n\nDie Masterarbeit kann nur einmal mit neuem Thema wiederholt werden. [[tud-po-s12-3-p10]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'retake', doc_id: KASSEL_PO, score: 0.92,
    chunks: ['uks-po-s7-3-p4'],
    answer: {
      EN: 'At the University of Kassel, failed module exams can be retaken twice. A module you have passed cannot be repeated. [[uks-po-s7-3-p4]]',
      DE: 'An der Universität Kassel können nicht bestandene Modulprüfungen zweimal wiederholt werden. Bestandene Module können nicht wiederholt werden. [[uks-po-s7-3-p4]]',
    },
  },
  {
    topic: 'examDuration', doc_id: TU_PO, score: 0.93,
    chunks: ['tud-po-s8-p8'],
    answer: {
      EN: 'At TU Dortmund, written module exams last 60 to 240 minutes and oral module exams 20 to 45 minutes per student. [[tud-po-s8-p8]]',
      DE: 'An der TU Dortmund dauern schriftliche Modulprüfungen 60 bis 240 Minuten und mündliche 20 bis 45 Minuten pro Person. [[tud-po-s8-p8]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'examDuration', doc_id: KASSEL_PO, score: 0.91,
    chunks: ['uks-po-s7-2-p3'],
    answer: {
      EN: 'At the University of Kassel, written exams last 60 to 180 minutes and oral exams 20 to 40 minutes. [[uks-po-s7-2-p3]]',
      DE: 'An der Universität Kassel dauern schriftliche Prüfungen 60 bis 180 Minuten und mündliche 20 bis 40 Minuten. [[uks-po-s7-2-p3]]',
    },
  },
  {
    topic: 'examRegistration', doc_id: TU_PO, score: 0.92,
    chunks: ['tud-po-s11-p10'],
    answer: {
      EN: 'At TU Dortmund, you must register for each exam at least two weeks before it starts, unless the examiner sets a different deadline. You can deregister without giving a reason up to one week before an oral exam or one day before a written exam. [[tud-po-s11-p10]]',
      DE: 'An der TU Dortmund musst du dich spätestens zwei Wochen vor Prüfungsbeginn anmelden, sofern keine andere Frist festgelegt ist. Ohne Angabe von Gründen kannst du dich bis eine Woche vor einer mündlichen und bis einen Tag vor einer schriftlichen Prüfung abmelden. [[tud-po-s11-p10]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'thesis', doc_id: TU_PO, score: 0.94,
    chunks: ['tud-po-s20-5-p17', 'tud-po-s20-1-p16'],
    answer: {
      EN: 'At TU Dortmund, you have six months to write the Master’s thesis. In justified cases the examination board can grant one extension of up to six weeks. [[tud-po-s20-5-p17]]\n\nThe thesis is worth 27 credits, plus 3 for a seminar talk. [[tud-po-s20-1-p16]]',
      DE: 'An der TU Dortmund beträgt die Bearbeitungszeit der Masterarbeit sechs Monate. In begründeten Fällen ist einmalig eine Nachfrist von bis zu sechs Wochen möglich. [[tud-po-s20-5-p17]]\n\nDie Arbeit umfasst 27 Leistungspunkte, dazu kommen 3 für einen Seminarvortrag. [[tud-po-s20-1-p16]]',
    },
    note: PO_NOTE,
  },
  {
    topic: 'thesis', doc_id: KASSEL_PO, score: 0.92,
    chunks: ['uks-po-s10-p10'],
    answer: {
      EN: 'At the University of Kassel, you have 24 weeks for the Master’s thesis. You can request a topic once you have completed modules worth at least 60 credits. Thesis and colloquium together carry 30 credits. [[uks-po-s10-p10]]',
      DE: 'An der Universität Kassel beträgt die Bearbeitungszeit der Masterarbeit 24 Wochen. Das Thema wird auf Antrag ausgegeben, sobald Module im Umfang von mindestens 60 Credits absolviert sind. Arbeit und Kolloquium umfassen zusammen 30 Credits. [[uks-po-s10-p10]]',
    },
  },
  {
    topic: 'moduleHandbook', doc_id: TU_MHB, score: 0.63,
    chunks: ['tud-mhb-demo-p1'],
    answer: {
      EN: 'The indexed module handbook is a demo entry, so individual modules are not searchable yet. In general, a module description lists credit points, prerequisites and the form of assessment. [[tud-mhb-demo-p1]]',
      DE: 'Das indexierte Modulhandbuch ist ein Demo-Eintrag, einzelne Module sind noch nicht durchsuchbar. Modulbeschreibungen nennen in der Regel Leistungspunkte, Voraussetzungen und Prüfungsform. [[tud-mhb-demo-p1]]',
    },
    note: DEMO_NOTE,
  },
  {
    topic: 'anmeldung', doc_id: RELOCATION, score: 0.84,
    chunks: ['reloc-demo-p1'],
    answer: {
      EN: 'The demo guide suggests booking a Bürgeramt appointment early and registering your address, generally within two weeks of moving in. Bring your passport or ID, the registration form and your landlord’s confirmation of residence. [[reloc-demo-p1]]',
      DE: 'Der Demo-Leitfaden empfiehlt, früh einen Termin beim Bürgeramt zu buchen und den Wohnsitz in der Regel innerhalb von zwei Wochen nach dem Einzug anzumelden. Mitzubringen sind Pass oder Ausweis, das Anmeldeformular und die Wohnungsgeberbestätigung. [[reloc-demo-p1]]',
    },
    note: DEMO_NOTE,
  },
  {
    topic: 'firstDays', doc_id: RELOCATION, score: 0.79,
    chunks: ['reloc-demo-p1', 'reloc-demo-p2'],
    answer: {
      EN: 'The demo guide starts with registering your address (Anmeldung). [[reloc-demo-p1]]\n\nNext come health insurance, enrolment, a bank account and, where required, a residence permit appointment. [[reloc-demo-p2]]',
      DE: 'Der Demo-Leitfaden beginnt mit der Anmeldung des Wohnsitzes. [[reloc-demo-p1]]\n\nDanach folgen Krankenversicherung, Einschreibung, Bankkonto und, falls nötig, ein Termin für die Aufenthaltserlaubnis. [[reloc-demo-p2]]',
    },
    note: DEMO_NOTE,
  },
];

/** Ordered from most to least specific; the first match wins. */
const topicRules: [Topic, (q: string) => boolean][] = [
  ['retake', (q) => /retak|resit|repeat|attempts?\b|wiederhol|versuch/.test(q)],
  ['thesis', (q) => /thesis|masterarbeit|abschlussarbeit/.test(q)],
  ['examRegistration', (q) => /exam|prüfung|klausur/.test(q) && /regist|sign up|withdraw|anmeld|abmeld/.test(q)],
  ['anmeldung', (q) => /anmeld|bürgeramt|buergeramt|wohnungsgeber|regist\w* .*(address|city|residence)/.test(q)],
  ['firstDays', (q) => /first (30|thirty|month|days|weeks?)|relocat|checklist|checkliste|residence permit|aufenthalt|health insurance|krankenversicherung|bank account|bankkonto|moving to germany|arriv/.test(q)],
  ['examDuration', (q) => /exam|prüfung|klausur|oral|written/.test(q) && /long|duration|minute|length|dauer|lange/.test(q)],
  ['failing', (q) => /5[.,]0|\bfail|nicht ausreichend|nicht bestanden|durchgefallen|pass mark|passing grade|bestehensgrenze/.test(q)],
  ['admission', (q) => /admission|admitted|eligib|\bappl(y|ication)|entry requirement|documents?\b|english level|english requirement|zulassung|zugangsvoraus|bewerb|unterlagen/.test(q)],
  ['moduleHandbook', (q) => /module handbook|modulhandbuch|module description|modulbeschreibung/.test(q)],
  ['duration', (q) => /duration|how long|regelstudienzeit|\bcredits?\b|ects|workload|how many semesters|leistungspunkt|wie lange|wie viele semester|arbeitsaufwand|dauer/.test(q)],
];

/** Subjects that none of the indexed documents cover. */
const UNCOVERED =
  /cut-?off|\brank\b|numerus clausus|\bnc\b|tuition|\bfees?\b|\bcosts?\b|scholarship|stipend|salary|\brent\b|dorm|ranking|gebühr|kosten|miete|wohnheim/;

/** Universities and cities that are not in the index. */
const OTHER_UNIVERSITY =
  /augsburg|münchen|munich|\btum\b|\blmu\b|berlin|aachen|rwth|heidelberg|stuttgart|hamburg|köln|cologne|bonn|frankfurt|mannheim|tübingen|freiburg|karlsruhe|\bkit\b|darmstadt|göttingen|leipzig|dresden|hannover|potsdam|passau|bochum|duisburg|münster|paderborn|bielefeld|marburg|würzburg|erlangen|saarland|ulm|konstanz|mainz|fh dortmund/;

const ACADEMIC =
  /stud|master|m\.?sc|degree|program|data science|exam|credit|ects|semester|modul|thesis|grade|germany|university|prüfung|klausur|leistungspunkt|note\b/;

const SELF_CONTAINED: Topic[] = ['anmeldung', 'firstDays', 'retake'];

function detectLanguage(req: AskRequest): Lang {
  if (req.language === 'EN' || req.language === 'DE') return req.language;
  const hits = req.question.toLowerCase().match(
    /\b(wie|was|welche[rsn]?|wann|der|die|das|ist|für|muss|kann|und|ich|bei|einer?|lange|gibt|beträgt)\b/g,
  );
  return hits && hits.length >= 2 ? 'DE' : 'EN';
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));

/** Simulated hybrid-retrieval trace. The RRF score is computed from the ranks (k = 60). */
function buildTrace(cited: Citation[], topScore: number, question: string): TraceCandidate[] {
  const seed = [...question].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const others = mockChunks.filter((c) => !cited.some((x) => x.chunk_id === c.chunk_id));
  const fillers = Array.from({ length: Math.max(2, 6 - cited.length) }, (_, i) => others[(seed + i * 5) % others.length])
    .filter((c, i, list) => list.indexOf(c) === i);

  const answered = cited.length > 0;
  return [...cited, ...fillers]
    .map((c, i) => {
      // Each rank is used once per retriever; odd seeds swap positions 3 and 4 for variety.
      const swapped = seed % 2 === 1 && (i === 2 || i === 3) ? 5 - i : i;
      const isCited = i < cited.length;
      // Keep the failing-grade continuation's sample RRF score consistent with ranks 2 and 4 (k = 60).
      const isFailingGradeContinuation = isCited && c.chunk_id === 'tud-po-s19-3-p15';
      const dense = isFailingGradeContinuation ? 2 : i % 5 === 4 ? null : swapped + 1;
      const sparse = isFailingGradeContinuation ? 4 : i % 5 === 3 ? null : i + 1 + (seed % 3);
      const score = isCited
        ? topScore - i * 0.06
        : answered
          ? 0.34 - (i - cited.length) * 0.05
          : topScore - i * 0.03;
      return {
        chunk_id: c.chunk_id,
        doc_title: c.doc_title,
        page_no: c.page_no,
        dense_rank: dense,
        sparse_rank: sparse,
        rrf_score: round((dense ? 1 / (60 + dense) : 0) + (sparse ? 1 / (60 + sparse) : 0), 4),
        rerank_score: round(Math.max(0.01, score), 2),
        excerpt: c.exact_quote,
      };
    })
    .sort((a, b) => b.rerank_score - a.rerank_score);
}

function abstain(question: string, score: number, note: string): RagResponse {
  return {
    answerable: false,
    answer: '',
    citations: [],
    limitations_note: note,
    threshold: RERANK_THRESHOLD,
    max_rerank_score: score,
    latency_ms: 0,
    trace: buildTrace([], score, question),
  };
}

/** latency_ms is filled in by the client with the measured time. */
export function getMockResponse(req: AskRequest): RagResponse {
  const lang = detectLanguage(req);
  const raw = req.question.toLowerCase();
  // The phrase "examination regulations" names a document, not an exam.
  const q = raw.replace(/exam(ination)? regulations?|prüfungsordnung(en)?/g, ' ');

  const outside: Localized = {
    EN: 'The index covers TU Dortmund (M.Sc. Data Science), the University of Kassel (M.Sc. AI & Data Science) and a demo relocation guide.',
    DE: 'Der Index umfasst die TU Dortmund (M.Sc. Data Science), die Universität Kassel (M.Sc. AI & Data Science) und einen Demo-Umzugsleitfaden.',
  };

  if (OTHER_UNIVERSITY.test(raw)) return abstain(req.question, 0.18, outside[lang]);
  if (UNCOVERED.test(q)) {
    return abstain(req.question, 0.27, {
      EN: 'None of the indexed documents covers this topic. Try asking about credits, exams, retakes, the thesis or Anmeldung.',
      DE: 'Keines der indexierten Dokumente behandelt dieses Thema. Frag zum Beispiel nach Leistungspunkten, Prüfungen, Wiederholungen, Masterarbeit oder Anmeldung.',
    }[lang]);
  }

  const namesTu = /dortmund/.test(raw);
  const namesKassel = /kassel/.test(raw);
  const topic = topicRules.find(([, matches]) => matches(q))?.[0];
  const inScope = namesTu || namesKassel || ACADEMIC.test(raw) || (topic && SELF_CONTAINED.includes(topic));
  if (!topic || !inScope) return abstain(req.question, 0.09, outside[lang]);

  const relevant = entries.filter((e) => {
    if (e.topic !== topic) return false;
    if (e.doc_id === RELOCATION || namesTu === namesKassel) return true;
    return e.doc_id === KASSEL_PO ? namesKassel : namesTu;
  });
  const matched = relevant.filter((e) => {
    const doc = mockDocs.find((d) => d.doc_id === e.doc_id)!;
    return (!req.university || doc.university === req.university) && (!req.doc_type || doc.doc_type === req.doc_type);
  });

  if (matched.length === 0) {
    return abstain(req.question, relevant.length ? 0.31 : 0.24, relevant.length
      ? {
          EN: 'Your current filters exclude the documents that cover this question.',
          DE: 'Deine aktuellen Filter schließen die passenden Dokumente aus.',
        }[lang]
      : outside[lang]);
  }

  const ids = [...new Set(matched.flatMap((e) => e.chunks))];
  const citations = ids.map((id) => chunkById(id)!);
  const topScore = Math.max(...matched.map((e) => e.score));
  const notes = [...new Set(matched.flatMap((e) => (e.note ? [e.note[lang]] : [])))];

  return {
    answerable: true,
    answer: matched.map((e) => e.answer[lang]).join('\n\n'),
    citations,
    limitations_note: notes.length ? notes.join(' ') : null,
    threshold: RERANK_THRESHOLD,
    max_rerank_score: topScore,
    latency_ms: 0,
    trace: buildTrace(citations, topScore, req.question),
  };
}
