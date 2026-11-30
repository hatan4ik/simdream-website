import { Booking, GiftVoucher, CorporateInquiry, FlightLog, UserProfile } from '@/types';
import { formatLocalYMD } from '@/lib/utils';
export { SIMULATOR_PACKAGES, FLIGHT_ADDONS } from '@/lib/catalog/flight-catalog';

const SAMPLE_PILOTS: Array<{
  name: string;
  email: string;
  phone: string;
  level: Booking['experienceLevel'];
}> = [
  { name: 'Nathanel S.', email: 'pilot@simdream.co.il', phone: '+972-54-123-4567', level: 'enthusiast' },
  { name: 'Sarah Levi', email: 'sarah.levi@gmail.com', phone: '+972-52-987-6543', level: 'beginner' },
  { name: 'Dan Cohen', email: 'dan.cohen.pilot@gmail.com', phone: '+972-50-555-1234', level: 'student_pilot' },
  { name: 'Omer Mizrahi', email: 'omer.m@elal-va.org', phone: '+972-54-778-2211', level: 'atpl' },
  { name: 'Maya Friedman', email: 'maya.f@tlvtech.co.il', phone: '+972-52-334-9900', level: 'beginner' },
  { name: 'Itay Rosenberg', email: 'itay.rosen@gmail.com', phone: '+972-50-881-4422', level: 'enthusiast' },
  { name: 'Noam Shapira', email: 'noam.shapira@icloud.com', phone: '+972-58-412-7733', level: 'student_pilot' },
  { name: 'Tamar Katz', email: 'tamar.katz@herzliya.co.il', phone: '+972-54-609-1188', level: 'beginner' },
  { name: 'Eyal Ben-David', email: 'eyal.bd@iaf-alumni.org', phone: '+972-52-711-6050', level: 'atpl' },
  { name: 'Lior Avraham', email: 'lior.avraham@gmail.com', phone: '+972-50-902-3314', level: 'enthusiast' },
];

interface SeedSlotTemplate {
  pkgId: string;
  pkgTitle: string;
  duration: number;
  startTime: string;
  endTime: string;
  priceIls: number;
  notes: string;
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Demo booking reference in the real capability format (SD-737- plus 16 characters), so
 * the public lookup accepts seeded bookings. Deterministic per sequence number for stable
 * demos and tests; real bookings use cryptographic randomness (generateBookingReference).
 */
function seedBookingReference(seq: number): string {
  let state = Math.imul(seq, 2654435761) >>> 0;
  let token = '';
  for (let i = 0; i < 16; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    token += REFERENCE_ALPHABET[state >>> 27];
  }
  return `SD-737-${token}`;
}

function generateMonthAheadBookings(): Booking[] {
  const generated: Booking[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let seq = 101;

  for (let dayOffset = 0; dayOffset <= 35; dayOffset++) {
    // Calendar arithmetic: adding 24h steps would repeat or skip a day across a DST change.
    const targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
    const dateStr = formatLocalYMD(targetDate);
    const dow = targetDate.getDay(); // 0=Sun .. 5=Fri, 6=Sat

    let templates: SeedSlotTemplate[] = [];

    if (dow === 5) {
      // FRIDAY (09:00 - 24:00, 900m fund)
      if (dayOffset % 2 === 0) {
        templates = [
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '09:00',
            endTime: '10:00',
            priceIls: 690,
            notes: 'Friday morning 75m base slot (09:00–10:15). Leaves the 15:45 30m closer open.',
          },
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '10:15',
            endTime: '11:15',
            priceIls: 690,
            notes: 'Friday mid-morning 75m base slot (10:15–11:30).',
          },
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '12:45',
            endTime: '13:45',
            priceIls: 690,
            notes: 'Friday midday 75m base slot (12:45–14:00).',
          },
        ];
      } else {
        templates = [
          {
            pkgId: 'pkg-discovery-30',
            pkgTitle: 'Discovery Flight — 30-Minute Boeing 737 Experience',
            duration: 30,
            startTime: '09:00',
            endTime: '09:30',
            priceIls: 450,
            notes: 'Friday 09:00–09:45 (45m block). Triggers 09:45 Smart 150m Match for 90m!',
          },
          {
            pkgId: 'pkg-assessment-prep-120',
            pkgTitle: 'Airline Interview Prep 120 PRO',
            duration: 120,
            startTime: '11:30',
            endTime: '13:30',
            priceIls: 1590,
            notes: 'Friday 150m double block (11:30–14:00).',
          },
        ];
      }
    } else if (dow === 6) {
      // SATURDAY (09:00 - 24:00, 900m 100% Prime-Time)
      if (dayOffset % 2 === 0) {
        templates = [
          {
            pkgId: 'pkg-discovery-30',
            pkgTitle: 'Discovery Flight — 30-Minute Boeing 737 Experience',
            duration: 30,
            startTime: '19:00',
            endTime: '19:30',
            priceIls: 450,
            notes: 'Saturday Prime 19:00–19:45 (45m). Leaves 19:45–21:30 (105m) for 90m Smart Pairing!',
          },
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '21:30',
            endTime: '22:30',
            priceIls: 690,
            notes: 'Saturday Prime Block 2 (21:30–22:45).',
          },
        ];
      } else {
        templates = [
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '19:00',
            endTime: '20:00',
            priceIls: 690,
            notes: 'Saturday Prime 19:00–20:15. Leaves 20:15 (60m) and full 21:30–24:00 (150m) open!',
          },
        ];
      }
    } else {
      // SUNDAY - THURSDAY (09:00 - 24:00, 900m fund)
      const pattern = dayOffset % 4;
      if (dayOffset === 1 || pattern === 1) {
        // Pattern 1 (Includes Tomorrow!): Morning 60m + Afternoon 45m Promo + Evening 18:00 30m (Triggers 18:45 Smart 90m Match!)
        templates = [
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '10:00',
            endTime: '11:00',
            priceIls: 690,
            notes: 'Morning base slot 10:00–11:15 (incl. 15m prep).',
          },
          {
            pkgId: 'pkg-promo-45',
            pkgTitle: 'Daytime Special Flight (45m Promo)',
            duration: 45,
            startTime: '15:00',
            endTime: '15:45',
            priceIls: 490,
            notes: 'Afternoon Dynamic Block (15:00–16:00). Leaves 16:00 & 17:00 open for 45m Promo.',
          },
          {
            pkgId: 'pkg-discovery-30',
            pkgTitle: 'Discovery Flight — 30-Minute Boeing 737 Experience',
            duration: 30,
            startTime: '18:00',
            endTime: '18:30',
            priceIls: 450,
            notes: 'Occupies 18:00–18:45 (incl. briefing/prep), leaving 18:45–20:30 (105m) for Smart 90m Pairing!',
          },
        ];
      } else if (pattern === 2) {
        // Pattern 2: Busy Day with 120m PRO & Evening 90m + 30m Smart Pair opportunity
        templates = [
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '10:00',
            endTime: '11:00',
            priceIls: 690,
            notes: 'Morning slot 10:00–11:15.',
          },
          {
            pkgId: 'pkg-assessment-prep-120',
            pkgTitle: 'Airline Interview Prep 120 PRO',
            duration: 120,
            startTime: '12:30',
            endTime: '14:30',
            priceIls: 1590,
            notes: 'Occupies full 12:30–15:00 150m constructor block.',
          },
          {
            pkgId: 'pkg-ultimate-90',
            pkgTitle: "Captains' Challenge & Extreme Scenarios (90m)",
            duration: 90,
            startTime: '18:00',
            endTime: '19:30',
            priceIls: 850,
            notes: 'Evening 90m (18:00–19:45). Leaves 19:45–20:30 (45m) open for a 30m Discovery Flight.',
          },
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '20:30',
            endTime: '21:30',
            priceIls: 690,
            notes: 'Prime-Time evening slot 20:30–21:45.',
          },
        ];
      } else if (pattern === 3) {
        // Pattern 3: Morning 90m (leaving 11:45 for a 30m discovery flight) + Afternoon 30m mission + Evening 60m
        templates = [
          {
            pkgId: 'pkg-ultimate-90',
            pkgTitle: "Captains' Challenge & Extreme Scenarios (90m)",
            duration: 90,
            startTime: '10:00',
            endTime: '11:30',
            priceIls: 850,
            notes: 'Daytime 90m (10:00–11:45). Leaves 11:45–12:30 (45m) open for a 30m Discovery Flight.',
          },
          {
            pkgId: 'pkg-discovery-30',
            pkgTitle: 'Discovery Flight — 30-Minute Boeing 737 Experience',
            duration: 30,
            startTime: '15:00',
            endTime: '15:30',
            priceIls: 450,
            notes: 'Afternoon 30m slot (15:00–15:45).',
          },
          {
            pkgId: 'pkg-fear-of-flying-90',
            pkgTitle: 'Fear of Flying Overcoming Course',
            duration: 60,
            startTime: '19:15',
            endTime: '20:15',
            priceIls: 690,
            notes: 'Evening session 19:15–20:30.',
          },
        ];
      } else {
        // Pattern 0: Moderate Day with Morning 60m, Afternoon 45m Promo, and Late Evening 120m PRO
        templates = [
          {
            pkgId: 'pkg-captain-60',
            pkgTitle: "Captain's Command Flight (60m)",
            duration: 60,
            startTime: '11:15',
            endTime: '12:15',
            priceIls: 690,
            notes: 'Morning slot 11:15–12:30.',
          },
          {
            pkgId: 'pkg-promo-45',
            pkgTitle: 'Daytime Special Flight (45m Promo)',
            duration: 45,
            startTime: '16:00',
            endTime: '16:45',
            priceIls: 490,
            notes: 'Afternoon Dynamic 45m Promo (16:00–17:00).',
          },
          {
            pkgId: 'pkg-assessment-prep-120',
            pkgTitle: 'Airline Interview Prep 120 PRO',
            duration: 120,
            startTime: '20:30',
            endTime: '22:30',
            priceIls: 1590,
            notes: 'Evening 150m double block (20:30–23:00).',
          },
        ];
      }
    }

    templates.forEach((tpl, idx) => {
      const pilot = SAMPLE_PILOTS[(seq + idx) % SAMPLE_PILOTS.length];
      generated.push({
        id: `book-${seq}`,
        bookingReference: seedBookingReference(seq),
        packageId: tpl.pkgId,
        packageTitle: tpl.pkgTitle,
        durationMinutes: tpl.duration,
        bookingDate: dateStr,
        startTime: tpl.startTime,
        endTime: tpl.endTime,
        pilotName: pilot.name,
        pilotEmail: pilot.email,
        pilotPhone: pilot.phone,
        experienceLevel: pilot.level,
        addons: [],
        subtotalIls: tpl.priceIls,
        discountIls: 0,
        totalIls: tpl.priceIls,
        status: 'confirmed',
        paymentStatus: 'paid',
        paymentMethod: 'stripe',
        stripePaymentIntentId: `pi_test_simdream_${seq}`,
        notes: tpl.notes,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      });
      seq++;
    });
  }

  return generated;
}

export const DEMO_BOOKINGS: Booking[] = generateMonthAheadBookings();

export const DEMO_VOUCHERS: GiftVoucher[] = [
  {
    id: 'vouch-01',
    code: 'SD-VOUCH-DF7QK3MN8R2V6X9LPA',
    initialValueIls: 500,
    currentBalanceIls: 500,
    recipientName: 'David Ben-Ami',
    recipientEmail: 'david@example.com',
    senderName: 'Michal Ben-Ami',
    senderEmail: 'michal@example.com',
    personalMessage: 'Happy 40th Birthday David! Time to fly your favorite Boeing 737 MAX!',
    expiryDate: new Date(Date.now() + 86400000 * 365).toISOString(),
    isRedeemed: false,
    paymentStatus: 'paid',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'vouch-02',
    code: 'SD-VOUCH-H5TZR8K2V9M3Q7LNXB',
    initialValueIls: 890,
    currentBalanceIls: 890,
    recipientName: 'Aviad Stern',
    recipientEmail: 'aviad@example.com',
    senderName: 'Tech Innovations LTD',
    senderEmail: 'hr@techinnovations.co.il',
    personalMessage: 'Outstanding achievement award - enjoy your Captain command flight!',
    packageId: 'pkg-captain-60',
    packageTitle: "Captain's Command Flight",
    expiryDate: new Date(Date.now() + 86400000 * 365).toISOString(),
    isRedeemed: false,
    paymentStatus: 'paid',
    createdAt: new Date().toISOString(),
  },
];

export const DEMO_CORPORATE_INQUIRIES: CorporateInquiry[] = [
  {
    id: 'corp-01',
    companyName: 'Wiz Cybersecurity',
    contactName: 'Yoni Shaked',
    email: 'yoni@wiz.io',
    phone: '+972-54-444-9988',
    teamSize: 10,
    targetDate: '2026-10-15',
    primaryGoal: 'high_stress_decision_making',
    message: 'We want to bring our VP Engineering and Director leadership team for a CRM decision-making session under simulated crises.',
    status: 'quoted',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'corp-02',
    companyName: 'Check Point Software',
    contactName: 'Noa Arad',
    email: 'noa.arad@checkpoint.com',
    phone: '+972-52-111-2233',
    teamSize: 8,
    targetDate: '2026-11-04',
    primaryGoal: 'leadership',
    message: 'Annual team offsite. Interested in psychological safety and cockpit hierarchy gradient training.',
    status: 'new',
    createdAt: new Date().toISOString(),
  },
];

export const DEMO_FLIGHT_LOGS: FlightLog[] = [
  {
    id: 'log-01',
    pilotEmail: 'pilot@simdream.co.il',
    flightDate: '2026-08-20',
    aircraftType: 'B737-MAX8',
    flightTimeHours: 1.5,
    departureIcao: 'LLBG',
    arrivalIcao: 'LCLK',
    landingsCount: 1,
    approachType: 'CAT_III_ILS',
    weatherScenario: 'Wind 280/18G25, Visibility 300m in dense fog, RVR 350m.',
    instructorSignature: 'Capt. Eitan Ronen (ATPL #2891)',
    notes: 'Flawless raw data ILS capture. Executed missed approach procedure at 200ft minima before second successful landing.',
  },
  {
    id: 'log-02',
    pilotEmail: 'pilot@simdream.co.il',
    flightDate: '2026-07-14',
    aircraftType: 'B737-MAX8',
    flightTimeHours: 1.0,
    departureIcao: 'LOWI',
    arrivalIcao: 'LOWI',
    landingsCount: 2,
    approachType: 'VISUAL',
    weatherScenario: 'Alpine valley turbulence, low cloud ceiling.',
    instructorSignature: 'Capt. Maya Alon (ATPL #3140)',
    notes: 'Innsbruck Runway 26 valley approach. Controlled bank angle and stabilized speed on final turn.',
  },
];

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'usr-pilot-01',
    email: 'pilot@simdream.co.il',
    fullName: 'Nathanel S.',
    phone: '+972-54-123-4567',
    role: 'user',
    totalHours: 2.5,
    totalFlights: 2,
    pilotLicense: 'Enthusiast / Sim Pilot',
    createdAt: '2026-01-10T12:00:00Z',
  },
  {
    id: 'usr-admin-01',
    email: 'admin@simdream.co.il',
    fullName: 'Sim Dream Dispatcher',
    phone: '+972-3-987-6543',
    role: 'admin',
    totalHours: 420.0,
    totalFlights: 310,
    pilotLicense: 'Chief Instructor / ATPL',
    createdAt: '2025-06-01T08:00:00Z',
  },
];
