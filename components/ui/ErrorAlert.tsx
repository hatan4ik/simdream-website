import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ErrorAlertProps {
  id?: string;
  children: ReactNode;
  className?: string;
  live?: 'assertive' | 'polite';
  icon?: boolean;
  iconClassName?: string;
}

/** Shared accessible error alert banner used across forms, checkout, and dashboard views. */
export function ErrorAlert({
  id,
  children,
  className,
  live,
  icon = true,
  iconClassName,
}: ErrorAlertProps) {
  return (
    <div
      id={id}
      role="alert"
      aria-live={live}
      className={cn(
        'flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-sm text-red-300',
        className
      )}
    >
      {icon && (
        <AlertCircle
          className={cn('mt-0.5 h-4 w-4 shrink-0', iconClassName)}
          aria-hidden="true"
        />
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
