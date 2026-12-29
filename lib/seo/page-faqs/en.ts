import { PAGE_FAQ_FACTS as F, type PageFaqsNamespaceCopy } from './types';

export const PAGE_FAQS_COPY_EN: PageFaqsNamespaceCopy = {
  experiences: {
    eyebrow: 'FREQUENT QUESTIONS',
    title: 'Planning Your First 737 MAX Flight',
    subtitle: 'Straight answers on pricing, same-day availability, guests, routes, and getting to Tel Aviv.',
    faqs: [
      {
        question: 'Can a complete beginner be a "pilot for a day" with zero flight experience?',
        answer:
          `Yes. Every consumer session is built for first-time flyers, with zero aviation background required. You sit in the Captain's seat of our 1:1 Boeing 737 MAX 3DoF motion simulator while a licensed pilot instructor sits beside you, handles checklists, and guides every takeoff, turn, and manual landing at your pace. Briefings are included inside the session time.`,
      },
      {
        question: 'What is the most affordable flight package, and can I book same-day?',
        answer:
          `Our lowest-priced option is the ${F.discovery30Min}-minute Discovery Flight at ${F.discovery30Price}, followed by the ${F.promo45Min}-minute Daytime Special at ${F.promo45Price} (Sunday–Tuesday, 10:00–18:00). SimDream is a fixed-location simulator center, not a seller of commercial airline tickets. We operate ${F.hoursWindowEn}, and open times can be booked online the same day with instant confirmation.`,
      },
      {
        question: 'Can my spouse, kids, or friends join me inside the cockpit?',
        answer:
          `Yes. Pilots aged ${F.minAge}+ may fly (ages ${F.adultRange} require an accompanying adult aged ${F.bookingAge}+). Up to ${F.maxGuests} companions sit inside the cockpit jumpseats free of charge on every package to watch and take photos. On ${F.ultimate90Min}-minute (${F.ultimate90Price}) and ${F.grand120Min}-minute (${F.grand120Price}) flights, one or two pilots can alternate in the Captain's seat.`,
      },
      {
        question: 'Which airports can I fly to without leaving Tel Aviv?',
        answer:
          `Without a passport or airport security, you can choose from over 24,000 real-world airports worldwide, plus ${F.worldTrioCount} hand-picked World Trio themes covering iconic approaches like Innsbruck, Kai Tak, St. Maarten, New York, Tokyo, and Ben Gurion. Weather, wind, and time of day can be tailored to live conditions or clear sunset skies.`,
      },
      {
        question: 'Where in Tel Aviv is SimDream located and how do I get there?',
        answer:
          `SimDream is at ${F.streetEn} in central Tel Aviv's Montefiore quarter. We are a ${F.yehuditWalkMin}-minute walk from Yehudit Light Rail Station (Red Line) and a ${F.hashalomWalkMin}-minute walk from Tel Aviv HaShalom Train Station and Azrieli. Paid street parking and nearby lots are available. Please arrive ${F.arriveEarlyMin} minutes before your scheduled session.`,
      },
      {
        question: 'Are Experience Flights suitable for IFR training or airline interview prep?',
        answer:
          `Experience Flights are guided recreational sessions where the instructor manages cockpit workload so beginners and enthusiasts enjoy flying smoothly. Procedural IFR charts, Raw Data manual flight, V1 engine cuts, live IOS approach resets, MCC crew rotation, and external instructors belong in our PRO sessions (from ${F.pro60Price}, or ${F.proTrackHourlyRate}/hr on PRO tracks).`,
      },
    ],
  },
  vouchers: {
    eyebrow: 'FLIGHT GIFT FAQ',
    title: 'Before You Send a Flight Gift',
    subtitle: 'Delivery timing, validity rules, recipient options, and choosing the right gift format.',
    faqs: [
      {
        question: 'Is a Boeing 737 Flight Gift Certificate a good gift for men, a spouse, or a family?',
        answer:
          `Yes. It works equally well as an original gift for men, a milestone birthday or anniversary surprise for a spouse or partner, or a shared family outing for ages ${F.minAge}+. Up to ${F.maxGuests} companions ride free in the cockpit jumpseats, and ${F.ultimate90Min}-minute or ${F.grand120Min}-minute flights let two pilots split time at the controls.`,
      },
      {
        question: 'Can I buy a last-minute gift and receive it right away?',
        answer:
          `Yes. Digital Flight Gift Certificates and stored-value Gift Cards are delivered instantly by email within seconds, 24/7, with no shipping delay. You also receive a print-ready PDF option for hand-delivery and a hide-price toggle so the recipient sees the flight experience rather than the receipt amount.`,
      },
      {
        question: 'What is the difference between a Flight Gift Certificate and a Digital Gift Card?',
        answer:
          `A Flight Gift Certificate locks in a specific simulator session (${F.discovery30Price} to ${F.grand120Price}) and remains valid for at least ${F.voucherYears} years. A Digital Gift Card holds flexible ₪ credit (${F.giftCardMin} to ${F.giftCardMax}) usable toward any flight package, route upgrade, or PRO session, and remains valid for at least ${F.giftCardYears} years.`,
      },
      {
        question: 'Does the recipient need to pick a date now, and can they choose their airports?',
        answer:
          `No date is required at checkout. After receiving their gift, the recipient books any open time online up to one year ahead across our schedule (${F.hoursWindowEn}). Before takeoff, they choose their preferred airports, weather, and day-or-night visuals with their licensed pilot instructor, with zero prior experience needed.`,
      },
    ],
  },
  fearOfFlying: {
    eyebrow: 'FEAR OF FLYING FAQ',
    title: 'Calm, Honest Answers Before You Step Inside',
    subtitle: 'How the session works, clinical boundaries, pacing control, and bringing support along.',
    faqs: [
      {
        question: 'How does a Boeing 737 MAX simulator session help ease fear of flying?',
        answer:
          `In a private ${F.fofMin}-minute session (${F.fofPrice}), a licensed pilot instructor demystifies every unfamiliar chime, flap motor, takeoff pitch change, and turbulence bump while you sit in a 1:1 cockpit. Seeing the aircraft's triple-redundant systems and live weather tools up close replaces guesswork with verifiable aviation facts.`,
      },
      {
        question: 'Is this aviation coaching or clinical care, and can a CBT specialist join?',
        answer:
          `The captain-only session (${F.fofPrice}) is structured aviation coaching and graduated simulator exposure, not medical care or clinical psychotherapy. For clinical CBT support, add our optional Licensed CBT Therapist Co-Lead (${F.cbtAddonPrice} add-on) or bring your own licensed clinician in a free jumpseat, as detailed in our Facility Rules (Chapter 9). No specific outcome or cure is guaranteed.`,
      },
      {
        question: 'Will I be forced to fly through storms or turbulence?',
        answer:
          `Never. The session follows a five-level graduated exposure ladder that starts at Level 0 with the 3DoF motion platform completely switched off. Nothing changes without your explicit agreement. You can say "Pause" or "Motion OFF" at any moment, and mild clouds or bumps at Level 3 remain strictly optional.`,
      },
      {
        question: 'Can a partner or family member join me in the cockpit for support?',
        answer:
          `Yes. Up to ${F.maxGuests} trusted companions — such as a spouse, partner, friend, family member, or your own CBT specialist — can sit directly inside the cockpit jumpseats at no extra charge. Having a familiar face nearby often helps you settle in calmly before starting gentle cockpit sounds or taxi.`,
      },
    ],
  },
  groundSchool: {
    eyebrow: 'GROUND SCHOOL FAQ',
    title: 'FAA Ground School Tracks & Requirements',
    subtitle: 'Clear tuition, study formats, instructional approach, and regulatory scope in Israel.',
    faqs: [
      {
        question: 'Which FAA Ground School tracks do you offer and what do they cost?',
        answer:
          `We offer three structured FAA Knowledge Test preparation tracks: Private Pilot PPL (${F.gsPplWeeks} weeks, ${F.gsPplHours} hours, ${F.gsPplLessons} lessons, ${F.gsPplPrice}), Instrument Rating IFR (${F.gsIfrWeeks} weeks, ${F.gsIfrHours} hours, ${F.gsIfrLessons} lessons, ${F.gsIfrPrice}), and Commercial Pilot CPL (${F.gsCplWeeks} weeks, ${F.gsCplHours} hours, ${F.gsCplLessons} lessons, ${F.gsCplPrice}). All tuition figures include VAT.`,
      },
      {
        question: 'Can I attend online, in Tel Aviv, or hybrid — and do I need flight hours first?',
        answer:
          `Yes, you can attend in person at ${F.streetEn} in Tel Aviv, join live online, or mix both in a hybrid schedule. No prior flight hours are required to begin the PPL track. Live classes emphasize Sectional Chart labs, E6B calculations, weather decoding, and interactive briefings with ${F.gsInstructorName} (${F.gsInstructorCredentials}).`,
      },
      {
        question: 'Why complete FAA Ground School in Israel instead of going abroad for classroom study?',
        answer:
          `Studying abroad spends budget on airfare, hotels, and waiting days before logging a single hour in the airplane. Drawing on 20 years of instruction, we teach official FAA handbook concepts, technical aviation English, and targeted weak-spot diagnostics from home so you save your overseas travel budget strictly for flight training.`,
      },
      {
        question: 'Does this course issue an FAA license or replace an approved flight school?',
        answer:
          `No. SimDream Ground School provides independent educational coaching and written-and-oral test preparation only. It is not an FAA- or EASA-approved flight school, does not issue pilot certificates, ratings, official training credit, or exam results, and does not guarantee passing an external knowledge test or practical checkride.`,
      },
      {
        question: 'Do you offer 1-on-1 FAA Private Pilot Oral Exam Preparation before the checkride?',
        answer:
          `Yes. Our turnkey ${F.gsPplOralHours}-hour package (${F.gsPplOralSessions} × ${F.gsPplOralSessionHours}-hour 1-on-1 sessions, live online or in Tel Aviv) costs ${F.gsPplOralPrice} (${F.gsPplOralHourlyRate}/hour, VAT included) and follows ${F.gsPplOralAcsCode} with ${F.gsInstructorName} (${F.gsInstructorCredentials}). It covers regulations, airworthiness, weather, airspace, cross-country planning, aircraft systems, and a full mock oral debrief. The official Practical Test is administered solely by an independent FAA Designated Pilot Examiner (DPE).`,
      },
    ],
  },
  pro: {
    eyebrow: 'PRO TRAINING FAQ',
    title: 'Airline Screening & Multi-Crew Preparation',
    subtitle: 'Profiles covered, session options, official-hour disclosures, and MCC pairing.',
    faqs: [
      {
        question: 'Which airline simulator screenings can I prepare for at SimDream?',
        answer:
          `Our PRO sessions replicate the core Boeing 737 MAX assessment maneuvers used by El Al, Arkia, Israir, Wizz Air, Ryanair, and European carriers. Pilots rehearse Raw Data manual flight (Flight Director off), steep turns, V1 engine cuts, single-engine ILS approaches, go-arounds, non-normal QRH checklists, and structured CRM workload management.`,
      },
      {
        question: 'Which PRO duration or multi-session track should I choose?',
        answer:
          `Choose ${F.pro60Min} PRO (${F.pro60Price}) for targeted Raw Data or ILS sharpening, ${F.pro90Min} PRO (${F.pro90Price}) for a full single-assessment rehearsal, or ${F.pro120Min} PRO (${F.pro120Price}) for deeper dual-profile mastery. For upcoming screenings, multi-session tracks offer ${F.proTrack3x90Sessions} × ${F.proTrack3x90Min}m (${F.proTrack3x90Price}, saves ${F.proTrack3x90SavePct}%) and ${F.proTrack5x60Sessions} × ${F.proTrack5x60Min}m (${F.proTrack5x60Price}, saves ${F.proTrack5x60SavePct}%).`,
      },
      {
        question: 'Are PRO sessions logged as official FAA, EASA, or CAAI simulator hours?',
        answer:
          `No. PRO sessions are dedicated proficiency coaching and airline-screening preparation led by licensed pilot instructors. SimDream is not an approved FTD/FFS certification center, so sessions cannot be logged for official FAA, EASA, or CAAI simulator credit, type ratings, or license renewals, and do not guarantee airline employment.`,
      },
      {
        question: 'Can two pilots practice Multi-Crew Cooperation (MCC) together?',
        answer:
          `Yes. Two pilots can share the flight deck and rotate Pilot Flying (PF) and Pilot Monitoring (PM) roles with dual-linked controls, motorized throttle quadrant, and instructor-station freezes for debriefing. Alternatively, our pilot instructor acts as PM while you focus on SOP callouts, energy management, and checklists.`,
      },
      {
        question: 'What is the difference between a Regular Flight and a PRO Session — can I train IFR on a regular flight?',
        answer:
          `Both use our 1:1 Boeing 737 MAX, but the cockpit operation is completely different. Regular flights (such as 60m at ${F.captain60Price}) are guided scenic experiences without IOS resets, published IFR plates, or grading. PRO sessions (from ${F.pro60Price}, or ${F.proTrackHourlyRate}/hr on PRO tracks) pair you with a senior instructor running PM callouts, Raw Data tolerances, calibrated V1 failures, instant approach resets, and MCC or external-instructor access.`,
      },
    ],
  },
  workshops: {
    eyebrow: 'CORPORATE CRM FAQ',
    title: 'Planning Your Executive Cockpit Workshop',
    subtitle: 'What teams experience, pricing formats, language options, and venue logistics.',
    faqs: [
      {
        question: 'What happens during a Corporate CRM Leadership Workshop in the 737 cockpit?',
        answer:
          `Licensed pilot instructors translate commercial Crew Resource Management (CRM) and Threat & Error Management (TEM) into high-stakes team exercises. Participants brief, rotate through cockpit crisis scenarios such as weather diversions and system failures, flatten steep authority gradients, and join a structured, non-punitive debrief linking cockpit habits to workplace leadership.`,
      },
      {
        question: 'How many participants can attend and what are the pricing formats?',
        answer:
          `We run two formats: a half-day ${F.workshopHalfHours}-hour Flight Deck Decision Lab for up to ${F.workshopHalfGuests} participants at ${F.workshopHalfPrice} (excl. VAT), and a full-day ${F.workshopFullHours}-hour Executive Command Mastery summit for up to ${F.workshopFullGuests} participants at ${F.workshopFullPrice} (excl. VAT, tailored by custom inquiry). Larger organizations can arrange consecutive group cohorts.`,
      },
      {
        question: 'Do team members need aviation background, and which languages are available?',
        answer:
          `Zero aviation experience is required. Scenarios focus on clear communication, role clarity, prioritization, and psychological safety rather than memorizing aircraft switches. Workshops are facilitated fluently in Hebrew or English — with bilingual decks available on request — making them well suited for Israeli leadership teams and visiting international offices.`,
      },
      {
        question: 'Where is the venue located and is transit or parking convenient for teams?',
        answer:
          `Workshops take place at ${F.streetEn} in central Tel Aviv's Montefiore business district, a ${F.yehuditWalkMin}-minute walk from Yehudit Light Rail Station (Red Line) and a ${F.hashalomWalkMin}-minute walk from HaShalom Train Station and Azrieli. Paid street parking and multiple private parking garages operate on adjacent streets for arriving teams.`,
      },
    ],
  },
};
