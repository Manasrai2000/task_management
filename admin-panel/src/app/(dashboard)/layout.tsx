'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { SplashScreen } from '@/components/feedback/splash-screen';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { TopBar } from '@/components/layout/top-bar';
import { useAuth } from '@/providers/auth-provider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, bootstrapping } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  React.useEffect(() => {
    if (!bootstrapping && !user) {
      router.replace('/login');
    }
  }, [bootstrapping, user, router]);

  if (bootstrapping || !user) {
    return <SplashScreen label="Redirecting..." />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <div className="hidden md:flex">
        <AppSidebar />
      </div>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex h-full max-w-[85vw]">
            <div className="flex h-full bg-card pt-[var(--sa-top)] pb-[var(--sa-bottom)]">
              <AppSidebar onNavigate={() => setMobileNavOpen(false)} />
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="m-2 mt-[calc(0.5rem+var(--sa-top))] flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-foreground shadow"
              aria-label="Close menu"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />
        <main className="flex-1 overflow-y-auto p-3 pb-[calc(4.75rem+var(--sa-bottom))] md:p-[var(--ds-pad-page)] md:pb-[var(--ds-pad-page)]">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
