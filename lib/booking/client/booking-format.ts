import { fillTemplate } from '@/lib/utils';

/** Fills `{name}` placeholders in a localized booking template; unknown placeholders stay visible. */
export function formatBookingTemplate(template: string, values: Record<string, string | number>): string {
  return fillTemplate(template, values);
}
