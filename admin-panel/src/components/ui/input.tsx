import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-[var(--ds-h-input)] w-full rounded-[var(--ds-radius)] border border-input bg-card px-[var(--ds-pad-input-x)] py-1 text-[length:var(--ds-font-size-sm)] text-foreground shadow-2xs transition-colors file:border-0 file:bg-transparent file:text-[length:var(--ds-font-size-sm)] file:font-medium placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
