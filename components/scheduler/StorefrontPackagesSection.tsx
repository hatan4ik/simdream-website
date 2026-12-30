'use client';

import React from 'react';
import { PackageSelectorStrip, type MissionLockedSummary } from '@/components/scheduler/PackageSelectorStrip';
import { RecreationalScopeNotice } from '@/components/ui/RecreationalScopeNotice';
import type { SchedulerViewModel } from '@/components/scheduler/hooks';
import type { StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { SimulatorPackage } from '@/types';
import type { Language } from '@/lib/i18n/languages';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';

interface StorefrontPackagesSectionProps {
  packagesSectionRef: React.RefObject<HTMLElement | null>;
  selectedDate: string;
  selectedPackage: SimulatorPackage;
  visiblePackages: SchedulerViewModel['packageOptions'];
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onOpenBlueprint: (pkg: SimulatorPackage) => void;
  calendarCopy: StorefrontCalendarCopy;
  whatIncludedBtn: string;
  language: Language;
  isRTL: boolean;
  missionLockedSummary?: MissionLockedSummary | null;
  /** Optional pre-booking scope reminder shown under recreational single-session packages. */
  scopeNotice?: { text: string; linkLabel: string; href: string } | null;
}

/**
 * Express Shop adapter around the shared `PackageSelectorStrip` so All-in-One uses the exact
 * same calm, sans-serif cards, per-card `(i)` info buttons, and single formula/trust footer as
 * the 3-Step Wizard while keeping live per-card slot counts and a balanced 3+2 sidebar layout.
 */
export function StorefrontPackagesSection({
  packagesSectionRef,
  selectedDate,
  selectedPackage,
  visiblePackages,
  onSelectPackage,
  onOpenBlueprint,
  calendarCopy,
  whatIncludedBtn,
  language,
  isRTL,
  missionLockedSummary = null,
  scopeNotice = null,
}: StorefrontPackagesSectionProps) {
  const { step1: stepCopy } = useBookingSchedulerCopyForLanguage(language);

  return (
    <PackageSelectorStrip
      sectionRef={packagesSectionRef}
      options={visiblePackages}
      selectedPackage={selectedPackage}
      selectedDate={selectedDate}
      onSelectPackage={onSelectPackage}
      onOpenBlueprint={onOpenBlueprint}
      language={language}
      isRTL={isRTL}
      copy={stepCopy}
      whatIncludedBtn={whatIncludedBtn}
      missionLockedSummary={missionLockedSummary}
      headingOverride={calendarCopy.selectPackageTitle}
      subtitle={calendarCopy.packagesAvailable(formatCalendarDate(selectedDate, language))}
      cardDataAttr="storefront"
      formatOpenSlots={calendarCopy.slotsOpenToday}
      balancedFiveLayout
      footerSlot={
        scopeNotice ? (
          <RecreationalScopeNotice
            text={scopeNotice.text}
            linkLabel={scopeNotice.linkLabel}
            href={scopeNotice.href}
            isRTL={isRTL}
          />
        ) : undefined
      }
    />
  );
}
