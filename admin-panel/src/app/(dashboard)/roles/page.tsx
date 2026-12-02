'use client';

import * as React from 'react';
import { Check, Minus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/auth-provider';
import { PermissionsMatrixResponse } from '@/types/api';

function CellMark({ value }: { value: boolean | string }) {
  if (value === true) {
    return (
      <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Check className="size-3" />
      </span>
    );
  }
  if (value === false) {
    return <Minus className="size-3 text-muted-foreground/60" />;
  }
  return (
    <Badge variant="warning" className="capitalize">
      {value}
    </Badge>
  );
}

export default function RolesMatrixPage() {
  const { user } = useAuth();
  const [matrix, setMatrix] = React.useState<PermissionsMatrixResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!user?.isSuperAdmin) {
      setLoading(false);
      return;
    }
    apiRequest<PermissionsMatrixResponse>('/roles/permissions-matrix')
      .then(setMatrix)
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : 'Failed to load matrix'),
      )
      .finally(() => setLoading(false));
  }, [user?.isSuperAdmin]);

  if (!user?.isSuperAdmin) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-xs text-muted-foreground">
          Roles &amp; Permissions Matrix is restricted to Super Admins.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-[15px] font-semibold tracking-tight">Roles & Permissions Matrix</h1>
        <p className="text-[11px] text-muted-foreground">
          Platform, company, project, and contextual capabilities enforced by the backend RBAC policy layer.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Capability</TableHead>
                  <TableHead>Super Admin</TableHead>
                  <TableHead>Company Admin</TableHead>
                  <TableHead>Project Owner</TableHead>
                  <TableHead>Employee</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matrix?.capabilities.map((row) => (
                  <TableRow key={row.capability}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{row.description}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {row.capability}
                          {row.notes ? ` · ${row.notes}` : ''}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <CellMark value={row.superAdmin} />
                    </TableCell>
                    <TableCell>
                      <CellMark value={row.companyAdmin} />
                    </TableCell>
                    <TableCell>
                      <CellMark value={row.projectOwner} />
                    </TableCell>
                    <TableCell>
                      <CellMark value={row.employee} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
