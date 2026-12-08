import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'sky' | 'emerald' | 'amber' | 'red' | 'slate' | 'orange';
  className?: string;
}

export function Badge({ children, variant = 'sky', className }: BadgeProps) {
  const variants = {
    sky: 'bg-sky-500/10 text-sky-400 border border-sky-500/30',
    emerald: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
    amber: 'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    red: 'bg-red-500/10 text-red-400 border border-red-500/30',
    slate: 'bg-slate-800 text-slate-300 border border-slate-700',
    orange: 'bg-orange-500/10 text-orange-400 border border-orange-500/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs leading-snug font-semibold tracking-wide rtl:tracking-normal uppercase',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

