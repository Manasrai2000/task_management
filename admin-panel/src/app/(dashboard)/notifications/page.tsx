'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Bell, BellRing, CheckCheck, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api-client';
import {
  getWebPushPermissionState,
  resolveNotificationRoute,
  subscribeWebPush,
} from '@/lib/push-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  NotificationItem,
  NotificationsListResponse,
  TriggerDailySummaryResponse,
} from '@/types/api';

export default function NotificationsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;
  const companyName = user?.activeCompany?.companyName ?? 'Company';
  const isAdminOrSuper =
    Boolean(user?.isSuperAdmin) || user?.activeCompany?.role === 'COMPANY_ADMIN';

  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [data, setData] = React.useState<NotificationsListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [sendingDigest, setSendingDigest] = React.useState(false);
  const [showEnableWebPush, setShowEnableWebPush] = React.useState(false);
  const [enablingPush, setEnablingPush] = React.useState(false);

  React.useEffect(() => {
    void getWebPushPermissionState().then((s) => {
      setShowEnableWebPush(s.supported && !s.subscribed && s.permission !== 'denied');
    });
  }, []);

  const loadNotifications = React.useCallback(async () => {
    if (!companyId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<NotificationsListResponse>(
        `/companies/${companyId}/notifications?limit=100&unreadOnly=${unreadOnly}`,
      );
      setData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [companyId, unreadOnly]);

  React.useEffect(() => {
    void loadNotifications();
    const handleRefresh = () => {
      void loadNotifications();
    };
    window.addEventListener('taskflow:refresh-notifications', handleRefresh);
    return () => {
      window.removeEventListener('taskflow:refresh-notifications', handleRefresh);
    };
  }, [loadNotifications]);

  async function handleOpenNotification(item: NotificationItem) {
    if (!companyId) return;
    if (!item.isRead) {
      try {
        await apiRequest(`/companies/${companyId}/notifications/${item.id}/read`, {
          method: 'PATCH',
        });
      } catch {
        // Ignore read error before navigation
      }
    }
    router.push(resolveNotificationRoute(item));
  }

  async function handleMarkAllRead() {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/notifications/read-all`, {
        method: 'POST',
      });
      toast.success('All notifications marked as read');
      await loadNotifications();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to mark all as read');
    }
  }

  async function handleTriggerDailySummary() {
    if (!companyId) return;
    setSendingDigest(true);
    try {
      const res = await apiRequest<TriggerDailySummaryResponse>(
        `/companies/${companyId}/notifications/daily-summary/trigger`,
        { method: 'POST' },
      );
      toast.success(`Daily Task Summary sent to ${res.sentCount} active employee(s)`);
      await loadNotifications();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to trigger summary');
    } finally {
      setSendingDigest(false);
    }
  }

  return (
    <div className="space-y-[var(--ds-gap-section)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[length:var(--ds-font-size-title)] font-semibold tracking-tight">
            Notifications &amp; Daily Summary
          </h1>
          <p className="text-[length:var(--ds-font-size-xs)] text-muted-foreground">
            In-app alerts and Daily Task Summary Reports for <strong>{companyName}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {showEnableWebPush && (
            <Button
              size="sm"
              variant="outline"
              disabled={enablingPush}
              onClick={async () => {
                setEnablingPush(true);
                try {
                  const res = await subscribeWebPush(true);
                  if (res.ok) {
                    setShowEnableWebPush(false);
                    toast.success('Browser push notifications enabled');
                  } else {
                    toast.error(res.reason || 'Unable to enable browser push');
                  }
                } finally {
                  setEnablingPush(false);
                }
              }}
            >
              <BellRing className="size-3.5 text-primary" />
              {enablingPush ? 'Enabling...' : 'Enable Browser Push'}
            </Button>
          )}
          <Button
            size="sm"
            variant={!unreadOnly ? 'default' : 'outline'}
            onClick={() => setUnreadOnly(false)}
          >
            All
          </Button>
          <Button
            size="sm"
            variant={unreadOnly ? 'default' : 'outline'}
            onClick={() => setUnreadOnly(true)}
          >
            Unread ({data?.unreadCount ?? 0})
          </Button>
          {(data?.unreadCount ?? 0) > 0 && (
            <Button size="sm" variant="outline" onClick={() => void handleMarkAllRead()}>
              <CheckCheck className="size-3.5" />
              Mark All Read
            </Button>
          )}
          {isAdminOrSuper && companyId && (
            <Button
              size="sm"
              disabled={sendingDigest}
              onClick={() => void handleTriggerDailySummary()}
            >
              <Send className="size-3.5" />
              {sendingDigest ? 'Sending...' : 'Send Daily Summary'}
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>In-App Inbox</CardTitle>
          <CardDescription>
            Covers assignments, comments, 24h approaching deadlines, delays, extensions, blockers,
            and daily summaries.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-10 text-center">
              <Bell className="size-5 text-muted-foreground" />
              <p className="text-xs font-medium">No notifications</p>
              <p className="text-[11px] text-muted-foreground">
                Events for your tasks, blockers, and daily summaries appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenNotification(item)}
                  className={cn(
                    'flex w-full cursor-pointer flex-col gap-1 px-3.5 py-2.5 text-left transition-colors hover:bg-secondary/50 sm:flex-row sm:items-start sm:justify-between sm:gap-3',
                    !item.isRead && 'bg-accent/40',
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!item.isRead && (
                        <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                      )}
                      <span className="text-xs font-semibold text-foreground">
                        {item.title}
                      </span>
                      <Badge
                        variant={
                          item.type === 'TASK_URGENT' ||
                          item.type === 'TASK_DELAYED' ||
                          item.type === 'TASK_BLOCKED'
                            ? 'destructive'
                            : item.type === 'TASK_COMPLETED'
                              ? 'success'
                              : 'outline'
                        }
                        className="text-[10px]"
                      >
                        {item.type.replaceAll('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.body}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
