import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { CapacitorBridge } from '@/components/pwa/capacitor-bridge';
import { PwaProvider } from '@/components/pwa/pwa-register';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/providers/auth-provider';
import { DesignSystemProvider } from '@/providers/design-system-provider';
import { LoadingProvider } from '@/providers/loading-provider';
import './globals.css';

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
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <PwaProvider>
          <CapacitorBridge />
          <DesignSystemProvider>
            <LoadingProvider>
              <AuthProvider>{children}</AuthProvider>
              <Toaster />
            </LoadingProvider>
          </DesignSystemProvider>
        </PwaProvider>
      </body>
    </html>
  );
}
