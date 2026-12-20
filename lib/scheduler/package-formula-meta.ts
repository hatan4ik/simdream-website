import type { SimulatorPackage } from '@/types';

export type PackageFormulaKey = 'training' | 'fear_of_flying' | '30' | '45' | '60' | '90' | '120' | 'default';

export interface PackageFormulaBadge {
  text: string;
  cls: string;
}

const PACKAGE_FORMULA_CLASSES: Record<PackageFormulaKey, string> = {
  training: 'bg-sky-500/15 text-sky-300 border-sky-500/30 font-bold',
  fear_of_flying: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 font-bold',
  30: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  45: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  60: 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold',
  90: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold',
  120: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold',
  default: 'bg-slate-800 text-slate-300 border-slate-700',
};

function formulaKeyFor(durationMinutes: number, category: SimulatorPackage['category']): PackageFormulaKey {
  if (category === 'training') return 'training';
  if (category === 'fear_of_flying') return 'fear_of_flying';
  if (durationMinutes === 30 || durationMinutes === 45 || durationMinutes === 60 || durationMinutes === 90 || durationMinutes === 120) {
    return String(durationMinutes) as Extract<PackageFormulaKey, '30' | '45' | '60' | '90' | '120'>;
  }
  return 'default';
}

export function resolvePackageFormulaBadge(
  durationMinutes: number,
  category: SimulatorPackage['category'],
  copy: Record<PackageFormulaKey, string>
): PackageFormulaBadge {
  const key = formulaKeyFor(durationMinutes, category);
  const text = key === 'default' ? `${copy.default} (${durationMinutes}m)` : copy[key];
  return { text, cls: PACKAGE_FORMULA_CLASSES[key] };
}
