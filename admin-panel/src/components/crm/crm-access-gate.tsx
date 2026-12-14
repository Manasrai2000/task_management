'use client';

import { ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function CrmAccessGate({ moduleName = 'LeadFlow CRM' }: { moduleName?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldAlert className="size-4 text-amber-500" />
          CRM Access Not Enabled
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">
        Your account does not currently have permission to access {moduleName}. Ask your Super Admin or authorized CRM Admin to grant CRM permissions on your account.
      </CardContent>
    </Card>
  );
}
