'use client';

import * as React from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';

interface PreviewRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  data: {
    name: string;
    email?: string;
    phone?: string;
    companyName?: string;
    source?: string;
    status?: string;
    value?: number;
    currency?: string;
  };
}

interface PreviewResponse {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: PreviewRow[];
}

export function LeadBulkUploadDialog({
  open,
  onOpenChange,
  companyId,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onImported: () => Promise<void> | void;
}) {
  const [preview, setPreview] = React.useState<PreviewResponse | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [importing, setImporting] = React.useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = authStorage.getAccessToken();
      const res = await fetch(
        `${API_BASE_URL}/companies/${companyId}/leads/bulk/preview`,
        {
          method: 'POST',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'x-company-id': companyId,
          },
          body: formData,
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message ?? 'Failed to parse spreadsheet');
      }
      const data = (await res.json()) as PreviewResponse;
      setPreview(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleImport() {
    if (!preview) return;
    const validRows = preview.rows.filter((r) => r.valid).map((r) => r.data);
    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }
    setImporting(true);
    try {
      const res = await apiRequest<{ importedCount: number }>(
        `/companies/${companyId}/leads/bulk/import`,
        {
          method: 'POST',
          body: JSON.stringify({ rows: validRows }),
        },
      );
      toast.success(`Imported ${res.importedCount} leads`);
      setPreview(null);
      await onImported();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPreview(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="size-4 text-primary" />
            Bulk Import Leads (.xlsx / .csv)
          </DialogTitle>
          <DialogDescription>
            Supported columns: <code>name</code> (required), <code>email</code>, <code>phone</code>, <code>company</code>, <code>source</code>, <code>status</code>, <code>value</code>, <code>currency</code>, <code>country</code>, <code>state</code>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelect}
            disabled={uploading || importing}
            className="block w-full text-xs file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-medium"
          />

          {uploading && (
            <div className="py-4 text-center text-xs text-muted-foreground">
              Parsing spreadsheet...
            </div>
          )}

          {preview && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="outline">Total: {preview.totalRows}</Badge>
                <Badge variant="success">Valid: {preview.validCount}</Badge>
                {preview.errorCount > 0 && (
                  <Badge variant="destructive">Errors: {preview.errorCount}</Badge>
                )}
              </div>

              <div className="max-h-72 overflow-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.rows.slice(0, 50).map((r) => (
                      <TableRow key={r.rowNumber}>
                        <TableCell className="font-mono text-[11px]">
                          #{r.rowNumber}
                        </TableCell>
                        <TableCell className="font-medium">
                          {r.data.name || '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.data.email || '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.data.companyName || '—'}
                        </TableCell>
                        <TableCell>
                          {r.valid ? (
                            <Badge variant="success">Ready</Badge>
                          ) : (
                            <span className="text-[11px] text-destructive">
                              {r.errors.join(', ')}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={importing}
          >
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={!preview || preview.validCount === 0 || importing}
          >
            {importing
              ? 'Importing...'
              : `Import ${preview?.validCount ?? 0} Valid Leads`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
