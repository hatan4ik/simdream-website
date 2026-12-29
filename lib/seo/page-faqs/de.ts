import { PAGE_FAQ_FACTS as F, type PageFaqsNamespaceCopy } from './types';

export const PAGE_FAQS_COPY_DE: PageFaqsNamespaceCopy = {
  experiences: {
    eyebrow: 'HÄUFIGE FRAGEN',
    title: 'Vor Ihrem ersten Flug in der 737 MAX',
    subtitle: 'Klare Antworten zu Preisen, Buchung am selben Tag, Begleitpersonen, Routen und Anfahrt.',
    faqs: [
      {
        question: 'Kann ein Einsteiger ganz ohne Erfahrung „Pilot für einen Tag“ sein?',
        answer:
          `Ja. Jedes Erlebnis richtet sich an Einsteiger ohne jegliche Vorkenntnisse. Sie sitzen im Kapitänssitz unseres 1:1 Boeing 737 MAX Simulators mit 3DoF-Bewegung, während ein lizenzierter Pilot neben Ihnen Checklisten übernimmt und jeden Start, jede Kurve sowie die manuelle Landung begleitet. Das Briefing ist enthalten.`,
      },
      {
        question: 'Welches Paket ist am günstigsten und kann ich am selben Tag buchen?',
        answer:
          `Am günstigsten ist der ${F.discovery30Min}-Minuten-Schnupperflug für ${F.discovery30Price}, gefolgt vom ${F.promo45Min}-Minuten-Tages-Special für ${F.promo45Price} (Sonntag–Dienstag, 10:00–18:00). SimDream ist ein fest installiertes Simulatorzentrum und verkauft keine kommerziellen Flugtickets. Unsere Öffnungszeiten sind So–Do ${F.sunThuRange}, Fr ${F.fridayRange} und Sa ${F.saturdayRange}, mit Sofortbuchung am selben Tag.`,
      },
      {
        question: 'Dürfen Partner, Kinder oder Freunde mit ins Cockpit?',
        answer:
          `Ja. Piloten ab ${F.minAge} Jahren dürfen fliegen (${F.adultRange} Jahre in Begleitung eines Erwachsenen ab ${F.bookingAge} Jahren). Bis zu ${F.maxGuests} Begleitpersonen sitzen kostenlos auf den Cockpit-Jumpseats zum Zuschauen und Fotografieren. Bei ${F.ultimate90Min} Min. (${F.ultimate90Price}) und ${F.grand120Min} Min. (${F.grand120Price}) können sich zwei Piloten abwechseln.`,
      },
      {
        question: 'Welche Flughäfen kann ich anfliegen, ohne Tel Aviv zu verlassen?',
        answer:
          `Ohne Reisepass oder Sicherheitskontrolle wählen Sie aus über 24.000 realen Flughäfen weltweit sowie ${F.worldTrioCount} kuratierten World-Trio-Themen mit Klassikern wie Innsbruck, Kai Tak, St. Maarten, New York, Tokio und Ben Gurion. Wetter, Wind und Tageszeit lassen sich flexibel anpassen.`,
      },
      {
        question: 'Wo befindet sich SimDream in Tel Aviv und wie komme ich hin?',
        answer:
          `Unser Zentrum liegt in der ${F.streetEn} im zentralen Viertel Montefiore in Tel Aviv: ${F.yehuditWalkMin} Min. zu Fuß von der Stadtbahn Yehudit (Rote Linie) und ${F.hashalomWalkMin} Min. vom Bahnhof HaShalom und Azrieli. Gebührenpflichtige Parkplätze und Parkhäuser befinden sich nebenan. Bitte erscheinen Sie ${F.arriveEarlyMin} Min. vorher.`,
      },
      {
        question: 'Eignen sich Erlebnisflüge für IFR-Training oder Airline-Assessment-Vorbereitung?',
        answer:
          `Erlebnisflüge sind begleitete Freizeit-Sessions, bei denen der Instruktor die Cockpit-Arbeitslast abnimmt, damit Einsteiger und Fans entspannt fliegen. Veröffentlichte IFR-Karten, manuelles Raw-Data-Fliegen, V1-Ausfälle, IOS-Anflug-Resets, MCC-Training und externe Fluglehrer gehören in unsere PRO-Sessions (ab ${F.pro60Price}, bzw. ${F.proTrackHourlyRate}/Std. in PRO-Paketen).`,
      },
    ],
  },
  vouchers: {
    eyebrow: 'FRAGEN ZU GUTSCHEINEN',
    title: 'Bevor Sie ein Flugerlebnis verschenken',
    subtitle: 'Sofortversand per E-Mail, gesetzliche Gültigkeit, Terminwahl und Gutscheinarten.',
    faqs: [
      {
        question: 'Eignet sich ein Boeing-737-Gutschein für Männer, Partner oder Familien?',
        answer:
          `Ja. Er passt ebenso als originelles Geschenk für Männer, als Geburtstags- oder Jahrestagsüberraschung für den Partner oder als gemeinsamer Familienausflug ab ${F.minAge} Jahren. Bis zu ${F.maxGuests} Gäste fliegen kostenlos auf den Jumpseats mit, und bei ${F.ultimate90Min} oder ${F.grand120Min} Min. können zwei Piloten steuern.`,
      },
      {
        question: 'Kann ich ein Last-Minute-Geschenk kaufen und sofort erhalten?',
        answer:
          `Ja. Digitale Flug-Geschenkzertifikate und Wert-Geschenkkarten werden rund um die Uhr innerhalb von Sekunden per E-Mail zugestellt, ganz ohne Postweg. Zusätzlich erhalten Sie eine druckfertige PDF-Version sowie eine Option zum Ausblenden des Preises, damit nur das Erlebnis sichtbar bleibt.`,
      },
      {
        question: 'Was unterscheidet das Flug-Geschenkzertifikat von der digitalen Geschenkkarte?',
        answer:
          `Ein Flug-Geschenkzertifikat sichert ein konkretes Paket (${F.discovery30Price} bis ${F.grand120Price}) zum festen Preis und gilt mindestens ${F.voucherYears} Jahre. Eine digitale Geschenkkarte enthält flexibles Guthaben (${F.giftCardMin} bis ${F.giftCardMax}) für beliebige Pakete, Erweiterungen oder PRO-Sitzungen und gilt mindestens ${F.giftCardYears} Jahre.`,
      },
      {
        question: 'Muss der Termin sofort gewählt werden und darf der Empfänger Ziele wählen?',
        answer:
          `Beim Kauf ist kein Termin nötig. Der Empfänger bucht später online einen freien Termin bis zu ein Jahr im Voraus innerhalb unserer Öffnungszeiten (So–Do ${F.sunThuRange}, Fr ${F.fridayRange}, Sa ${F.saturdayRange}). Vor dem Start wählt er gemeinsam mit dem Kapitän Flughäfen, Wetter und Tageszeit — ganz ohne Vorkenntnisse.`,
      },
    ],
  },
  fearOfFlying: {
    eyebrow: 'FRAGEN ZUR FLUGANGST',
    title: 'Ruhige, ehrliche Antworten vor Ihrem Besuch',
    subtitle: 'Wie die Sitzung hilft, Abgrenzung zu CBT-Begleitung, Tempo und Vertrauensperson.',
    faqs: [
      {
        question: 'Wie hilft eine Sitzung im Boeing 737 MAX Simulator bei Flugangst?',
        answer:
          `In einer privaten ${F.fofMin}-Minuten-Sitzung (${F.fofPrice}) erklärt ein lizenzierter Pilot ruhig jedes Kabinengeräusch, Klappensignal, Steiggefühl und jede Turbulenz direkt im 1:1-Cockpit. Dreifach redundante Systeme und das Wetterradar aus nächster Nähe zu erleben, ersetzt Unsicherheit durch nachvollziehbare Luftfahrtfakten.`,
      },
      {
        question: 'Ist dies Luftfahrt-Coaching oder klinische Hilfe, und darf ein CBT-Therapeut mit?',
        answer:
          `Die reine Kapitänssitzung (${F.fofPrice}) ist strukturiertes Luftfahrt-Coaching mit schrittweiser Gewöhnung und keine medizinische Behandlung. Für klinische Begleitung wählen Sie optional unseren lizenzierten CBT-Therapeuten (${F.cbtAddonPrice} Aufpreis) oder bringen Ihren eigenen Spezialisten kostenlos auf dem Jumpseat mit (gemäß Nutzungsbedingungen, Kapitel 9). Eine Heilung wird nicht garantiert.`,
      },
      {
        question: 'Werde ich durch Stürme oder Turbulenzen fliegen müssen?',
        answer:
          `Niemals. Die Sitzung folgt fünf behutsamen Stufen und startet bei Stufe 0 mit vollständig abgeschalteter 3DoF-Bewegung. Nichts geschieht ohne Ihre ausdrückliche Zustimmung. Mit „Pause“ oder „Bewegung AUS“ stoppt das Cockpit sofort; leichte Wolken oder Bewegungen auf Stufe 3 bleiben optional.`,
      },
      {
        question: 'Darf ein Partner oder Familienmitglied zur Unterstützung mit ins Cockpit?',
        answer:
          `Ja. Bis zu ${F.maxGuests} vertraute Begleitpersonen — Partner, Freund, Familienmitglied oder Ihr eigener CBT-Spezialist — können kostenlos auf den Cockpit-Jumpseats Platz nehmen. Eine vertraute Person in der Nähe erleichtert vielen Gästen den ruhigen Einstieg bei Triebwerksgeräuschen und beim Rollen.`,
      },
    ],
  },
  groundSchool: {
    eyebrow: 'FRAGEN ZUR GROUND SCHOOL',
    title: 'FAA-Theoriekurse und Voraussetzungen',
    subtitle: 'Transparente Gebühren, Kursformate, Vorteile in Israel und rechtlicher Hinweis.',
    faqs: [
      {
        question: 'Welche FAA Ground School Kurse gibt es und was kosten sie?',
        answer:
          `Wir bieten drei Vorbereitungskurse auf FAA-Wissenstests an: Privatpilot PPL (${F.gsPplWeeks} Wochen, ${F.gsPplHours} Std., ${F.gsPplLessons} Lektionen, ${F.gsPplPrice}), Instrumentenflug IFR (${F.gsIfrWeeks} Wochen, ${F.gsIfrHours} Std., ${F.gsIfrLessons} Lektionen, ${F.gsIfrPrice}) und Berufspilot CPL (${F.gsCplWeeks} Wochen, ${F.gsCplHours} Std., ${F.gsCplLessons} Lektionen, ${F.gsCplPrice}). Alle Preise inkl. MwSt.`,
      },
      {
        question: 'Kann ich online, in Tel Aviv oder hybrid teilnehmen — ohne Flugstunden?',
        answer:
          `Ja, Sie können vor Ort in der ${F.streetEn} in Tel Aviv, live online oder hybrid teilnehmen. Für den Start des PPL-Kurses sind keine Flugstunden erforderlich. Schwerpunkt sind Luftfahrtkarten, E6B-Berechnungen, Wetterkunde und Briefings mit ${F.gsInstructorName} (${F.gsInstructorCredentials}).`,
      },
      {
        question: 'Warum die FAA-Theorie in Israel absolvieren statt ins Ausland zu reisen?',
        answer:
          `Theorieunterricht im Ausland verschlingt Budget für Flüge, Hotels und Wartetage vor der ersten echten Flugstunde. Gestützt auf 20 Jahre Lehrerfahrung vermitteln wir offizielle FAA-Handbücher, technisches Luftfahrtenglisch und gezielte Lückenanalyse von zu Hause aus — Ihr Reisebudget bleibt für echte Flugzeit.`,
      },
      {
        question: 'Stellt dieser Kurs eine FAA-Lizenz aus oder ersetzt er eine Flugschule?',
        answer:
          `Nein. SimDream Ground School bietet ausschließlich unabhängigen Theorieunterricht zur Prüfungsvorbereitung. Es handelt sich nicht um eine von FAA oder EASA zugelassene Flugschule; es werden keine Lizenzen, Berechtigungen oder offiziellen Gutschriften erteilt und kein Bestehen externer Prüfungen garantiert.`,
      },
      {
        question: 'Bieten Sie eine 1:1-Vorbereitung auf die mündliche FAA-PPL-Prüfung an?',
        answer:
          `Ja. Unser ${F.gsPplOralHours}-stündiges Einzelpaket (${F.gsPplOralSessions} Sitzungen à ${F.gsPplOralSessionHours} Stunden, live online oder in Tel Aviv) kostet ${F.gsPplOralPrice} (${F.gsPplOralHourlyRate}/Stunde inkl. MwSt.) nach dem offiziellen Standard ${F.gsPplOralAcsCode} mit ${F.gsInstructorName} (${F.gsInstructorCredentials}). Behandelt werden Luftrecht, Lufttüchtigkeit, Wetter, Überlandflug, Flugzeugsysteme sowie eine mündliche Probeprüfung. Die offizielle praktische Prüfung nimmt ausschließlich ein unabhängiger FAA-Prüfer (DPE) ab.`,
      },
    ],
  },
  pro: {
    eyebrow: 'FRAGEN ZUM PRO-TRAINING',
    title: 'Airline-Assessment und MCC-Training',
    subtitle: 'Abgedeckte Auswahlverfahren, Sitzungspakete, Stundenhinweis und Zweimann-Crew.',
    faqs: [
      {
        question: 'Auf welche Airline-Simulatortests kann ich mich vorbereiten?',
        answer:
          `Unsere PRO-Sitzungen spiegeln typische Boeing-737-MAX-Prüfungsprofile von El Al, Arkia, Israir, Wizz Air, Ryanair und europäischen Airlines wider: manuelles Fliegen mit Raw Data (Flight Director aus), Steilkurven, Triebwerksausfall bei V1, einmotoriger ILS-Anflug, Durchstarten, QRH und CRM.`,
      },
      {
        question: 'Welche PRO-Dauer oder welches Mehrstunden-Paket sollte ich wählen?',
        answer:
          `Wählen Sie ${F.pro60Min} PRO (${F.pro60Price}) für gezieltes Raw-Data- oder ILS-Feintuning, ${F.pro90Min} PRO (${F.pro90Price}) für einen vollständigen Assessment-Durchlauf oder ${F.pro120Min} PRO (${F.pro120Price}) für zwei Profile. Pakete: ${F.proTrack3x90Sessions} × ${F.proTrack3x90Min} Min. (${F.proTrack3x90Price}, ${F.proTrack3x90SavePct} % Ersparnis) und ${F.proTrack5x60Sessions} × ${F.proTrack5x60Min} Min. (${F.proTrack5x60Price}, ${F.proTrack5x60SavePct} % Ersparnis).`,
      },
      {
        question: 'Zählen PRO-Sitzungen als offizielle FAA-, EASA- oder CAAI-Stunden?',
        answer:
          `Nein. PRO-Sitzungen sind professionelles Coaching zur Vorbereitung auf Auswahlverfahren mit lizenzierten Piloten. SimDream ist kein zertifiziertes FTD/FFS-Zentrum; Stunden werden nicht für FAA-, EASA- oder CAAI-Gutschriften, Type Ratings oder Lizenzverlängerungen angerechnet und garantieren keine Einstellung.`,
      },
      {
        question: 'Können zwei Piloten gemeinsam Multi-Crew Cooperation (MCC) üben?',
        answer:
          `Ja. Zwei Piloten teilen sich das Cockpit und rotieren zwischen PF und PM mit gekoppelten Doppelsteuerungen, motorisierten Schubhebeln und Freeze-Funktion am Instruktorenplatz für das Debriefing. Alternativ übernimmt unser Kapitän die PM-Rolle während Ihrer SOP-Ansagen und Checklisten.`,
      },
      {
        question: 'Was unterscheidet einen Erlebnisflug von einer PRO-Session — kann ich im Erlebnisflug IFR trainieren?',
        answer:
          `Beide nutzen dieselbe Boeing 737 MAX, aber der Cockpit-Betrieb ist grundlegend anders. Ein Erlebnisflug (z. B. 60 Min. für ${F.captain60Price}) ist ein begleiteter Freizeitflug ohne IOS-Resets, IFR-Karten oder Bewertungsbogen. In PRO-Sessions (ab ${F.pro60Price}, bzw. ${F.proTrackHourlyRate}/Std. in PRO-Paketen) begleitet Sie ein erfahrener Instruktor als PM und Prüfer mit Raw Data, V1-Ausfällen, schnellen Anflug-Resets sowie MCC- oder externem Fluglehrer-Zugang.`,
      },
    ],
  },
  workshops: {
    eyebrow: 'FRAGEN ZU CRM-WORKSHOPS',
    title: 'Planung Ihres Führungskräfte-Workshops',
    subtitle: 'Ablauf im Cockpit, Formate und Preise, Sprachen sowie Anfahrt in Tel Aviv.',
    faqs: [
      {
        question: 'Was passiert bei einem Corporate-CRM-Workshop im 737-Cockpit?',
        answer:
          `Lizenzierte Piloten übertragen Crew Resource Management (CRM) und Threat & Error Management (TEM) in praxisnahe Teamübungen. Teilnehmende führen Briefings durch, rotieren bei Wetterumleitungen oder Systemstörungen, bauen Hierarchiehürden ab und verankern Erkenntnisse in einem konstruktiven Debriefing.`,
      },
      {
        question: 'Wie viele Personen können teilnehmen und wie lauten die Preise?',
        answer:
          `Es gibt zwei Formate: einen Halbtags-Workshop über ${F.workshopHalfHours} Stunden für bis zu ${F.workshopHalfGuests} Teilnehmende zum Preis von ${F.workshopHalfPrice} (zzgl. MwSt.) sowie ein Ganztages-Executive-Format über ${F.workshopFullHours} Stunden für bis zu ${F.workshopFullGuests} Teilnehmende zum Preis von ${F.workshopFullPrice} (zzgl. MwSt., individuelle Anfrage). Größere Teams buchen gestaffelte Gruppen.`,
      },
      {
        question: 'Braucht das Team Luftfahrterfahrung und welche Sprachen sind möglich?',
        answer:
          `Luftfahrterfahrung ist nicht nötig. Die Szenarien trainieren klare Kommunikation, Rollenverteilung, Priorisierung und psychologische Sicherheit statt Schalterwissen. Workshops werden fließend auf Hebräisch oder Englisch geleitet; zweisprachige Unterlagen sind auf Wunsch für internationale Teams in Tel Aviv verfügbar.`,
      },
      {
        question: 'Wo findet der Workshop statt und wie ist die Anbindung?',
        answer:
          `Die Workshops finden in der ${F.streetEn} im Geschäftsviertel Montefiore im Zentrum von Tel Aviv statt: ${F.yehuditWalkMin} Min. zu Fuß von der Stadtbahn Yehudit (Rote Linie) und ${F.hashalomWalkMin} Min. vom Bahnhof HaShalom und Azrieli. Kostenpflichtige Parkplätze und Parkhäuser liegen direkt nebenan.`,
      },
    ],
  },
};
