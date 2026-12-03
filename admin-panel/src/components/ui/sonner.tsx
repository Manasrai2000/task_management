'use client';

import { Toaster as Sonner } from 'sonner';
import { useTheme } from '@/providers/theme-provider';

export function Toaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      mobileOffset={{ bottom: 'calc(4.75rem + var(--sa-bottom, 0px))', top: 'calc(1rem + var(--sa-top, 0px))' }}
      toastOptions={{
        className:
          'border border-border bg-card text-foreground text-xs py-2 px-3 shadow-md rounded-md',
      }}
    />
  );
}
