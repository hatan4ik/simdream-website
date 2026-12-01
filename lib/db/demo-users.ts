import type { UserProfile } from '@/types';

/** Local/development demo profiles (never used in production auth). */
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
