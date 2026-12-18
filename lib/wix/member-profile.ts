import type { UserProfile } from '@/types';

/**
 * Safe, shared projection of Wix's current-member response.
 *
 * A Wix member ID establishes browser identity. An email is valuable for
 * purchase matching, but a Google-linked member can expose it through the
 * contact record instead of `loginEmail`, so the UI must not mistake a member
 * with a missing display email for an anonymous visitor.
 */
interface WixMemberProfile {
  id: string;
  contactId?: string;
  email?: string;
  emailVerified: boolean;
  fullName?: string;
  phone?: string;
  createdAt?: string;
}

interface WixMemberValue {
  _id?: unknown;
  id?: unknown;
  contactId?: unknown;
  loginEmail?: unknown;
  loginEmailVerified?: unknown;
  profile?: { nickname?: unknown; firstName?: unknown; lastName?: unknown };
  contact?: {
    firstName?: unknown;
    lastName?: unknown;
    phones?: unknown;
    emails?: unknown;
  };
  _createdDate?: unknown;
  createdDate?: unknown;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function firstString(value: unknown): string | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map(stringValue).find((item): item is string => item !== undefined);
}

function dateValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString();
  return undefined;
}

/**
 * Converts only data returned by Wix's authenticated current-member APIs.
 * It deliberately returns `null` only when the immutable member ID is absent.
 */
export function readWixMemberProfile(member: unknown): WixMemberProfile | null {
  if (!member || typeof member !== 'object') return null;
  const value = member as WixMemberValue;
  const id = stringValue(value._id) ?? stringValue(value.id);
  if (!id) return null;

  const loginEmail = stringValue(value.loginEmail);
  const email = loginEmail ?? firstString(value.contact?.emails);
  const firstName = stringValue(value.profile?.firstName) ?? stringValue(value.contact?.firstName);
  const lastName = stringValue(value.profile?.lastName) ?? stringValue(value.contact?.lastName);
  const nickname = stringValue(value.profile?.nickname);
  const contactFullName = [firstName, lastName].filter(Boolean).join(' ') || undefined;
  const fullName = (firstName && lastName ? contactFullName : undefined) ?? nickname ?? contactFullName;

  const contactId = stringValue(value.contactId);
  return {
    id,
    ...(contactId ? { contactId } : {}),
    email,
    emailVerified: Boolean(loginEmail) && value.loginEmailVerified === true,
    fullName,
    phone: firstString(value.contact?.phones),
    createdAt: dateValue(value._createdDate) ?? dateValue(value.createdDate),
  };
}

/**
 * Converts only verified data returned by Wix's authenticated `getCurrentMember`
 * call; query-string or client-provided profile data never establishes a user.
 */
export function userProfileFromWixMember(member: unknown): UserProfile | null {
  const wixMember = readWixMemberProfile(member);
  if (!wixMember) return null;
  const email = wixMember.email || '';
  return {
    id: wixMember.id,
    email,
    fullName: wixMember.fullName || email.split('@')[0],
    phone: wixMember.phone,
    role: 'user',
    totalHours: 0,
    totalFlights: 0,
    createdAt: wixMember.createdAt || new Date().toISOString(),
  };
}
