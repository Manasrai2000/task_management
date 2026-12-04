'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { API_BASE_URL, apiRequest } from '@/lib/api-client';
import { authStorage } from '@/lib/auth-storage';
import {
  getWebPushPermissionState,
  resolveNotificationRoute,
  subscribeWebPush,
} from '@/lib/push-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import { NotificationItem, NotificationsListResponse } from '@/types/api';

function formatTimeAgo(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationBell() {
  const router = useRouter();
  const { user } = useAuth();
  const companyId = user?.activeCompany?.companyId;

  const [unreadCount, setUnreadCount] = React.useState(0);
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [ringKey, setRingKey] = React.useState(0);
  const [showEnableWebPush, setShowEnableWebPush] = React.useState(false);
  const prevUnreadRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    void getWebPushPermissionState().then((s) => {
      setShowEnableWebPush(s.supported && !s.subscribed && s.permission !== 'denied');
    });
  }, []);

  React.useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('taskflow:unread-count', { detail: unreadCount }),
    );
    if (prevUnreadRef.current !== null && unreadCount > prevUnreadRef.current) {
      setRingKey((k) => k + 1);
    }
    prevUnreadRef.current = unreadCount;
  }, [unreadCount]);

  const loadNotifications = React.useCallback(async () => {
    if (!companyId) {
      setUnreadCount(0);
      setItems([]);
      return;
    }
    try {
      const res = await apiRequest<NotificationsListResponse>(
        `/companies/${companyId}/notifications?limit=12`,
        { silentLoader: true },
      );
      setUnreadCount(res.unreadCount);
      setItems(res.items);
    } catch {
      // Ignore silent background polling errors
    }
  }, [companyId]);

  React.useEffect(() => {
    void loadNotifications();
    if (!companyId) return;

    const interval = window.setInterval(() => {
      void loadNotifications();
    }, 30_000);

    // Subscribe to live SSE stream via fetch with Bearer auth
    const controller = new AbortController();
    const token = authStorage.getAccessToken();

    if (token) {
      void fetch(`${API_BASE_URL}/companies/${companyId}/notifications/stream`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-company-id': companyId,
        },
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok || !res.body) return;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split('\n\n');
            buffer = chunks.pop() ?? '';
            for (const chunk of chunks) {
              const dataLine = chunk
                .split('\n')
                .find((l) => l.startsWith('data: '));
              if (!dataLine) continue;
              try {
                const payload = JSON.parse(dataLine.slice(6)) as NotificationItem;
                setItems((prev) => [payload, ...prev.filter((p) => p.id !== payload.id)].slice(0, 12));
                setUnreadCount((c) => c + 1);
                toast.info(payload.title);
              } catch {
                // Ignore non-JSON heartbeat frames
              }
            }
          }
        })
        .catch(() => {});
    }

    const handleRefreshEvent = () => {
      void loadNotifications();
    };
    window.addEventListener('taskflow:refresh-notifications', handleRefreshEvent);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('taskflow:refresh-notifications', handleRefreshEvent);
      controller.abort();
    };
  }, [companyId, loadNotifications]);

  async function handleClickNotification(item: NotificationItem) {
    if (!companyId) return;
    if (!item.isRead) {
      try {
        await apiRequest(`/companies/${companyId}/notifications/${item.id}/read`, {
          method: 'PATCH',
          silentLoader: true,
        });
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore read error
      }
    }
    router.push(resolveNotificationRoute(item));
  }

  async function handleMarkAllRead() {
    if (!companyId) return;
    try {
      await apiRequest(`/companies/${companyId}/notifications/read-all`, {
        method: 'POST',
        silentLoader: true,
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      toast.error('Failed to mark all as read');
    }
  }

  if (!companyId) return null;

  return (
    <DropdownMenu onOpenChange={(open) => open && void loadNotifications()}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="relative"
        >
          <Bell
            key={ringKey}
            className={cn(
              'size-4 text-muted-foreground transition-colors',
              ringKey > 0 && 'animate-bell-ring text-primary',
            )}
          />
          {unreadCount > 0 && (
            <span
              key={unreadCount}
              className="animate-badge-pop absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(calc(100vw-1rem),320px)]">
        <div className="flex items-center justify-between px-2 py-1">
          <DropdownMenuLabel className="p-0">
            Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
          </DropdownMenuLabel>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-medium text-primary hover:underline"
            >
              <CheckCheck className="size-3" />
              Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator />
        {showEnableWebPush && (
          <div className="mx-1.5 my-1 flex items-center justify-between gap-2 rounded-[var(--ds-radius-sm)] border border-primary/25 bg-accent/60 px-2 py-1.5 text-[10px]">
            <span className="flex items-center gap-1 font-medium text-foreground">
              <BellRing className="size-3 text-primary" />
              Desktop push alerts off
            </span>
            <button
              type="button"
              onClick={() => {
                void subscribeWebPush(true).then((res) => {
                  if (res.ok) {
                    setShowEnableWebPush(false);
                    toast.success('Browser push notifications enabled');
                  } else {
                    toast.error(res.reason || 'Unable to enable push');
                  }
                });
              }}
              className="cursor-pointer rounded bg-primary px-2 py-0.5 font-semibold text-primary-foreground"
            >
              Enable
            </button>
          </div>
        )}
        {items.length === 0 ? (
          <div className="px-3 py-5 text-center text-[11px] text-muted-foreground">
            You&apos;re all caught up.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onClick={() => void handleClickNotification(item)}
                className={cn(
                  'flex flex-col items-start gap-0.5 py-1.5',
                  !item.isRead && 'bg-accent/50',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate font-medium text-foreground">
                    {item.title}
                  </span>
                  {!item.isRead && (
                    <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                </div>
                <span className="line-clamp-2 text-[10px] text-muted-foreground">
                  {item.body}
                </span>
                <div className="flex w-full items-center justify-between text-[9px] text-muted-foreground">
                  <Badge variant="outline" className="px-1 py-0 text-[9px]">
                    {item.type.replaceAll('_', ' ')}
                  </Badge>
                  <span>{formatTimeAgo(item.createdAt)}</span>
                </div>
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="justify-center font-medium text-primary">
          <Link href="/notifications">View all notifications</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
