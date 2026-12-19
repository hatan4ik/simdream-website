import { formatWholeIls } from '@/lib/utils';
import { GROUND_SCHOOL_INSTRUCTOR, GROUND_SCHOOL_ORAL_PREP } from '../../constants';
import type { GroundSchoolOralPrepCopy } from '../types';

const { acsCode, sessionCount, hoursPerSession, totalHours, hourlyRateIls, tuitionIls } = GROUND_SCHOOL_ORAL_PREP;
const hourlyRate = formatWholeIls(hourlyRateIls);
const tuition = formatWholeIls(tuitionIls);

export const GROUND_SCHOOL_ORAL_PREP_DE: GroundSchoolOralPrepCopy = {
  badge: `EINZELCOACHING 1:1 · ${acsCode}`,
  title: 'Vorbereitung auf die mündliche FAA-PPL-Prüfung (1:1)',
  subtitle: `Gezieltes ${totalHours}-stündiges Einzelcoaching direkt nach den offiziellen FAA-Zertifizierungsstandards für Privatpiloten (${acsCode}). Trainieren Sie realistische Prüferszenarien bereits in Israel vor Ihrer praktischen Prüfung in den USA.`,
  priceCardLabel: 'Komplettpaket mündliche Prüfungsvorbereitung (1:1)',
  hourlyRateNote: `${hourlyRate}/Stunde · Komplettpaket über ${totalHours} Stunden (inkl. MwSt.)`,
  sessionsMeta: `${totalHours} Stunden gesamt · ${sessionCount} Einzelsitzungen à ${hoursPerSession} Stunden`,
  deliveryMeta: 'Live online oder vor Ort bei SimDream Tel Aviv',
  primaryCta: 'Anmelden & online zahlen',
  inquiryCta: 'Fragen zur Vorbereitung',
  sessionsTitle: `${sessionCount}-Sitzungen-Fahrplan nach FAA-Standard (${acsCode})`,
  sessions: [
    {
      sessionTag: `Sitzung 1 · ${hoursPerSession} Stunden`,
      title: 'Flugvorbereitung, Luftrecht, Lufttüchtigkeit & Prüfungsordner',
      description:
        'Prüfen Sie Pilotenanforderungen (14 CFR Part 61), Inübunghaltung, Medical, vorgeschriebene Bordpapiere (ARROW-Checkliste), Inspektionen, Lufttüchtigkeitsanweisungen (ADs) und das Verfahren bei ausgefallener Ausrüstung (14 CFR 91.213) und strukturieren Sie Ihren Prüfungsordner.',
    },
    {
      sessionTag: `Sitzung 2 · ${hoursPerSession} Stunden`,
      title: 'Wetter, Luftraum, Überlandflug & Flugzeugsysteme',
      description:
        'Werten Sie aktuelle METAR-, TAF- und Vorhersagekarten aus, klären Sie VFR/SVFR- sowie Sonderlufträume auf der Sectional Chart und verteidigen Sie Navlog, Gewicht und Schwerpunkt, Leistungstabellen sowie Notverfahren aus dem Flughandbuch Ihres Flugzeugs (POH).',
    },
    {
      sessionTag: `Sitzung 3 · ${hoursPerSession} Stunden`,
      title: 'Vollständige mündliche Probeprüfung & schriftliches Debriefing',
      description: `Absolvieren Sie eine realistische ${hoursPerSession}-stündige Probeprüfung im Stil eines FAA-Prüfers (Designated Pilot Examiner, DPE) nach Bereich Area I des Standards (${acsCode}) inklusive Szenario-Rückfragen, abgeschlossen mit einem schriftlichen Lückenbericht und klarem Nacharbeitsplan.`,
    },
  ],
  whyUsTitle: 'Warum Ihre mündliche FAA-Vorbereitung bei uns',
  benefits: [
    {
      title: 'Echte Prüferszenarien statt Karteikarten-Auswendiglernen',
      description:
        'Ein FAA-Prüfer (Designated Pilot Examiner, DPE) testet Urteilsvermögen, Risikomanagement und Ihr „Warum?“, nicht aufgesagte Definitionen. Jede Sitzung trainiert belastbare Entscheidungen im realen Flugkontext.',
    },
    {
      title: `20 Jahre FAA-Ausbildung (${GROUND_SCHOOL_INSTRUCTOR.credentials})`,
      description: `Arbeiten Sie 1:1 mit ${GROUND_SCHOOL_INSTRUCTOR.name} (${GROUND_SCHOOL_INSTRUCTOR.credentials}) – gezielt abgestimmt auf das Flughandbuch Ihres Schulflugzeugs (POH), Ihre geplante Überlandstrecke und Ihre individuellen Wissenslücken.`,
    },
    {
      title: 'Sicheres Luftfahrt-Englisch vor Ihrem Flug in die USA',
      description:
        'Üben Sie das präzise Briefen von Vorschriften, Wetterprodukten, Luftraumminima und Systemen in authentischer FAA-Fachterminologie schon vor der Abreise, damit Sprache am Prüfungstisch nicht ausbremst.',
    },
    {
      title: 'Schützen Sie Ihr Prüfungsbudget im Ausland',
      description:
        'Eine nicht bestandene mündliche Prüfung in den USA führt häufig zu $700–$1,200 Wiederholungsgebühren beim FAA-Prüfer (DPE) sowie zusätzlichen Hotelübernachtungen, Umbuchungen und Chartertagen. Gründliche Vorbereitung zu Hause schützt Zeitplan und Budget.',
    },
    {
      title: 'Klarer schriftlicher Maßnahmenplan nach Prüfungsstandard',
      description: `Nach Sitzung ${sessionCount} erhalten Sie eine strukturierte Auswertung nach den Aufgabenpunkten des offiziellen FAA-Standards (${acsCode}), die sicher beherrschte Themen und konkrete Nachbesserungen klar trennt.`,
    },
  ],
  checkoutOptionLabel: `PPL-Oral (${totalHours} Std.)`,
  checkoutTitle: 'Mündliche PPL-Vorbereitung buchen & online bezahlen',
  checkoutSubtitle: `Tragen Sie Ihre Daten ein und bestätigen Sie die Kursbedingungen für die sichere Online-Zahlung des Einzelpakets zur mündlichen FAA-Private-Pilot-Prüfung (${totalHours} Stunden, ${sessionCount} × ${hoursPerSession} Std.).`,
  tuitionLabel: `Komplettpaket mündliche Vorbereitung (${totalHours} Std.)`,
  tuitionDetail: `Gesamtpreis ${tuition} in Israelischen Schekel inkl. MwSt. (${totalHours} Stunden · ${sessionCount} Einzelsitzungen à ${hoursPerSession} Stunden zu ${hourlyRate}/Stunde nach ${acsCode}). Die individuellen Termine werden nach Anmeldung direkt mit dem Fluglehrer vereinbart.`,
  disclosureNote:
    'SimDream bietet unabhängiges Einzelcoaching und eine mündliche Probeprüfung unter Leitung eines zertifizierten Fluglehrers. Die offizielle praktische FAA-Prüfung und die abschließende Bewertung liegen ausschließlich bei einem unabhängigen FAA-Prüfer (Designated Pilot Examiner, DPE).',
};
