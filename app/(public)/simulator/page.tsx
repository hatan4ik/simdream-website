import { redirect } from 'next/navigation';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function SimulatorPage() {
  const lang = await resolveRequestLanguage();
  redirect(localizeInternalHref('/pro', lang));
}
