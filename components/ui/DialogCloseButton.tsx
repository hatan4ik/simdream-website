import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DialogCloseButtonProps {
  onClick: () => void;
  label: string;
  className?: string;
}

/** Accessible 44×44 close control shared by native `<dialog>` headers. */
export function DialogCloseButton({ onClick, label, className }: DialogCloseButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'h-11 w-11 inline-flex items-center justify-center shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors',
        className
      )}
    >
      <X className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
