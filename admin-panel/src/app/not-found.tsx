import Link from 'next/link';
import { BrandLogo } from '@/components/brand/brand-logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-6 pt-[calc(1.5rem+var(--sa-top))] pb-[calc(1.5rem+var(--sa-bottom))] text-center">
      <BrandLogo size="md" subtitle="Workspace" />
      <div className="space-y-1">
        <h1 className="text-base font-semibold tracking-tight">Page not found</h1>
        <p className="text-xs text-muted-foreground">
          The page you requested does not exist or has moved.
        </p>
      </div>
      <Button asChild size="sm">
        <Link href="/">Back to Workspace</Link>
      </Button>
    </div>
  );
}
