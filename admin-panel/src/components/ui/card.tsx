import * as React from 'react';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

function Card({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-[var(--ds-radius-lg)] border border-border bg-card text-card-foreground shadow-2xs transition-[border-color,box-shadow,transform] duration-150',
        interactive && 'cursor-pointer hover:border-primary/40 hover:shadow-sm active:scale-[0.99]',
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-col gap-0.5 px-3 py-2.5 sm:px-[var(--ds-pad-card-x)] sm:py-[var(--ds-pad-card-y)]',
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'text-[length:var(--ds-font-size-md)] font-semibold leading-tight tracking-tight',
        className,
      )}
      {...props}
    />
  );
}

function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        'text-[length:var(--ds-font-size-xs)] text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'px-3 pb-2.5 pt-0 sm:px-[var(--ds-pad-card-x)] sm:pb-[var(--ds-pad-card-y)]',
        className,
      )}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex items-center px-3 pb-2.5 pt-0 sm:px-[var(--ds-pad-card-x)] sm:pb-[var(--ds-pad-card-y)]',
        className,
      )}
      {...props}
    />
  );
}

export type StatCardTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

const STAT_TONE_STYLES: Record<
  StatCardTone,
  { badge: string; value: string }
> = {
  default: {
    badge: 'bg-muted text-muted-foreground',
    value: 'text-foreground',
  },
  primary: {
    badge: 'bg-primary/10 text-primary',
    value: 'text-primary',
  },
  success: {
    badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    value: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    value: 'text-amber-600 dark:text-amber-400',
  },
  danger: {
    badge: 'bg-red-500/12 text-red-600 dark:text-red-400',
    value: 'text-red-600 dark:text-red-400',
  },
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: StatCardTone;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

/** Compact KPI card with semantic Lucide icon pill and optional subtle hint. */
function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  onClick,
  active = false,
  className,
}: StatCardProps) {
  const toneStyle = STAT_TONE_STYLES[tone];

  return (
    <Card
      interactive={Boolean(onClick)}
      onClick={onClick}
      className={cn(active && 'border-primary ring-1 ring-primary/25', className)}
    >
      <div className="flex items-start justify-between gap-2 px-3 py-2.5 sm:px-[var(--ds-pad-card-x)] sm:py-[var(--ds-pad-card-y)]">
        <div className="min-w-0">
          <p className="truncate text-[length:var(--ds-font-size-xs)] font-medium text-muted-foreground">
            {label}
          </p>
          <p className={cn('mt-0.5 text-lg font-semibold leading-tight', toneStyle.value)}>
            {value}
          </p>
          {hint && (
            <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>
          )}
        </div>
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-[var(--ds-radius)]',
            toneStyle.badge,
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
    </Card>
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
  StatCard,
};
