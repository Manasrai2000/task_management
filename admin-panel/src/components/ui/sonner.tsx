'use client';

import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      toastOptions={{
        className:
          'border border-border bg-card text-foreground text-xs py-2 px-3 shadow-md rounded-md',
      }}
    />
  );
}
