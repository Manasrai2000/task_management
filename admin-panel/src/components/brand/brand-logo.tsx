import * as React from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: 22,
  md: 28,
  lg: 42,
};

export function BrandLogo({
  size = 'sm',
  showText = true,
  subtitle,
  className,
}: BrandLogoProps) {
  const px = SIZE_MAP[size];

  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="TaskFlow logo"
        width={px}
        height={px}
        className="rounded-[var(--ds-radius-logo)] shrink-0 shadow-2xs"
      />
      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-semibold tracking-tight text-foreground',
              size === 'lg' ? 'text-sm' : 'text-xs',
            )}
          >
            TaskFlow
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[10px] text-muted-foreground">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
}
