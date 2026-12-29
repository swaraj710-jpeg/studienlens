import type { Citation } from '../types/rag';
import { KASSEL_PO, RELOCATION, TU_MHB, TU_PO, mockDocs } from './mockDocs';

/**
 * Excerpts for the two Prüfungsordnungen are taken from the published PDFs
 * (line breaks normalised). "[…]" marks omitted text. page_no is the PDF page;
 * the printed gazette page is given in section_title.
 *
 * Excerpts for the "Demo Entry" documents are placeholder text written for this
 * app. They always carry verified: false.
 */
function chunk(
  chunk_id: string,
  doc_id: string,
  page_no: number,
  section_title: string,
  exact_quote: string,
  surrounding_text: string,
): Citation {
  const doc = mockDocs.find((d) => d.doc_id === doc_id)!;
  return {
    chunk_id,
    doc_id,
    doc_title: doc.title,
    section_title,
    page_no,
    total_pages: doc.page_count,
    language: doc.language,
    exact_quote,
    surrounding_text,
    // Same rule a backend should apply: the quote must occur in the page text.
    verified: !doc.is_demo_placeholder && surrounding_text.includes(exact_quote),
    source_url: doc.source_url,
  };
}

const TU_S12 = `(1) Die Modulprüfungen und die einzelnen Teilleistungen können, wenn sie nicht bestanden sind oder als nicht bestanden gelten, zweimal wiederholt werden. Bei Nichtbestehen einer Teilleistung ist nur diese zu wiederholen. […] Eine Wiederholung bestandener Prüfungen ist nicht zulässig.

(2) Die Wiederholung von einer Modulprüfung oder Teilleistung muss innerhalb von drei Semestern nach dem erfolglosen Erstversuch erfolgen, ansonsten verliert die oder der Studierende den Prüfungsanspruch, es sei denn, sie oder er weist nach, dass sie bzw. er das Versäumnis der Frist nicht zu vertreten hat. […]

(3) Abweichend von Absatz 1 kann die Masterarbeit nur als Ganzes und dann nur einmal mit neuer Themenstellung wiederholt werden. […]`;

const KS_S6 = `(2) Neben der fachlichen Gleichwertigkeit der Studienabschlüsse gem. Abs. 1 a) sind sehr gute Kenntnisse in Mathematik, vertiefte Kenntnisse in maschinellem Lernen, Data Science und in Grundlagen der Programmierung sowie Grundkenntnisse im Profilfach erforderlich.

(3) Das Vorliegen der Zulassungsvoraussetzungen wird vom Prüfungsausschuss festgestellt. Die Feststellung erfolgt auf der Grundlage der schriftlichen Bewerbungsunterlagen.

[…]

(5) Zur Zulassung sind Sprachkenntnisse in englischer Sprache auf Niveau B2 des Gemeinsamen Europäischen Referenzrahmens nachzuweisen. […]`;

const DEMO = '[Demo excerpt — placeholder text, not from an official document]';

export const mockChunks: Citation[] = [
  chunk(
    'tud-po-s3-p4', TU_PO, 4, '§ 3 Zugangsvoraussetzungen (Seite 38)',
    'Die Bewerberin oder der Bewerber muss gute Kenntnisse in der englischen Sprache, die mindestens dem Niveau B2 des europäischen Referenzrahmens entsprechen müssen, nachweisen.',
    `(2) Zusätzlich zu den genannten Voraussetzungen gemäß Absatz 1 müssen Studienbewerberinnen und Studienbewerber folgende Kriterien erfüllen:

a) Als Gesamtnote wurde im vorausgesetzten Abschluss gemäß Absatz 1 mindestens die Note „gut“ (2,5) oder, im Falle eines ausländischen Abschlusses, eine der Gesamtnote 2,5 mindestens gleichwertige Note erzielt.

b) Die Bewerberin oder der Bewerber muss gute Kenntnisse in der englischen Sprache, die mindestens dem Niveau B2 des europäischen Referenzrahmens entsprechen müssen, nachweisen. […]

c) Die Bewerberin oder der Bewerber hat zudem eine Darstellung des bisherigen fachlichen Werdegangs im Umfang von höchstens zwei Seiten vorzulegen.`,
  ),
  chunk(
    'tud-po-s5-p5', TU_PO, 5, '§ 5 Leistungspunktesystem (Seite 39)',
    'Ein Leistungspunkt im Sinne dieser Prüfungsordnung entspricht einem ECTS-Punkt und wird für eine Leistung vergeben, die einen Arbeitsaufwand (workload) von etwa 30 Stunden erfordert. Pro Semester sind in der Regel 30 Leistungspunkte zu erwerben.',
    `(1) Das Studium ist auf der Basis eines Leistungspunktesystems aufgebaut, das mit dem European Credit Transfer System (ECTS) kompatibel ist.

(2) Jedem Modul wird gemäß seinem Studienaufwand eine Anzahl von Leistungspunkten zugeordnet. Ein Leistungspunkt im Sinne dieser Prüfungsordnung entspricht einem ECTS-Punkt und wird für eine Leistung vergeben, die einen Arbeitsaufwand (workload) von etwa 30 Stunden erfordert. Pro Semester sind in der Regel 30 Leistungspunkte zu erwerben.

(3) Leistungspunkte werden auf der Grundlage erfolgreich und vollständig absolvierter Module am Ende eines Moduls vergeben.`,
  ),
  chunk(
    'tud-po-s6-p5', TU_PO, 5, '§ 6 Regelstudienzeit, Studienumfang und Studienstruktur (Seite 39)',
    'Die Regelstudienzeit für das Masterstudium beträgt vier Semester (zwei Jahre) und schließt die Anfertigung der Masterarbeit ein.',
    `(1) Die Regelstudienzeit für das Masterstudium beträgt vier Semester (zwei Jahre) und schließt die Anfertigung der Masterarbeit ein.

(2) Das Studium kann sowohl im Winter- als auch im Sommersemester aufgenommen werden.

(3) Das Masterstudium umfasst insgesamt 120 Leistungspunkte, die ca. 3.600 studentischen Arbeitsstunden entsprechen und sich in Pflichtbereich und Wahlbereich aufteilen.`,
  ),
  chunk(
    'tud-po-s8-p8', TU_PO, 8, '§ 8 Prüfungen (Seite 42)',
    'Für Modulprüfungen ist bei schriftlichen Prüfungen / Klausuren eine Bearbeitungszeit von minimal 60 und maximal 240 Minuten Dauer, für mündliche Prüfungen eine Dauer von minimal 20 und maximal 45 Minuten pro Studierender oder Studierendem vorzusehen.',
    `(10) Für Modulprüfungen ist bei schriftlichen Prüfungen / Klausuren eine Bearbeitungszeit von minimal 60 und maximal 240 Minuten Dauer, für mündliche Prüfungen eine Dauer von minimal 20 und maximal 45 Minuten pro Studierender oder Studierendem vorzusehen. Für Teilleistungen sind maximal 240 Minuten Dauer für Klausuren und für mündliche Prüfungen eine Dauer von 15 bis 30 Minuten vorzusehen. Vorträge sind hochschulöffentlich, sie sollten zwischen 30 und 60 Minuten dauern.`,
  ),
  chunk(
    'tud-po-s11-p10', TU_PO, 10, '§ 11 Fristen und Termine (Seite 44)',
    'Zu jeder Prüfung ist eine Anmeldung bis spätestens zwei Wochen vor dem Beginn der jeweiligen Prüfung erforderlich.',
    `(1) Zu jeder Prüfung ist eine Anmeldung bis spätestens zwei Wochen vor dem Beginn der jeweiligen Prüfung erforderlich. Der / Die Prüfende kann eine andere Anmeldefrist festlegen. Dieser Termin ist dem Prüfungsamt mitzuteilen. Der Anmeldezeitraum muss mindestens zwei Wochen betragen. Eine Abmeldung ohne Angabe von Gründen ist bei mündlichen Prüfungen bis zu einer Woche vor dem Beginn der jeweiligen Prüfung, bei schriftlichen Prüfungen bis zu einem Tag vor dem Beginn der jeweiligen Prüfung möglich.`,
  ),
  chunk(
    'tud-po-s12-1-p10', TU_PO, 10, '§ 12 Wiederholung von Prüfungen, Bestehen der Masterprüfung, endgültiges Nichtbestehen (Seite 44)',
    'Die Modulprüfungen und die einzelnen Teilleistungen können, wenn sie nicht bestanden sind oder als nicht bestanden gelten, zweimal wiederholt werden.',
    TU_S12,
  ),
  chunk(
    'tud-po-s12-2-p10', TU_PO, 10, '§ 12 Wiederholung von Prüfungen, Bestehen der Masterprüfung, endgültiges Nichtbestehen (Seite 44)',
    'Die Wiederholung von einer Modulprüfung oder Teilleistung muss innerhalb von drei Semestern nach dem erfolglosen Erstversuch erfolgen',
    TU_S12,
  ),
  chunk(
    'tud-po-s12-3-p10', TU_PO, 10, '§ 12 Wiederholung von Prüfungen, Bestehen der Masterprüfung, endgültiges Nichtbestehen (Seite 44)',
    'Abweichend von Absatz 1 kann die Masterarbeit nur als Ganzes und dann nur einmal mit neuer Themenstellung wiederholt werden.',
    TU_S12,
  ),
  chunk(
    'tud-po-s19-1-p14', TU_PO, 14, '§ 19 Bewertung der studienbegleitenden Prüfungsleistungen (Seite 48)',
    '5 = nicht ausreichend = eine Leistung, die wegen erheblicher Mängel den',
    `(1) Die Noten für die einzelnen Prüfungsleistungen werden von den jeweiligen Prüferinnen und Prüfern festgesetzt. Für die Bewertung sind folgende Noten zu verwenden:

1 = sehr gut = eine hervorragende Leistung
2 = gut = eine Leistung, die erheblich über den durchschnittlichen Anforderungen liegt
3 = befriedigend = eine Leistung, die durchschnittlichen Anforderungen entspricht
4 = ausreichend = eine Leistung, die trotz ihrer Mängel noch den Anforderungen genügt
5 = nicht ausreichend = eine Leistung, die wegen erheblicher Mängel den

[continues on page 15]`,
  ),
  chunk(
    'tud-po-s19-3-p15', TU_PO, 15, '§ 19 Bewertung der studienbegleitenden Prüfungsleistungen, Fortsetzung (Seite 49)',
    'Die dem jeweiligen Modul zugeordnete Zahl von Leistungspunkten ist erworben, wenn alle für das Modul geforderten Prüfungsleistungen (Modulprüfung / Teilleistungen) mit mindestens „ausreichend" (4,0) oder „bestanden" bewertet worden sind.',
    `Anforderungen nicht mehr genügt. Zur differenzierten Betrachtung der Prüfungen können die Noten um 0,3 verringert oder erhöht werden; die Noten 0,7; 4,3; 4,7 und 5,3 sind dabei ausgeschlossen.

[…]

(3) Die dem jeweiligen Modul zugeordnete Zahl von Leistungspunkten ist erworben, wenn alle für das Modul geforderten Prüfungsleistungen (Modulprüfung / Teilleistungen) mit mindestens „ausreichend" (4,0) oder „bestanden" bewertet worden sind.`,
  ),
  chunk(
    'tud-po-s20-1-p16', TU_PO, 16, '§ 20 Masterarbeit (Seite 50)',
    'Mit der Masterarbeit (27 Leistungspunkte) sollen die Kandidatinnen und Kandidaten zeigen, dass sie in der Lage sind, innerhalb einer vorgegebenen Frist selbstständig wissenschaftliche Methoden auf ein Problem aus dem Bereich der Data Science anzuwenden und zu adaptieren.',
    `(1) Mit der Masterarbeit (27 Leistungspunkte) sollen die Kandidatinnen und Kandidaten zeigen, dass sie in der Lage sind, innerhalb einer vorgegebenen Frist selbstständig wissenschaftliche Methoden auf ein Problem aus dem Bereich der Data Science anzuwenden und zu adaptieren. Zur Vorbereitung der schriftlichen Ausarbeitung stellen die Kandidatinnen und Kandidaten die zum jeweiligen Thema der Masterarbeit herausgearbeiteten Erkenntnisse und Ergebnisse im Rahmen eines Seminarvortrages (3 Leistungspunkte) mit anschließender Diskussion dar.`,
  ),
  chunk(
    'tud-po-s20-5-p17', TU_PO, 17, '§ 20 Masterarbeit, Fortsetzung (Seite 51)',
    'Die Bearbeitungszeit für die Masterarbeit beträgt sechs Monate.',
    `(5) Die Bearbeitungszeit für die Masterarbeit beträgt sechs Monate. Das Thema und die Aufgabenstellung müssen so beschaffen sein, dass die Masterarbeit innerhalb dieser Frist abgeschlossen werden kann. Auf begründeten Antrag der Kandidatin oder des Kandidaten kann der Prüfungsausschuss im Einvernehmen mit der Betreuerin oder dem Betreuer ausnahmsweise einmalig eine Nachfrist von bis zu sechs Wochen gewähren. […]

(6) Das Thema der Masterarbeit kann nur einmal und nur innerhalb der ersten vierzehn Tage zurückgegeben werden; die Masterarbeit gilt dann als nicht begonnen.`,
  ),
  chunk(
    'uks-po-s3-p2', KASSEL_PO, 2, '§ 3 Regelstudienzeit, Umfang des Studiums (Seite 529)',
    'Die Regelstudienzeit für das Masterstudium beträgt einschließlich des Masterabschlussmoduls vier Semester.',
    `(1) Die Regelstudienzeit für das Masterstudium beträgt einschließlich des Masterabschlussmoduls vier Semester.

(2) Für den erfolgreich abgeschlossenen Masterstudiengang werden insgesamt 120 Credits vergeben. Davon entfallen 30 Credits auf das Masterabschlussmodul.`,
  ),
  chunk(
    'uks-po-s6-1-p2', KASSEL_PO, 2, '§ 6 Zulassungsvoraussetzungen zum Masterstudium (Seite 529)',
    'einen fachlich mindestens gleichwertigen Abschluss der Universität Kassel oder einer anderen Hochschule mit einer Regelstudienzeit von mindestens sechs Semestern und 180 Credits erworben hat',
    `(1) Zum Masterstudium kann nur zugelassen werden, wer

a. die Bachelorprüfung im Studiengang Bachelor Künstliche Intelligenz und Data Science oder Bachelor Informatik der Universität Kassel bestanden hat oder einen fachlich mindestens gleichwertigen Abschluss der Universität Kassel oder einer anderen Hochschule mit einer Regelstudienzeit von mindestens sechs Semestern und 180 Credits erworben hat

b. und mindestens die Note „gut“ nachweist und die Anforderungen gem. Abs. 2 erfüllt.`,
  ),
  chunk(
    'uks-po-s6-3-p3', KASSEL_PO, 3, '§ 6 Zulassungsvoraussetzungen, Fortsetzung (Seite 530)',
    'Die Feststellung erfolgt auf der Grundlage der schriftlichen Bewerbungsunterlagen.',
    KS_S6,
  ),
  chunk(
    'uks-po-s6-5-p3', KASSEL_PO, 3, '§ 6 Zulassungsvoraussetzungen, Fortsetzung (Seite 530)',
    'Zur Zulassung sind Sprachkenntnisse in englischer Sprache auf Niveau B2 des Gemeinsamen Europäischen Referenzrahmens nachzuweisen.',
    KS_S6,
  ),
  chunk(
    'uks-po-s7-2-p3', KASSEL_PO, 3, '§ 7 Prüfungsleistungen, Modulprüfungen, Wiederholungen (Seite 530)',
    '• schriftliche Prüfung / Klausur (60 - 180 Min.),\n• mündliche Prüfung (20 - 40 Min.),',
    `(2) Als Prüfungsleistungen kommen in Betracht:

• schriftliche Prüfung / Klausur (60 - 180 Min.),
• mündliche Prüfung (20 - 40 Min.),
• elektronische Prüfung / Klausur (60 - 180 Min.),
• Vortrag / Präsentation / Demonstration (30 - 45 Min.),
• Hausarbeit (10 - 50 Seiten),
[…]`,
  ),
  chunk(
    'uks-po-s7-3-p4', KASSEL_PO, 4, '§ 7 Prüfungsleistungen, Modulprüfungen, Wiederholungen, Fortsetzung (Seite 531)',
    'Nicht bestandene Modulprüfungen können zweimal wiederholt werden.',
    `(3) Nicht bestandene Modulprüfungen können zweimal wiederholt werden. Eine Wiederholung bestandener Module ist nicht zulässig.

(4) Besteht ein Modul aus zwei Modulprüfungen, so gelten folgende Regelungen:

1. Die Modulprüfung ist bestanden, wenn beide Prüfungsleistungen mit mindestens „ausreichend“ (4,0) bewertet werden.

2. Mit „nicht ausreichend“ (5,0) bewertete Modulprüfungsleistungen können zweimal wiederholt werden.`,
  ),
  chunk(
    'uks-po-s10-p10', KASSEL_PO, 10, '§ 10 Masterabschlussmodul (Seite 537)',
    'Die Bearbeitungszeit der Masterarbeit beträgt 24 Wochen und beginnt mit dem Tag der Bekanntgabe des Themas.',
    `(1) Die Masterarbeit und Masterkolloquium bilden das Masterabschlussmodul. Für das Masterabschlussmodul werden 30 Credits vergeben.

(2) Das Thema der Masterarbeit wird auf Antrag ausgegeben, sobald die oder der Studierende erfolgreich Module im Umfang von mindestens 60 CP absolviert hat.

[…]

(4) Die Bearbeitungszeit der Masterarbeit beträgt 24 Wochen und beginnt mit dem Tag der Bekanntgabe des Themas. Das Thema der Masterarbeit darf nur einmal und nur innerhalb der ersten drei Wochen zurückgegeben werden.`,
  ),
  chunk(
    'tud-mhb-demo-p1', TU_MHB, 1, 'How to read a module description',
    'A module description typically lists the credit points, prerequisites and form of assessment for that module.',
    `${DEMO}

A module description typically lists the credit points, prerequisites and form of assessment for that module.

Connect the real module handbook to search individual module entries.`,
  ),
  chunk(
    'reloc-demo-p1', RELOCATION, 1, 'Step 1: Anmeldung (address registration)',
    'Book a Bürgeramt appointment early and register your address, generally within two weeks of moving in.',
    `${DEMO}

Book a Bürgeramt appointment early and register your address, generally within two weeks of moving in.

Typical items to bring: passport or ID, the completed registration form, and the landlord's confirmation of residence (Wohnungsgeberbestätigung).

Requirements vary by city. Check your local Bürgeramt website.`,
  ),
  chunk(
    'reloc-demo-p2', RELOCATION, 2, 'Step 2: The rest of your first 30 days',
    'Typical tasks after Anmeldung: confirm health insurance, complete enrolment, open a bank account and, where required, arrange a residence permit appointment.',
    `${DEMO}

Typical tasks after Anmeldung: confirm health insurance, complete enrolment, open a bank account and, where required, arrange a residence permit appointment.

Which steps apply depends on your nationality, visa and university.`,
  ),
];

export const chunkById = (id: string) => mockChunks.find((c) => c.chunk_id === id);
