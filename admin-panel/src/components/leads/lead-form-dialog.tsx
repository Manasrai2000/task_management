'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiRequest } from '@/lib/api-client';
import type {
  CompanyMembershipItem,
  CrmEventItem,
  LeadItem,
  LeadSource,
  LeadStatus,
} from '@/types/api';

const NONE_VALUE = '__none__';

export function LeadFormDialog({
  open,
  onOpenChange,
  companyId,
  lead,
  members,
  events,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  lead?: LeadItem | null;
  members: CompanyMembershipItem[];
  events: CrmEventItem[];
  onSaved: () => Promise<void> | void;
}) {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [countryCode, setCountryCode] = React.useState('+91');
  const [country, setCountry] = React.useState('');
  const [state, setState] = React.useState('');
  const [companyName, setCompanyName] = React.useState('');
  const [eventId, setEventId] = React.useState(NONE_VALUE);
  const [eventName, setEventName] = React.useState('');
  const [source, setSource] = React.useState<LeadSource>('WEB');
  const [status, setStatus] = React.useState<LeadStatus>('NEW');
  const [value, setValue] = React.useState('');
  const [currency, setCurrency] = React.useState('INR');
  const [ownerMembershipId, setOwnerMembershipId] = React.useState(NONE_VALUE);
  const [altName, setAltName] = React.useState('');
  const [altEmail, setAltEmail] = React.useState('');
  const [altPhone, setAltPhone] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (lead) {
      setName(lead.name);
      setEmail(lead.email ?? '');
      setPhone(lead.phone ?? '');
      setCountryCode(lead.countryCode ?? '+91');
      setCountry(lead.country ?? '');
      setState(lead.state ?? '');
      setCompanyName(lead.companyName ?? '');
      setEventId(lead.eventId ?? NONE_VALUE);
      setEventName(lead.eventName ?? '');
      setSource(lead.source);
      setStatus(lead.status);
      setValue(lead.value !== null && lead.value !== undefined ? String(lead.value) : '');
      setCurrency(lead.currency ?? 'INR');
      setOwnerMembershipId(lead.ownerMembershipId ?? NONE_VALUE);
      setAltName(lead.alternativeContact?.name ?? '');
      setAltEmail(lead.alternativeContact?.email ?? '');
      setAltPhone(lead.alternativeContact?.phone ?? '');
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setCountryCode('+91');
      setCountry('');
      setState('');
      setCompanyName('');
      setEventId(NONE_VALUE);
      setEventName('');
      setSource('WEB');
      setStatus('NEW');
      setValue('');
      setCurrency('INR');
      setOwnerMembershipId(NONE_VALUE);
      setAltName('');
      setAltEmail('');
      setAltPhone('');
    }
  }, [open, lead]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        countryCode: countryCode.trim() || undefined,
        country: country.trim() || undefined,
        state: state.trim() || undefined,
        companyName: companyName.trim() || undefined,
        eventId: eventId !== NONE_VALUE ? eventId : undefined,
        eventName: eventName.trim() || undefined,
        source,
        status,
        value: value.trim() ? Number(value) : undefined,
        currency: currency.trim().toUpperCase() || 'INR',
        ...(!lead && ownerMembershipId !== NONE_VALUE ? { ownerMembershipId } : {}),
        ...(altName.trim() || altEmail.trim() || altPhone.trim()
          ? {
              alternativeContact: {
                name: altName.trim() || undefined,
                email: altEmail.trim() || undefined,
                phone: altPhone.trim() || undefined,
              },
            }
          : {}),
      };

      if (lead) {
        await apiRequest(`/companies/${companyId}/leads/${lead.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`Updated lead "${name}"`);
      } else {
        await apiRequest(`/companies/${companyId}/leads`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Created lead "${name}"`);
      }
      await onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save lead');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{lead ? 'Edit Lead' : 'New Lead'}</DialogTitle>
          <DialogDescription>
            Capture prospect contact, deal value, source, and assignment details.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="lead-name">Full Name *</Label>
              <Input
                id="lead-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-company">Company</Label>
              <Input
                id="lead-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Tech Pvt Ltd"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-email">Email</Label>
              <Input
                id="lead-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@acme.in"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="lead-cc">Code</Label>
                <Input
                  id="lead-cc"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label htmlFor="lead-phone">Phone</Label>
                <Input
                  id="lead-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-country">Country</Label>
              <Input
                id="lead-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-state">State</Label>
              <Input
                id="lead-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="Maharashtra"
              />
            </div>
            <div className="space-y-1">
              <Label>Source</Label>
              <Select value={source} onValueChange={(v) => setSource(v as LeadSource)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEB">Web</SelectItem>
                  <SelectItem value="REFERRAL">Referral</SelectItem>
                  <SelectItem value="EVENT">Event</SelectItem>
                  <SelectItem value="OUTBOUND">Outbound</SelectItem>
                  <SelectItem value="ADS">Ads</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as LeadStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW">New</SelectItem>
                  <SelectItem value="CONTACTED">Contacted</SelectItem>
                  <SelectItem value="QUALIFIED">Qualified</SelectItem>
                  <SelectItem value="PROPOSAL">Proposal</SelectItem>
                  <SelectItem value="WON">Won</SelectItem>
                  <SelectItem value="LOST">Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="lead-currency">Currency</Label>
                <Input
                  id="lead-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label htmlFor="lead-value">Deal Value</Label>
                <Input
                  id="lead-value"
                  type="number"
                  min={0}
                  step="0.01"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="50000"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Linked Event</Label>
              <Select value={eventId} onValueChange={setEventId}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional event" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_VALUE}>None</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {!lead && (
              <div className="space-y-1">
                <Label>Primary Owner</Label>
                <Select value={ownerMembershipId} onValueChange={setOwnerMembershipId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Default / Auto-assign" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>Default / Auto-assign</SelectItem>
                    {members
                      .filter((m) => m.status === 'ACTIVE')
                      .map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.user.fullName}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="lead-event-name">Event Tag (if external)</Label>
              <Input
                id="lead-event-name"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="SaaS Summit 2026"
              />
            </div>
          </div>

          <div className="rounded-[var(--ds-radius-card)] border border-border p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Alternative Contact (Optional)
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                placeholder="Name"
                value={altName}
                onChange={(e) => setAltName(e.target.value)}
              />
              <Input
                placeholder="Email"
                value={altEmail}
                onChange={(e) => setAltEmail(e.target.value)}
              />
              <Input
                placeholder="Phone"
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : lead ? 'Save Changes' : 'Create Lead'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
