'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Printer } from 'lucide-react';
import { Button, buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';

interface PrintableBoardingPassActionsProps {
  bookHref: string;
  printLabel: string;
  bookLabel: string;
}

/**
 * Action bar rendered below the live printable Boarding Pass on `/r/[code]?view=pass`.
 * Hidden in print/PDF output so saved PDFs contain only the crisp split-card certificate.
 */
export function PrintableBoardingPassActions({
  bookHref,
  printLabel,
  bookLabel,
}: PrintableBoardingPassActionsProps) {
  const { isRTL } = useLanguage();

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
      <Link
        href={bookHref}
        data-ui-control="button"
        data-button-variant="primary"
        className={buttonClassName('primary', 'md')}
      >
        <span>{bookLabel}</span>
        <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
      </Link>
      <Button
        type="button"
        variant="outline"
        size="md"
        onClick={() => window.print()}
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        <span>{printLabel}</span>
      </Button>
    </div>
  );
}
