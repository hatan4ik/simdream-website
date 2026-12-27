import React from 'react';
import { MediaReleaseFormView } from '@/components/media-release';

export default function MediaReleasePage() {
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <MediaReleaseFormView />
    </div>
  );
}
