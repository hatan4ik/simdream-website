import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS as RATES,
} from '../policy-constants';
import type { LegalBody } from '../types';

const { requirements, contact, address } = FACILITY_INFO;

/**
 * German translation of rules clauses 1 to 12 and the privacy appendix. The Hebrew original
 * (`rules-core.he.ts`) prevails; this is a faithful translation with identical numbering.
 * NEEDS LEGAL REVIEW: the translation has not been checked by counsel.
 */
const RULES_CORE_DE: LegalBody = {
  sections: [
    {
      id: 'definitions',
      clauses: [
        {
          number: '1.1',
          term: 'Das Zentrum –',
          text: `${FACILITY_INFO.legalNameEn}, Handelsregisternummer ${FACILITY_INFO.companyRegistrationNumber}, ${address.streetEn}, Tel Aviv-Yafo.`,
        },
        {
          number: '1.2',
          term: 'Simulator –',
          text: 'Ein simuliertes Cockpit oder Rennfahrzeug (VR / Panoramabildschirm) mit Software zur Nachbildung realer Systeme. Der Simulator ist eine Erlebnisanlage und nicht für die offizielle Berufsausbildung oder behördliche Übungen bestimmt.',
        },
        {
          number: '1.3',
          term: 'Leistung / Session –',
          text: 'Eine Erlebnis- oder Einweisungsaktivität im Simulator in Begleitung eines Instruktors.',
        },
        {
          number: '1.4',
          term: 'Leistungsdauer –',
          text: 'Die Nutzungszeit des Simulators einschließlich eines einleitenden Briefings.',
        },
        {
          number: '1.5',
          term: 'Geschenkgutschein –',
          text: 'Eine Karte oder PDF-Datei mit Kennnummer, Ablaufdatum, Simulatortyp und Sessiondauer.',
        },
        {
          number: '1.6',
          term: 'Externer Gutschein –',
          text: 'Ein von einem Dritten ausgestellter Gutschein; er unterliegt dieser Hausordnung.',
        },
        {
          number: '1.7',
          term: 'Preise –',
          text: 'Die auf der Website veröffentlichten Preise; das Zentrum kann diese jederzeit ändern.',
        },
        {
          number: '1.8',
          term: 'Zustimmung –',
          text: 'Die Zahlung oder Einlösung eines Gutscheins gilt als vollständige Zustimmung zu diesen Regeln.',
        },
        {
          number: '1.9',
          term: 'Höhere Gewalt –',
          text: 'Ereignisse außerhalb der Kontrolle der Parteien (Krieg, Epidemie, Naturkatastrophe, Generalstreik und Ähnliches).',
        },
        { number: '1.10', term: 'Die Website –', text: 'simdream.co.il und simdream.aero.' },
        {
          number: '1.11',
          term: 'Kunde / Besteller –',
          text: 'Jede voll geschäftsfähige Person (über 18 Jahre), die eine Buchung aufgibt, bezahlt oder einen Gutschein einlöst, um Leistungen des Zentrums zu erhalten, und damit diese Regeln anerkennt.',
        },
        {
          number: '1.12',
          term: 'Besucher –',
          text: 'Jede Person auf dem Gelände des Zentrums, einschließlich Begleitpersonen, Familienmitgliedern oder Gästen, die den Simulator nicht bedienen, sich jedoch in den Räumlichkeiten aufhalten.',
        },
      ],
    },
    {
      id: 'principles',
      clauses: [
        {
          number: '2.1',
          text: 'Die Leistungen umfassen: (a) Erlebnis-/Einweisungs-Sessions; (b) die vorübergehende Nutzung der Räume, Geräte und Systeme des Zentrums; (c) weitere Zusatzleistungen nach schriftlicher Vereinbarung.',
        },
        {
          number: '2.2',
          text: 'Der Kunde ist verpflichtet, gemäß den geltenden Preisen zu zahlen und die Bestimmungen dieser Regeln einzuhalten.',
        },
        {
          number: '2.3',
          text: 'Das Zentrum kann eine Aktivität (aufgrund von Wartung, technischer Störung oder höherer Gewalt) verschieben und einen Ersatztermin anbieten.',
        },
      ],
    },
    {
      id: 'booking',
      clauses: [
        {
          number: '3.1',
          text: `Die Bestellung erfolgt über die Website; für eine Bestellung per Kreditkarte ist ein Mindestalter von ${requirements.minBookingCustomerAgeYears} Jahren erforderlich.`,
        },
        {
          number: '3.2',
          text: 'Bei der Buchung einer Session mit einem Geschenkgutschein oder einem leistungsberechtigten Voucher muss der Kunde im dafür vorgesehenen Feld die vollständige und genaue Gutscheinnummer eingeben. Die Angaben werden automatisch geprüft; wurde keine Nummer eingegeben, ist sie fehlerhaft, passt nicht zur gewählten Leistung oder ist der Gutschein abgelaufen, wird die Buchung automatisch storniert und der Kunde per E-Mail benachrichtigt.',
        },
        {
          number: '3.3',
          text: 'Eine Bestellbestätigung wird automatisch per E-Mail versandt; die Ablehnung der Transaktion durch die Kreditkartengesellschaft führt zur sofortigen Stornierung der Bestellung.',
        },
        {
          number: '3.4',
          term: 'Leistungsbeginn:',
          text: 'Wird ab dem Zeitpunkt gerechnet, zu dem der Kunde im Simulator-Cockpit Platz nimmt und der Instruktor das Briefing beginnt.',
        },
        {
          number: '3.5',
          term: 'Ankunft und Verspätung:',
          text: `Der Kunde muss ${requirements.arriveEarlyMinutes} Minuten vor Beginn der Session im Zentrum eintreffen. Eine Verspätung von mehr als ${requirements.lateThresholdMinutes} Minuten führt zu einer verkürzten Session (ohne Erstattung der verlorenen Zeit) oder zur Terminverschiebung gegen Zahlung einer Umbuchungsgebühr (siehe Ziffer 4).`,
        },
        {
          number: '3.6',
          term: 'Altersvorgaben:',
          text: `Der Zutritt zum Simulator ist ab ${requirements.minimumAgeYears} Jahren gestattet. Kinder im Alter von ${requirements.adultSupervisionAgeRange.replace('–', '-')} Jahren müssen von einem Erwachsenen begleitet werden.`,
        },
        {
          number: '3.7',
          text: 'Allein durch die Aufgabe der Bestellung, die Zahlung oder die Einlösung eines Gutscheins erklärt der Kunde, diese Regeln gelesen, verstanden und vollständig akzeptiert zu haben.',
        },
      ],
    },
    {
      id: 'changes',
      clauses: [
        {
          number: '4.1',
          term: 'Kostenlose Umbuchung:',
          text: 'Der Sessiontermin kann kostenlos geändert werden, sofern der Antrag mindestens 24 Stunden vor dem ursprünglichen Termin eingeht.',
        },
        {
          number: '4.2',
          term: 'Umbuchung weniger als 24 Stunden vorher:',
          text: `Ein Antrag auf Terminänderung, der weniger als 24 Stunden vor der Session eingeht, erfordert eine Umbuchungsgebühr von ${RESCHEDULE_FEE_ILS} NIS vorbehaltlich freier Kalenderkapazität.`,
        },
        {
          number: '4.3',
          term: 'Stornierung und volle Erstattung:',
          text: `Eine Bestellung kann gegen volle Erstattung (100%) storniert werden, sofern seit dem Bestelldatum höchstens ${REFUND_WINDOW_DAYS} Tage vergangen sind und die Stornierung mindestens ${REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION} Werktage vor der gebuchten Session erfolgt.`,
        },
        {
          number: '4.4',
          term: 'Verspätete Stornierung / Nichterscheinen:',
          text: 'Bei Stornierung am Tag der Session selbst oder bei Nichterscheinen (No Show) erfolgt keinerlei Erstattung.',
        },
        {
          number: '4.5',
          term: 'Verkürzung einer Session auf Wunsch des Kunden:',
          text: 'Beendet der Kunde die Session vorzeitig, wird eine etwaige Erstattung anteilig auf Basis des Grundpreises für die tatsächlich erbrachte Zeit berechnet.',
        },
        {
          number: '4.6',
          text: 'Der beim Kauf eines Abonnements gewährte Rabatt gilt nur bei vollständiger Nutzung aller enthaltenen Sessions. Bei Erstattung eines nicht vollständig genutzten Abonnements wird der Erstattungsbetrag zum regulären Einzelpreis der bereits genutzten Sessions wie folgt berechnet:',
          items: [`30 Minuten – ${RATES[30]} NIS`, `60 Minuten – ${RATES[60]} NIS`, `90 Minuten – ${RATES[90]} NIS`],
        },
      ],
    },
    {
      id: 'liability',
      clauses: [
        {
          number: '5.1',
          text: 'Bei einer Verzögerung oder Absage aus Gründen, die das Zentrum zu vertreten hat (z. B. technische Störung), hat der Kunde Anspruch auf volle Erstattung oder Vereinbarung eines Ersatztermins.',
        },
        {
          number: '5.2',
          text: 'Eine Entschädigung für eine vom Zentrum zu vertretende Verzögerung oder Absage richtet sich nach der Sessiondauer und den Umständen des Einzelfalls.',
        },
        {
          number: '5.3',
          text: `Eine Verspätung des Kunden von mehr als ${requirements.lateThresholdMinutes} Minuten führt zu einer verkürzten Session oder zur Möglichkeit einer gebührenpflichtigen Verschiebung (wie in Ziffer 4 beschrieben).`,
        },
        {
          number: '5.4',
          text: 'Der Kunde und/oder Besucher tragen die volle finanzielle Verantwortung für Schäden an der Ausstattung des Zentrums durch Fahrlässigkeit, unbefugte Nutzung oder Nichtbefolgung von Anweisungen.',
        },
        {
          number: '5.5',
          text: 'Das Zentrum verfügt über eine Betriebshaftpflichtversicherung, der Kunde erklärt jedoch, gesundheitlich für die Teilnahme geeignet zu sein.',
        },
      ],
    },
    {
      id: 'safety',
      clauses: [
        {
          number: '6.1',
          term: 'Absolutes Verbot:',
          text: 'Das Betreten des Simulators oder des Geländes unter dem Einfluss von Alkohol, Drogen oder sedierenden Medikamenten ist untersagt. Das Zentrum kann in solchen Fällen die Leistung ohne Erstattung verweigern.',
        },
        {
          number: '6.2',
          term: 'Medizinische Einschränkungen:',
          text: 'Die Aktivität wird nicht empfohlen für Frauen in fortgeschrittener Schwangerschaft sowie für Personen mit schwerem Bluthochdruck, Herzproblemen oder Gleichgewichtsstörungen.',
        },
        {
          number: '6.3',
          term: 'Disziplin:',
          text: 'Den Anweisungen des Instruktors ist jederzeit Folge zu leisten. Der Zutritt von Kunden zu Technikbereichen und Büros ist streng verboten.',
        },
        {
          number: '6.4',
          term: 'Foto- und Videoaufnahmen:',
          text: 'Das Zentrum darf die Aktivität zu Kontroll- oder Marketingzwecken filmen. Kunden, die dies nicht wünschen, können dies schriftlich ablehnen (Opt-out).',
        },
      ],
    },
    {
      id: 'disclaimer',
      clauses: [
        {
          number: '7.1',
          text: 'Das Zentrum haftet nicht für die Verschlimmerung eines Gesundheitszustands oder Körperverletzungen, wenn der Kunde ein medizinisches Problem nicht vorab gemeldet hat.',
        },
        {
          number: '7.2',
          text: 'Das Zentrum haftet nicht für Körperverletzungen, Sachschäden oder finanzielle Verluste, die durch Handlungen oder Unterlassungen des Kunden oder eines anderen Besuchers entstehen.',
        },
        {
          number: '7.3',
          text: 'Das Zentrum Sim Dream Israel nutzt E-Mail zur Kommunikation und Information seiner Kunden. Das Zentrum Sim Dream Israel haftet nicht für Schäden, Unannehmlichkeiten oder sonstige Folgen, die daraus entstehen, dass im Namen des Zentrums gesendete Nachrichten nicht rechtzeitig gelesen oder aufgrund von Spam-Filtern, Unternehmenssicherheitssystemen, Firewalls oder anderen technischen Störungen außerhalb seiner Kontrolle nicht zugestellt wurden.',
        },
        {
          number: '7.4',
          text: 'Das Zentrum haftet nicht für Verlust oder Diebstahl persönlicher Gegenstände.',
        },
        {
          number: '7.5',
          text: 'Es besteht keine Haftung für Beeinträchtigungen durch externe (kommunale) Bauarbeiten oder Gebäudestörungen außerhalb des Einflussbereichs des Zentrums.',
        },
        {
          number: '7.6',
          text: 'In Fällen höherer Gewalt (siehe Ziffer 11) haftet das Zentrum nicht für Verzögerungen oder Absagen.',
        },
        {
          number: '7.7',
          term: 'Haftungsbegrenzung:',
          text: 'Die Haftung des Zentrums ist in jedem Fall auf den vom Kunden für die jeweilige Leistung gezahlten Betrag begrenzt.',
        },
        {
          number: '7.8',
          text: 'Das Zentrum Sim Dream Israel behält sich das Recht auf kommerzielle, werbliche und imagefördernde Nutzung – einschließlich in Publikationen und auf Websites des Zentrums – von Fotos und Videos vor, auf denen Kunden des Zentrums Sim Dream Israel zu sehen sind, sofern diese Aufnahmen rechtmäßig und mit Zustimmung der Kunden während ihres Besuchs entstanden sind. Allein das Vorliegen solcher Aufnahmen gilt als Bestätigung der mündlichen Einwilligung des Kunden.',
        },
      ],
    },
    {
      id: 'promotions',
      clauses: [
        {
          number: '8.1',
          text: 'Das Zentrum kann zeitlich begrenzte Aktionen veröffentlichen und nach eigenem Ermessen beenden. Aktionen sind nicht kombinierbar.',
        },
      ],
    },
    {
      id: 'website',
      clauses: [
        {
          number: '9.1',
          text: 'Alle Inhalte der Website sind ausschließliches Eigentum des Zentrums. Kopieren, Vervielfältigen oder kommerzielle Nutzung ohne Genehmigung sind untersagt.',
        },
        {
          number: '9.2',
          text: 'Die Website wird „wie besehen“ (As-Is) bereitgestellt. Das Zentrum garantiert keine ununterbrochene, fehlerfreie Verfügbarkeit.',
        },
        {
          number: '9.3',
          term: 'Cookies:',
          text: 'Die Website verwendet „Cookies“ für betriebliche und statistische Zwecke.',
        },
      ],
    },
    {
      id: 'accessibility',
      clauses: [
        {
          number: '10.1',
          text: `Das Zentrum handelt gemäß Barrierefreiheitsstandard 5568 (Stufe AA). Die Website unterstützt Tastaturnavigation, Kontrastanpassung und weitere Hilfen. Für Anfragen zur Barrierefreiheit: ${contact.email}.`,
        },
      ],
    },
    {
      id: 'force-majeure',
      clauses: [
        {
          number: '11.1',
          text: 'Ereignisse wie Krieg, Epidemie, landesweiter Streik oder Naturkatastrophe gelten als höhere Gewalt. Die Nichterfüllung einer Pflicht infolge solcher Umstände gilt nicht als Vertragsbruch.',
        },
      ],
    },
    {
      id: 'disputes',
      clauses: [
        {
          number: '12.1',
          text: 'Jede Streitigkeit wird zunächst schriftlich an das Zentrum herangetragen (14 Tage Antwortfrist). Kommt keine Einigung zustande, liegt die ausschließliche Zuständigkeit bei den Gerichten des Bezirks Tel Aviv-Yafo.',
        },
      ],
    },
    {
      id: 'privacy-appendix',
      clauses: [
        {
          term: 'Erhebung von Daten:',
          text: 'Das Zentrum erhebt personenbezogene Daten (Name, Telefon, E-Mail) für eine effiziente Kommunikation, Leistungserbringung und den Versand von Marketinginformationen (vorbehaltlich Einwilligung).',
        },
        {
          term: 'Verwendung von Daten:',
          text: 'Die Daten dienen der Verbesserung des Services und werden außer in den gesetzlich vorgesehenen Fällen nicht an Dritte weitergegeben.',
        },
        {
          term: 'Abmeldung:',
          text: 'Der Kunde kann seine Einwilligung zum Erhalt von Nachrichten jederzeit über den Abmeldelink (Unsubscribe) oder durch schriftliche Anfrage widerrufen.',
        },
      ],
    },
  ],
};

export default RULES_CORE_DE;
