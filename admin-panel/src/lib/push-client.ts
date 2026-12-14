'use client';

import { Capacitor } from '@capacitor/core';
import { apiRequest } from '@/lib/api-client';
import { NotificationItem, PushConfig } from '@/types/api';

const WEB_ENDPOINT_KEY = 'tm_push_web_endpoint';
const NATIVE_TOKEN_KEY = 'tm_push_fcm_token';

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    !Capacitor.isNativePlatform() &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function resolveNotificationRoute(item: Pick<NotificationItem, 'companyId' | 'entityType' | 'entityId' | 'payload'>): string {
  const query = new URLSearchParams();
  if (item.companyId) query.set('companyId', item.companyId);

  if (item.entityType === 'delay_reason') {
    return query.toString() ? `/delay-reviews?${query.toString()}` : '/delay-reviews';
  }
  if (item.entityType === 'daily_summary') {
    return query.toString() ? `/my-work?${query.toString()}` : '/my-work';
  }
  if (item.entityType === 'lead') {
    const leadId =
      typeof item.payload?.leadId === 'string' ? item.payload.leadId : item.entityId;
    return leadId ? `/leads/${leadId}` : '/leads';
  }
  if (item.entityType === 'event') {
    return '/events';
  }
  const taskId =
    typeof item.payload?.taskId === 'string'
      ? item.payload.taskId
      : item.entityType === 'task'
        ? item.entityId
        : '';
  if (taskId) {
    query.set('taskId', taskId);
    return `/tasks?${query.toString()}`;
  }
  return '/notifications';
}

export async function getWebPushPermissionState(): Promise<{
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
}> {
  if (!isWebPushSupported()) {
    return { supported: false, permission: 'unsupported', subscribed: false };
  }
  const permission = Notification.permission;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const existing = registration
      ? await registration.pushManager.getSubscription()
      : null;
    return { supported: true, permission, subscribed: Boolean(existing) };
  } catch {
    return { supported: true, permission, subscribed: false };
  }
}

export async function subscribeWebPush(askPermission = true): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!isWebPushSupported()) {
    return { ok: false, reason: 'Browser does not support Web Push' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && askPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      reason:
        permission === 'denied'
          ? 'Notifications are blocked in browser site settings'
          : 'Notification permission not granted',
    };
  }

  const config = await apiRequest<PushConfig>('/push/config', { silentLoader: true });
  if (!config.webPushEnabled || !config.vapidPublicKey) {
    return { ok: false, reason: 'Server Web Push (VAPID) is not configured yet' };
  }

  const registration =
    (await navigator.serviceWorker.getRegistration()) ||
    (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  const endpoint = subscription.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    return { ok: false, reason: 'Incomplete browser push subscription keys' };
  }

  await apiRequest('/push/web/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint,
      keys: { p256dh, auth },
    }),
    silentLoader: true,
  });

  window.localStorage.setItem(WEB_ENDPOINT_KEY, endpoint);
  return { ok: true };
}

export async function unsubscribeWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const sub = registration ? await registration.pushManager.getSubscription() : null;
    const endpoint = sub?.endpoint || window.localStorage.getItem(WEB_ENDPOINT_KEY);
    if (sub) {
      await sub.unsubscribe();
    }
    if (endpoint) {
      await apiRequest('/push/web/unsubscribe', {
        method: 'POST',
        body: JSON.stringify({ endpoint }),
        silentLoader: true,
      }).catch(() => {});
    }
  } finally {
    window.localStorage.removeItem(WEB_ENDPOINT_KEY);
  }
}

export function rememberNativePushToken(token: string): void {
  try {
    window.localStorage.setItem(NATIVE_TOKEN_KEY, token);
  } catch {
    // Ignore storage error
  }
}

export async function unregisterActivePushOnLogout(): Promise<void> {
  if (typeof window === 'undefined') return;
  const webEndpoint = window.localStorage.getItem(WEB_ENDPOINT_KEY);
  const nativeToken = window.localStorage.getItem(NATIVE_TOKEN_KEY);

  await Promise.allSettled([
    webEndpoint
      ? apiRequest('/push/web/unsubscribe', {
          method: 'POST',
          body: JSON.stringify({ endpoint: webEndpoint }),
          silentLoader: true,
        })
      : Promise.resolve(),
    nativeToken
      ? apiRequest('/push/devices', {
          method: 'DELETE',
          body: JSON.stringify({ token: nativeToken }),
          silentLoader: true,
        })
      : Promise.resolve(),
  ]);

  window.localStorage.removeItem(WEB_ENDPOINT_KEY);
  window.localStorage.removeItem(NATIVE_TOKEN_KEY);
}
