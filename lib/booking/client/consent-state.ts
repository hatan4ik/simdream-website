/**
 * The two separate confirmations of the booking checkout (rules clause 15), as pure state rules.
 * Both start unchecked and both are mandatory; one never implies the other.
 */
export type ConsentField = 'rules' | 'media';

export interface ConsentChoices {
  rules: boolean;
  media: boolean;
}

/** The first confirmation still missing, in the order they appear on the page. */
export function firstMissingConsent(choices: ConsentChoices): ConsentField | null {
  if (!choices.rules) return 'rules';
  if (!choices.media) return 'media';
  return null;
}
