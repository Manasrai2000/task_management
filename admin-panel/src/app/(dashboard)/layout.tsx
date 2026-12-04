'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { SplashScreen } from '@/components/feedback/splash-screen';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { TopBar } from '@/components/layout/top-bar';
import { PushBridge } from '@/components/pwa/push-bridge';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, bootstrapping } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  React.useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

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
      <PushBridge />
      <div className="hidden md:flex">
        <AppSidebar />
      </div>

      {/* Animated mobile drawer (kept mounted for smooth open/close) */}
      <div
        aria-hidden={!mobileNavOpen}
        className={cn(
          'fixed inset-0 z-50 flex transition-opacity duration-200 md:hidden',
          mobileNavOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <div
          className={cn(
            'fixed inset-0 bg-slate-950/35 backdrop-blur-[1px] transition-opacity duration-200',
            mobileNavOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setMobileNavOpen(false)}
        />
        <div
          className={cn(
            'relative z-10 flex h-full max-w-[85vw] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform',
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex h-full bg-card pt-[var(--sa-top)] pb-[var(--sa-bottom)] shadow-xl">
            <AppSidebar onNavigate={() => setMobileNavOpen(false)} />
          </div>
          <button
            type="button"
            tabIndex={mobileNavOpen ? 0 : -1}
            onClick={() => setMobileNavOpen(false)}
            className={cn(
              'm-2 mt-[calc(0.5rem+var(--sa-top))] flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-foreground shadow transition-all duration-200 active:scale-90',
              mobileNavOpen ? 'scale-100 opacity-100 delay-75' : 'scale-75 opacity-0',
            )}
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />
        <main className="flex-1 overflow-y-auto p-2.5 pb-[calc(4.5rem+var(--sa-bottom))] md:p-[var(--ds-pad-page)] md:pb-[var(--ds-pad-page)]">
          <div key={pathname} className="mx-auto max-w-6xl animate-page-enter">
            {children}
          </div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
