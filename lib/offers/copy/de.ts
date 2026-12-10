import type { OffersCopy } from './types';

export const OFFERS_COPY_DE: OffersCopy = {
  heroEyebrow: 'Sim Dream Tel Aviv • Cockpit-Vorteile',
  heroTitle: 'Angebote & Vorteile',
  heroLead: 'Alle aktuellen Sim Dream-Vorteile klar erklärt: wie viel Sie sparen, wann jedes Angebot gilt und wie es funktioniert.',
  jumpBirthday: 'Geburtstagsangebot',
  jumpMore: 'Weitere Angebote',
  jumpTerms: 'Bedingungen',

  birthdayEyebrow: 'Geburtstagsangebot',
  birthdayTitle: 'Im Geburtstagsmonat fliegen und bis zu {percent}% sparen',
  birthdayLead:
    'Feiern Sie im Kapitänssitz. Reguläre Freizeitflüge in voller Länge in Ihrem Geburtstagsmonat – oder innerhalb von {days} Tagen nach Ihrem Geburtstag – sparen bis zu {percent}%.',
  birthdayUnavailable:
    'Der Geburtstagsrabatt wird beim Checkout noch nicht automatisch abgezogen. Unten können Sie bereits prüfen, ob Ihr Termin berechtigt ist.',
  stepsTitle: 'So funktioniert es',
  steps: [
    {
      title: 'Geburtsdatum eingeben',
      body: 'Geben Sie im Checkout unter „Daten des Pilot in Command“ das Geburtsdatum der Person ein, die fliegen wird.',
    },
    {
      title: 'Flugdatum wählen',
      body: 'Wählen Sie ein Flugdatum in Ihrem Geburtstagsmonat oder innerhalb der {days}-Tage-Frist danach – unabhängig davon, wann Sie buchen.',
    },
    {
      title: 'Vor der Zahlung sehen',
      body: 'Bis zu {percent}% werden vom gesamten Flugbetrag inklusive Extras abgezogen und als eigene Zeile in der Übersicht angezeigt.',
    },
  ],
  exampleTitle: 'Ein Rechenbeispiel',
  exampleBody: 'Der {flight} kostet regulär {regular}. In Ihrem Geburtstagsmonat zahlen Sie {total}: {saving} weniger.',
  whenTitle: 'Welche Flüge sind berechtigt?',
  whenBody:
    'Entscheidend ist das Flugdatum, nicht der Buchungstag. Der Rabatt von bis zu {percent}% gilt für reguläre Freizeitflüge in voller Länge (Schnupperflüge und der Tages-Aktionsflug sind ausgeschlossen). Bei Geburtstagen am Monatsende verlängert sich das Fenster um {days} Tage in den Folgemonat.',

  calcTitle: 'Meinen Geburtstag prüfen',
  calcIntro: 'Geben Sie Geburtsdatum und Flugdatum ein, um zu sehen, ob das Angebot gilt und wie viel Sie sparen.',
  birthLabel: 'Geburtsdatum',
  flightLabel: 'Flugdatum',
  calcPrivacy: 'Diese Prüfung läuft direkt in Ihrem Browser. Ihre Eingaben werden weder gespeichert noch gesendet.',
  calcPrompt: 'Geben Sie beide Daten ein, um das Ergebnis zu sehen.',
  resultSameMonth: 'Ja. Ihr Geburtstag liegt im Monat dieses Fluges, daher gelten bis zu {percent}% Rabatt.',
  resultGraceBefore:
    'Ja. Ihr Geburtstag war kurz vor diesem Flug innerhalb der {lookback}-Tage-Frist, daher gelten bis zu {percent}% Rabatt.',
  resultGraceAfter: 'Ja. Ihr Geburtstag liegt kurz nach diesem Flug, daher gelten bis zu {percent}% Rabatt.',
  resultNone: 'Nicht für dieses Datum. Für diesen Geburtstag gelten Flüge vom {start} bis {end}.',
  resultWindow: 'Berechtigte Flugdaten: {start} bis {end}.',
  tableCaption: 'Ihr Preis mit dem Geburtstagsrabatt',
  colRegular: 'Regulärer Preis',
  colWithBirthday: 'Mit Geburtstagsrabatt',

  moreTitle: 'Weitere Angebote',
  moreLead: 'Jedes Angebot gilt für sich allein. Angebote sind nicht miteinander kombinierbar.',
  daytimeBody:
    'Ein {minutes}-Minuten-Flug zum Sonderpreis von {price} zu Tageszeiten von Sonntag bis Dienstag – mit einem aktiven Verkehrspiloten neben Ihnen und bis zu zwei kostenlosen Cockpit-Jumpseats.',
  daytimeCta: 'Diesen Flug buchen',
  tracksTitle: 'Flugprogramme',
  tracksBody: 'Bauen Sie über eine kapitänsgeführte Flugserie echte Sicherheit im Cockpit auf – und sparen Sie bis zu {percent}% gegenüber Einzelflügen.',
  tracksCta: 'Flugprogramme ansehen',
  proTracksTitle: 'Profi-Programme',
  proTracksBody: 'Mehrteilige Programme zur Vorbereitung auf Airline-Assessments sparen {min}% bis {max}% gegenüber Einzelsessions.',
  proTracksCta: 'Profi-Programme ansehen',
  vouchersTitle: 'Geschenke & Geschenkkarten',
  vouchersBody:
    'Verschenken Sie ein Flug-Geschenkzertifikat oder eine digitale Geschenkkarte von {min} bis {max} mit sofortigem digitalem Versand. Der Beschenkte wählt das Datum frei – Vorkenntnisse sind nicht nötig.',
  vouchersCta: 'Geschenkoptionen ansehen',

  termsTitle: 'Das Kleingedruckte',
  terms: [
    'Immer nur ein Angebot: Angebote und Promo-Codes sind nicht kombinierbar. Der Geburtstagsrabatt lässt sich nicht mit Rabattcoupons verbinden und gilt nicht für Schnupperflüge, den Tages-Aktionsflug, Flüge aus einem Flugprogramm oder den Kauf eines Geschenks.',
    'Flug-Geschenkzertifikate und Geschenkkarten sind vorausbezahltes Guthaben – ein Zahlungsmittel, kein Aktionsrabatt. Zuerst wird der Geburtstagsrabatt abgezogen, anschließend deckt Ihr Geschenkguthaben den Restbetrag.',
    'Maßgeblich ist das Geburtsdatum des Pilot in Command, also der Person, die fliegt. Zutritt zum Simulator ab {minAge} Jahren – dieses Alter muss am Flugtag erreicht sein.',
    'Das Angebot richtet sich nach dem Flugdatum, nicht nach dem Buchungsdatum. Nur Flüge innerhalb Ihres Geburtstagsfensters sind berechtigt, unabhängig vom Buchungstag.',
    'Der Rabatt gilt auf die Buchungssumme aus Flug und Extras. Ein Angebot reserviert keinen Termin: Buchen Sie frühzeitig Ihr Wunschfenster.',
    'Sim Dream kann ein Angebot nach eigenem Ermessen gemäß den Nutzungsbedingungen ändern oder beenden. Der Rechner auf dieser Seite läuft lokal in Ihrem Browser.',
  ],
  termsLink: 'Nutzungsbedingungen lesen',
  ctaTitle: 'Bereit für den Kapitänssitz?',
  ctaBody: 'Wählen Sie Ihren Flug und Ihren Wunschtermin im Buchungskalender.',
  ctaButton: 'Flug buchen',
};
