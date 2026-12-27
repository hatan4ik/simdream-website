import type { Language } from '@/lib/i18n/languages';
import type { MediaReleasePageCopy } from './copy-he';
import { MEDIA_RELEASE_COPY_SECONDARY } from './copy-secondary';
import { MEDIA_RELEASE_COPY_PRIMARY } from './copy-primary';

export const MEDIA_RELEASE_COPY: Readonly<Record<Language, MediaReleasePageCopy>> = {
  ...MEDIA_RELEASE_COPY_PRIMARY,
  ...MEDIA_RELEASE_COPY_SECONDARY,
};
