import type { LegalBody } from '../types';

/**
 * Rules Chapter 24 (SimDream Crew Club & Wingman Referrals) in German.
 * Harmonized with the 2026.12 Terms (clauses 16.2, 16.9, 4.26 and 5.5).
 */
const RULES_EXTRA_DE: LegalBody = {
  sections: [
    {
      id: 'loyalty',
      clauses: [
        {
          number: '24.1',
          text: 'Im SimDream Crew Club entspricht 1 ausgegebener ₪ = 1 Flight Point, der nach Abschluss berechtigter Vollpreisflüge und regulärer Flight-Tracks-Pakete gutgeschrieben wird (zuzüglich optionaler Aktivitätsboni: +50 pts bei Registrierung, +50 pts je Social-Follow bis +150 pts sowie +150 bis +600 jährliche Geburtstags-Bonuspunkte je nach Crew-Rang). Flight Points sind kein Bargeld, nicht auszahlbar und verfallen niemals; rollierende Zeiträume gelten ausschließlich für das rollierende 24-Monats-Qualifikationsfenster der Crew-Ränge (1,500 / 3,500 / 6,000 pts oder Flüge/Pakete) und den 90-Tage-2×-Aktualitätsbonus (nur Einzelflüge).',
          action: { href: '/crew-club', label: 'SimDream Crew Club öffnen' },
          added: true,
        },
        {
          number: '24.2',
          text: 'Vollpreisbestellungen von Flight-Tracks-Paketen bringen pauschal 1 Flight Point pro bezahltem ₪1 (1×, ohne Multiplikatoren); rabattierte oder mit Coupon gekaufte Paketbestellungen bringen 0 Punkte. Gemäß dem Verbot von Doppelrabatten in Ziffer 16.2 und vorbehaltlich des gesetzlichen Einlöseschutzes für Gutscheine nach Ziffer 16.9 gilt nur ein Angebot pro Buchung: Flight Points können weder zusammen mit Geburtstagsrabatten (10 %/15 %), Aktionscodes, Gutscheinen, dem 45-Minuten-Tagesangebot, dem Kauf von Geschenkkarten (Gift Cards) noch mit Firmen-Workshops gesammelt oder eingelöst werden.',
          added: true,
        },
        {
          number: '24.3',
          text: 'Die direkte Anrechnung beim Checkout für berechtigte Einzelflüge erfolgt zu 10 pts = ₪1 in ganzen Schekel (mindestens 250 pts = ₪25), begrenzt auf 30 % der Bestellzwischensumme in Spitzenzeiten bzw. 50 % in Nebenzeiten (So.–Di., 10:00–18:00), bis höchstens ₪300 (3,000 pts) pro Einzelflug, oder für Cockpit-Vorteile (450 pts zusätzlicher Jumpseat, 900 pts Off-Peak-+30m-Upgrade, 1,100 pts Off-Peak-Cold-&-Dark- oder X-Wind/IFR-Modul). Bestätigte Flight Points können zudem in einmalig nutzbare, übertragbare, nicht kombinierbare und unbefristete Sim Dream Crew Club Gutscheine umgewandelt werden (maximal 1 pro Bestellung): Flugvoucher (600 pts → ₪50, 1,000 pts → ₪100, 1,400 pts → ₪150, 1,800 pts → ₪200 für Einzelflüge ab ₪450) oder Flight-Track-Paketvoucher (1,500 pts → ₪200, 2,700 pts → ₪400, 4,200 pts → ₪650, 5,200 pts → ₪800 für Flight Tracks ab ₪2,500), oder in eine reine Buchungs-Freunde-Geschenkkarte über ₪200 (2,200 pts, unbegrenzt oft, ohne Verfall).',
          added: true,
        },
        {
          number: '24.4',
          text: 'Im Wingman-Empfehlungsprogramm erhält ein geworbener, strikt neuer Pilot (geprüft anhand von E-Mail, Telefonnummer und Konto) einen ₪50-Aktionscode für seinen ersten bezahlten Flug ab 60 Minuten. 24 Stunden nach Abschluss dieses Fluges ohne Stornierung oder Erstattung erhält der Werbende automatisch eine unbefristete digitale Geschenkkarte über ₪100, bis zu 1,000 prämierte Empfehlungen pro Kalenderjahr; Selbstempfehlungen, doppelte Konten oder Missbrauch führen zum Widerruf.',
          added: true,
        },
        {
          number: '24.5',
          text: 'Eine Stornierung oder Erstattung eines Fluges oder Flight-Tracks-Pakets macht nicht gutgeschriebene oder gutgeschriebene Flight Points aus dieser Bestellung rückgängig und stellt eingelöste Punkte wieder her. SimDream kann die Programmregeln mit Wirkung für die Zukunft über /rules#loyalty und /crew-club aktualisieren, ohne bereits bestätigte Guthaben zu widerrufen. Nichts in diesem Kapitel 24 schränkt zwingende, unabdingbare gesetzliche Verbraucherrechte ein.',
          added: true,
        },
      ],
    },
  ],
};

export default RULES_EXTRA_DE;
