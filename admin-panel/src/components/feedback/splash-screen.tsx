'use client';

import { BrandLogo } from '@/components/brand/brand-logo';

interface SplashScreenProps {
  label?: string;
}

export function SplashScreen({ label = 'Checking session...' }: SplashScreenProps) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-4">
      <div className="flex w-full max-w-[200px] flex-col items-center gap-3">
        <BrandLogo size="lg" showText={false} />
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-xs font-semibold tracking-tight text-foreground">
            TaskFlow Admin
          </span>
          <span className="text-[11px] text-muted-foreground">{label}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Initializing application"
          className="h-[var(--ds-h-loader)] w-32 overflow-hidden rounded-full bg-primary/15"
        >
          <div className="h-full w-1/2 origin-left rounded-full bg-primary animate-linear-indeterminate" />
        </div>
      </div>
    </div>
  );
}
