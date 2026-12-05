export interface VerifiedMemberIdentity {
  id: string;
  contactId?: string;
  email: string;
  emailVerified: boolean;
  fullName?: string;
  provider?: 'wix';
}

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}
