/**
 * Thin, suite-local conveniences over tests/support: they call route handlers
 * in-process exactly as Next.js would, and never reach into handler internals.
 */
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import type { TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { expectContract, slotList, type FlightSlotContract } from './contracts';

export const EMPTY_DAY = {
  friday: '2026-12-11',
  saturday: '2026-12-12',
  sunday: '2026-12-13',
} as const;

export const PRIVATE_NO_STORE = 'private, no-store';

export const MEMBERS = {
  'token-ada': { id: 'member-ada', email: 'ada@pilots.test', emailVerified: true, fullName: 'Ada Lovelace' },
  'token-grace': { id: 'member-grace', email: 'grace@pilots.test', emailVerified: true, fullName: 'Grace Hopper' },
  'token-unverified': { id: 'member-unverified', email: 'unverified@pilots.test', emailVerified: false },
} satisfies Record<string, VerifiedMemberIdentity>;
export type MemberToken = keyof typeof MEMBERS;

export async function postCheckout<T = Record<string, unknown>>(
  app: TestApp,
  body: unknown,
  headers: Record<string, string> = {}
) {
  const { POST } = await app.routes.checkout();
  return readJson<T>(await POST(apiRequest('/api/checkout', { body, headers })));
}

/** Slots exactly as the public API returns them, validated against the contract. */
export async function getSlots(app: TestApp, date: string, duration: number): Promise<FlightSlotContract[]> {
  const { GET } = await app.routes.slots();
  const response = await readJson(await GET(apiRequest(`/api/slots?date=${date}&duration=${duration}`)));
  if (response.status !== 200) throw new Error(`GET /api/slots returned ${response.status}`);
  return expectContract(slotList, response.body);
}

/** First slot matching a predicate; throws instead of letting a test pass vacuously. */
export async function findSlotWhere(
  app: TestApp,
  date: string,
  duration: number,
  predicate: (slot: FlightSlotContract) => boolean,
  description: string
): Promise<FlightSlotContract> {
  const slot = (await getSlots(app, date, duration)).find(predicate);
  if (!slot) throw new Error(`No ${duration}m slot on ${date} that is ${description}`);
  return slot;
}

export function addonPrice(app: TestApp, ids: readonly string[]): number {
  return ids.reduce((total, id) => {
    const addon = app.seed.FLIGHT_ADDONS.find((candidate) => candidate.id === id);
    if (!addon) throw new Error(`Unknown add-on ${id}`);
    return total + addon.priceIls;
  }, 0);
}

export function addonMinutes(app: TestApp, ids: readonly string[]): number {
  return ids.reduce((total, id) => total + (app.seed.FLIGHT_ADDONS.find((addon) => addon.id === id)?.durationMinutes ?? 0), 0);
}

export function packageDuration(app: TestApp, packageId: string): number {
  const pkg = app.seed.SIMULATOR_PACKAGES.find((candidate) => candidate.id === packageId);
  if (!pkg) throw new Error(`Unknown package ${packageId}`);
  return pkg.durationMinutes;
}

/** Collects every key name in a JSON value, at any depth. */
export function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}
