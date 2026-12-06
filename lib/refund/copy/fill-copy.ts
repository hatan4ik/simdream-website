import { fillTemplate } from '@/lib/utils';

/** Fills `{name}` placeholders. A placeholder without a value is left as written, so a gap shows up in tests. */
export function fillCopy(template: string, values: Record<string, string | number>): string {
  return fillTemplate(template, values);
}
