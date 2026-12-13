/**
 * The single mandatory confirmation of the booking checkout (rules clause 15), as pure state rules.
 * Starts unchecked and is mandatory.
 */
type ConsentField = 'rules';

interface ConsentChoices {
  rules: boolean;
}

/** The confirmation still missing, or null when accepted. */
export function firstMissingConsent(choices: ConsentChoices): ConsentField | null {
  return choices.rules ? null : 'rules';
}
