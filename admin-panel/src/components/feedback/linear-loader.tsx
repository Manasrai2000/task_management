'use client';

import { cn } from '@/lib/utils';

interface LinearLoaderProps {
  active?: boolean;
  className?: string;
}

export function LinearLoader({ active = true, className }: LinearLoaderProps) {
  if (!active) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading"
      aria-busy="true"
      className={cn(
        'pointer-events-none fixed inset-x-0 top-[var(--sa-top)] z-50 h-[var(--ds-h-loader)] w-full overflow-hidden bg-primary/15',
        className,
      )}
    >
      <div className="h-full w-1/2 origin-left bg-primary animate-linear-indeterminate" />
    </div>
  );
}
