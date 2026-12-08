import React from 'react';
import { RefundRequestView } from '@/components/refund/RefundRequestView';
import { refundCopyFor } from '@/lib/refund/copy';
import { resolveRequestLanguage } from '@/lib/seo/request-locale';

export default async function RefundPage() {
  const initialLanguage = await resolveRequestLanguage();
  const initialCopy = refundCopyFor(initialLanguage);

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <RefundRequestView
        initialLanguage={initialLanguage}
        initialCopy={initialCopy}
        includeHeader
      />
    </div>
  );
}
