'use client';

import React from 'react';
import { getWorldTourQuickJumpLabels } from '@/lib/data/world-tour-nav-label';
import type { Language } from '@/lib/i18n/languages';

interface ExperiencesCategoryOption {
  readonly id: string;
  readonly label: string;
}

interface ExperiencesCategoryBarProps {
  language: Language;
  categories: readonly ExperiencesCategoryOption[];
  selectedCategory: string;
  showQuickJump: boolean;
  onSelectCategory: (id: string) => void;
}

export function ExperiencesCategoryBar({
  language,
  categories,
  selectedCategory,
  showQuickJump,
  onSelectCategory,
}: ExperiencesCategoryBarProps) {
  const quickJump = getWorldTourQuickJumpLabels(language);

  return (
    <div className="space-y-3 border-b border-slate-800 pb-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-experiences-category={cat.id}
            aria-pressed={selectedCategory === cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[44px] touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              selectedCategory === cat.id
                ? 'bg-sky-700 text-white'
                : 'bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
      {showQuickJump && (
        <nav
          aria-label={quickJump.worldTour}
          data-experiences-quick-jump
          className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs"
        >
          <a
            href="#world-routes"
            className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-full border border-slate-800 bg-slate-950/70 text-slate-300 hover:text-white hover:border-sky-500/40 transition-colors"
          >
            {quickJump.worldRoutes}
          </a>
          <a
            href="#world-tour-80"
            className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-400 hover:text-white hover:border-sky-400 transition-colors font-medium"
          >
            {quickJump.worldTour}
          </a>
          <a
            href="#world-tour-fundraising"
            className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-full border border-slate-800 bg-slate-950/70 text-slate-300 hover:text-white hover:border-emerald-500/40 transition-colors"
          >
            {quickJump.charityRelay}
          </a>
        </nav>
      )}
    </div>
  );
}
