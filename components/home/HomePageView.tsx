'use client';

import React from 'react';
import type { Language } from '@/lib/i18n/languages';
import { HomeCtaRibbon } from './HomeCtaRibbon';
import { HomeFeaturedPackages } from './HomeFeaturedPackages';
import { HomeHero } from './HomeHero';
import { HomeHowItWorks } from './HomeHowItWorks';
import { HomeRouteGate } from './HomeRouteGate';
import { HomeWhyUs } from './HomeWhyUs';
import type { HeroSpotlightNamespaceCopy } from './home-hero-spotlight-specs';

interface HomePageViewProps {
  initialLanguage?: Language;
  initialHeroSpotlightCopy?: HeroSpotlightNamespaceCopy;
}

export function HomePageView({
  initialLanguage,
  initialHeroSpotlightCopy,
}: HomePageViewProps) {
  return (
    <div className="flex-1 flex flex-col">
      <HomeHero
        initialLanguage={initialLanguage}
        initialHeroSpotlightCopy={initialHeroSpotlightCopy}
      />
      <HomeRouteGate />
      <HomeHowItWorks />
      <HomeWhyUs />
      <HomeFeaturedPackages />
      <HomeCtaRibbon />
    </div>
  );
}
