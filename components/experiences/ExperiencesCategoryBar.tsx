'use client';

import React from 'react';
import { Globe, HeartHandshake, Layers, LayoutGrid, Plane, type LucideIcon } from 'lucide-react';

interface ExperiencesCategoryOption {
  readonly id: string;
  readonly label: string;
  readonly subtitle?: string;
}

interface ExperiencesCategoryBarProps {
  categories: readonly ExperiencesCategoryOption[];
  selectedCategory: string;
  ariaLabel: string;
  onSelectCategory: (id: string) => void;
}

const CATEGORY_ICONS: Readonly<Record<string, LucideIcon>> = {
  all: LayoutGrid,
  recreational: Plane,
  'world-tour': Globe,
  subscriptions: Layers,
  fear_of_flying: HeartHandshake,
};

export function ExperiencesCategoryBar({
  categories,
  selectedCategory,
  ariaLabel,
  onSelectCategory,
}: ExperiencesCategoryBarProps) {
  return (
    <nav aria-label={ariaLabel} className="border-b border-slate-800 pb-3">
      <div
        data-experiences-category-bar
        className="sd-scroll-tabs"
      >
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id] ?? LayoutGrid;
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              data-experiences-category={cat.id}
              aria-pressed={isSelected}
              onClick={(event) => {
                onSelectCategory(cat.id);
                const btn = event?.currentTarget;
                const strip = btn?.parentElement;
                if (strip && strip.scrollWidth > strip.clientWidth) {
                  btn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
                }
              }}
              className="sd-discovery-tab shrink-0 snap-start min-h-[56px] min-w-[152px] lg:min-w-0 px-3.5 py-2.5 text-start flex flex-col justify-center gap-0.5 touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <span className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold leading-tight whitespace-nowrap">
                <Icon
                  data-tab-icon
                  className="w-3.5 h-3.5 shrink-0 text-sky-400"
                  aria-hidden="true"
                />
                <span>{cat.label}</span>
              </span>
              {cat.subtitle && (
                <span
                  data-tab-subtitle
                  className="text-xs leading-tight whitespace-nowrap text-slate-400 tabular-nums"
                >
                  {cat.subtitle}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
