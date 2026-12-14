import { Badge } from '@/components/ui/badge';
import type { LeadStatus } from '@/types/api';

const STATUS_STYLE: Record<
  LeadStatus,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive' }
> = {
  NEW: { label: 'New', variant: 'default' },
  CONTACTED: { label: 'Contacted', variant: 'secondary' },
  QUALIFIED: { label: 'Qualified', variant: 'warning' },
  PROPOSAL: { label: 'Proposal', variant: 'outline' },
  WON: { label: 'Won', variant: 'success' },
  LOST: { label: 'Lost', variant: 'destructive' },
  ARCHIVED: { label: 'Archived', variant: 'outline' },
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const cfg = STATUS_STYLE[status] ?? { label: status, variant: 'outline' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
