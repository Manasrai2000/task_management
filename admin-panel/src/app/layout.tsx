import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import { CapacitorBridge } from '@/components/pwa/capacitor-bridge';
import { PwaProvider } from '@/components/pwa/pwa-register';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/providers/auth-provider';
import { DesignSystemProvider } from '@/providers/design-system-provider';
import { LoadingProvider } from '@/providers/loading-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import './globals.css';

const themeInitScript = `
  (function() {
    try {
      var mode = localStorage.getItem('tm_theme_mode') || 'system';
      var isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    } catch (e) {}
  })();
`;

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TaskFlow Workspace',
  description: 'Multi-company task management workspace for desktop and mobile',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TaskFlow',
  },
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#0158ff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground" suppressHydrationWarning>
        <Script id="tm-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <ThemeProvider>
          <PwaProvider>
            <CapacitorBridge />
            <DesignSystemProvider>
              <LoadingProvider>
                <AuthProvider>{children}</AuthProvider>
                <Toaster />
              </LoadingProvider>
            </DesignSystemProvider>
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
