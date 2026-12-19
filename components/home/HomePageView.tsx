'use client';

import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import { HomeCtaRibbon } from './HomeCtaRibbon';
import { HomeFeaturedPackages } from './HomeFeaturedPackages';
import { HomeHero } from './HomeHero';
import { HomeHowItWorks } from './HomeHowItWorks';
import { HomeRouteGate } from './HomeRouteGate';
import { HomeWhyUs } from './HomeWhyUs';
import type { WorldTrioModalCopy } from '@/components/experiences/world-trio-modal-he';
import type { HeroSpotlightNamespaceCopy } from './home-hero-spotlight-specs';
import type { HomeReadoutsNamespaceCopy } from './home-readouts-he';

interface HomePageViewProps {
  initialLanguage?: Language;
  initialHeroSpotlightCopy?: HeroSpotlightNamespaceCopy;
  initialHomeReadoutsCopy?: HomeReadoutsNamespaceCopy;
  initialWorldTrioModalCopy?: WorldTrioModalCopy;
}

export function HomePageView({
  initialLanguage,
  initialHeroSpotlightCopy,
  initialHomeReadoutsCopy,
  initialWorldTrioModalCopy,
}: HomePageViewProps) {
  return (
    <div className="flex-1 flex flex-col">
      <HomeHero
        initialLanguage={initialLanguage}
        initialHeroSpotlightCopy={initialHeroSpotlightCopy}
        initialHomeReadoutsCopy={initialHomeReadoutsCopy}
      />
      <HomeRouteGate
        initialLanguage={initialLanguage}
        initialHomeReadoutsCopy={initialHomeReadoutsCopy}
      />
      <HomeHowItWorks
        initialLanguage={initialLanguage}
        initialHomeReadoutsCopy={initialHomeReadoutsCopy}
      />
      <HomeWhyUs />
      <HomeFeaturedPackages
        initialLanguage={initialLanguage}
        initialWorldTrioModalCopy={initialWorldTrioModalCopy}
      />
      <HomeCtaRibbon />
    </div>
  );
}
