'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { LinearLoader } from '@/components/feedback/linear-loader';
import { loadingBus } from '@/lib/loading-bus';

interface LoadingContextValue {
  isLoading: boolean;
  startNavigation: () => void;
}

const LoadingContext = React.createContext<LoadingContextValue>({
  isLoading: false,
  startNavigation: () => {},
});

export function LoadingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [apiPending, setApiPending] = React.useState(0);
  const [navPending, setNavPending] = React.useState(false);

  React.useEffect(() => {
    return loadingBus.subscribe((count) => setApiPending(count));
  }, []);

  // Clear navigation progress bar once Next.js completes route change
  React.useEffect(() => {
    setNavPending(false);
  }, [pathname]);

  const startNavigation = React.useCallback(() => {
    setNavPending(true);
  }, []);

  const isLoading = apiPending > 0 || navPending;

  return (
    <LoadingContext.Provider value={{ isLoading, startNavigation }}>
      <LinearLoader active={isLoading} />
      {children}
    </LoadingContext.Provider>
  );
}

export function useGlobalLoading() {
  return React.useContext(LoadingContext);
}
