'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api-client';
import {
  getWebPushPermissionState,
  rememberNativePushToken,
  subscribeWebPush,
} from '@/lib/push-client';
import { useAuth } from '@/providers/auth-provider';

const ANDROID_FCM_READY = process.env.NEXT_PUBLIC_ANDROID_FCM_READY === 'true';

/**
 * Coordinates runtime push notification registration, Android notification channels,
 * foreground alert toasts, and deep-link navigation across Web & Capacitor Android.
 */
export function PushBridge() {
  const router = useRouter();
  const { user } = useAuth();
  const initializedUserIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; route?: string } | undefined;
      if (data?.type === 'TASKFLOW_NAVIGATE' && typeof data.route === 'string') {
        router.push(data.route);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [router]);

  React.useEffect(() => {
    if (!user?.id) {
      initializedUserIdRef.current = null;
      return;
    }
    if (initializedUserIdRef.current === user.id) return;
    initializedUserIdRef.current = user.id;

    if (!Capacitor.isNativePlatform()) {
      void getWebPushPermissionState().then((state) => {
        if (state.supported && state.permission === 'granted') {
          void subscribeWebPush(false).catch(() => {});
        }
      });
      return;
    }

    let cancelled = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    const setupNativePush = async () => {
      try {
        if (Capacitor.getPlatform() === 'android') {
          await Promise.allSettled([
            PushNotifications.createChannel({
              id: 'urgent_tasks',
              name: 'Urgent Tasks & Blockers',
              description: 'High-priority alerts for urgent assignments, blockers, and overdue tasks',
              importance: 5,
              visibility: 1,
              vibration: true,
              sound: 'default',
            }),
            PushNotifications.createChannel({
              id: 'task_updates',
              name: 'Task Updates',
              description: 'Assignments, status completions, comments, and deadline extensions',
              importance: 3,
              visibility: 1,
              vibration: true,
              sound: 'default',
            }),
          ]);
        }

        const regHandle = await PushNotifications.addListener('registration', (token) => {
          rememberNativePushToken(token.value);
          const platform =
            Capacitor.getPlatform() === 'ios' ? 'IOS_APNS' : 'ANDROID_FCM';
          void apiRequest('/push/devices', {
            method: 'POST',
            body: JSON.stringify({
              platform,
              token: token.value,
            }),
            silentLoader: true,
          }).catch(() => {});
        });
        handles.push(regHandle);

        const fgHandle = await PushNotifications.addListener(
          'pushNotificationReceived',
          (notification) => {
            window.dispatchEvent(new CustomEvent('taskflow:refresh-notifications'));
            const title = notification.title || 'TaskFlow Update';
            const body = notification.body || '';
            const route =
              typeof notification.data?.route === 'string'
                ? notification.data.route
                : '/notifications';
            const urgent = notification.data?.urgent === 'true';

            const showToast = urgent ? toast.warning : toast.info;
            showToast(title, {
              description: body,
              action: {
                label: 'Open',
                onClick: () => router.push(route),
              },
            });
          },
        );
        handles.push(fgHandle);

        const tapHandle = await PushNotifications.addListener(
          'pushNotificationActionPerformed',
          (action) => {
            const data = action.notification?.data as Record<string, string> | undefined;
            const route =
              typeof data?.route === 'string' && data.route.startsWith('/')
                ? data.route
                : data?.taskId
                  ? `/tasks?taskId=${encodeURIComponent(data.taskId)}${
                      data.companyId ? `&companyId=${encodeURIComponent(data.companyId)}` : ''
                    }`
                  : '/notifications';
            router.push(route);
          },
        );
        handles.push(tapHandle);

        if (cancelled) return;

        let perm = await PushNotifications.checkPermissions();
        if (perm.receive === 'prompt') {
          perm = await PushNotifications.requestPermissions();
        }
        if (perm.receive === 'granted' && ANDROID_FCM_READY) {
          await PushNotifications.register();
        }
      } catch {
        // Guard against unsupported emulators or missing Firebase runtime setup
      }
    };

    void setupNativePush();

    return () => {
      cancelled = true;
      for (const h of handles) {
        void h.remove().catch(() => {});
      }
    };
  }, [router, user?.id]);

  return null;
}
