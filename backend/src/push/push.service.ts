import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  NotificationType,
  Prisma,
  PushPlatform,
  RecordStatus,
} from '@prisma/client';
import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import * as fs from 'fs';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma/prisma.service';
import {
  NotificationPreferenceResponseDto,
  PushConfigResponseDto,
  PushTestResponseDto,
  RegisterPushDeviceDto,
  RegisterWebPushDto,
  UpdateNotificationPreferenceDto,
} from './dto/push.dto';

export interface DispatchPushInput {
  companyId: string;
  recipientMembershipIds: string[];
  type: NotificationType;
  entityType: string;
  entityId: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
}

const URGENT_NOTIFICATION_TYPES = new Set<NotificationType>([
  NotificationType.TASK_URGENT,
  NotificationType.TASK_DELAYED,
  NotificationType.TASK_BLOCKED,
  NotificationType.DEADLINE_APPROACHING,
]);

@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private vapidPublicKey: string | null = null;
  private webPushReady = false;
  private fcmMessaging: Messaging | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.initWebPush();
    this.initFirebase();
  }

  private initWebPush(): void {
    const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const subject =
      process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@taskflow.local';

    if (!publicKey || !privateKey) {
      this.logger.warn(
        'VAPID keys not configured; Web Push delivery is disabled.',
      );
      return;
    }

    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.vapidPublicKey = publicKey;
      this.webPushReady = true;
      this.logger.log('Web Push (VAPID) initialized');
    } catch (err) {
      this.logger.warn(
        `Invalid VAPID keys (${err instanceof Error ? err.message : 'unknown error'}); Web Push disabled.`,
      );
    }
  }

  private initFirebase(): void {
    const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();

    if (!inlineJson && !filePath) {
      this.logger.warn(
        'FIREBASE_SERVICE_ACCOUNT_JSON / FIREBASE_SERVICE_ACCOUNT_PATH not set; Android FCM delivery disabled.',
      );
      return;
    }

    try {
      let rawCreds: string | undefined = inlineJson;
      if (!rawCreds && filePath) {
        if (!fs.existsSync(filePath)) {
          this.logger.warn(`Firebase service account file not found at ${filePath}`);
          return;
        }
        rawCreds = fs.readFileSync(filePath, 'utf8');
      }
      if (!rawCreds) return;

      const parsed = JSON.parse(
        rawCreds.startsWith('{')
          ? rawCreds
          : Buffer.from(rawCreds, 'base64').toString('utf8'),
      ) as ServiceAccount;

      const existingApps = getApps();
      const app =
        existingApps.length > 0
          ? existingApps[0]!
          : initializeApp({
              credential: cert(parsed),
            });

      this.fcmMessaging = getMessaging(app);
      this.logger.log('Firebase Cloud Messaging (FCM) initialized');
    } catch (err) {
      this.logger.warn(
        `Failed to initialize Firebase Admin (${err instanceof Error ? err.message : 'unknown error'}); Android FCM disabled.`,
      );
    }
  }

  getClientConfig(): PushConfigResponseDto {
    return {
      webPushEnabled: this.webPushReady,
      vapidPublicKey: this.vapidPublicKey,
      fcmEnabled: Boolean(this.fcmMessaging),
    };
  }

  async registerWebSubscription(
    userId: string,
    dto: RegisterWebPushDto,
    userAgent?: string,
  ): Promise<void> {
    const endpoint = dto.endpoint.trim();
    const label = dto.deviceLabel?.trim() || this.deriveLabel(userAgent, 'Browser');

    await this.prisma.pushDevice.upsert({
      where: { endpoint },
      create: {
        userId,
        platform: PushPlatform.WEB_PUSH,
        endpoint,
        p256dh: dto.keys.p256dh.trim(),
        auth: dto.keys.auth.trim(),
        deviceLabel: label,
        userAgent: userAgent?.slice(0, 255) || null,
        isActive: true,
        lastUsedAt: new Date(),
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh.trim(),
        auth: dto.keys.auth.trim(),
        deviceLabel: label,
        userAgent: userAgent?.slice(0, 255) || null,
        isActive: true,
        lastUsedAt: new Date(),
      },
    });
  }

  async unregisterWebSubscription(
    userId: string,
    endpoint: string,
  ): Promise<void> {
    await this.prisma.pushDevice.updateMany({
      where: {
        userId,
        platform: PushPlatform.WEB_PUSH,
        endpoint: endpoint.trim(),
      },
      data: { isActive: false },
    });
  }

  async registerDevice(
    userId: string,
    dto: RegisterPushDeviceDto,
    userAgent?: string,
  ): Promise<void> {
    const fcmToken = dto.token.trim();
    const label =
      dto.deviceLabel?.trim() ||
      this.deriveLabel(
        userAgent,
        dto.platform === PushPlatform.ANDROID_FCM ? 'Android App' : 'Mobile Device',
      );

    await this.prisma.pushDevice.upsert({
      where: { fcmToken },
      create: {
        userId,
        platform: dto.platform,
        fcmToken,
        deviceLabel: label,
        userAgent: userAgent?.slice(0, 255) || null,
        isActive: true,
        lastUsedAt: new Date(),
      },
      update: {
        userId,
        platform: dto.platform,
        deviceLabel: label,
        userAgent: userAgent?.slice(0, 255) || null,
        isActive: true,
        lastUsedAt: new Date(),
      },
    });
  }

  async unregisterDevice(userId: string, token: string): Promise<void> {
    await this.prisma.pushDevice.updateMany({
      where: {
        userId,
        fcmToken: token.trim(),
      },
      data: { isActive: false },
    });
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceResponseDto> {
    const [pref, devices] = await Promise.all([
      this.prisma.notificationPreference.findUnique({ where: { userId } }),
      this.prisma.pushDevice.findMany({
        where: { userId, isActive: true },
        orderBy: { lastUsedAt: 'desc' },
        select: {
          id: true,
          platform: true,
          deviceLabel: true,
          isActive: true,
          lastUsedAt: true,
        },
      }),
    ]);

    const mutedTypes = this.parseMutedTypes(pref?.mutedTypes);
    return {
      pushEnabled: pref?.pushEnabled ?? true,
      webPushEnabled: pref?.webPushEnabled ?? true,
      urgentOnly: pref?.urgentOnly ?? false,
      mutedTypes,
      devices,
    };
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferenceDto,
  ): Promise<NotificationPreferenceResponseDto> {
    await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        pushEnabled: dto.pushEnabled ?? true,
        webPushEnabled: dto.webPushEnabled ?? true,
        urgentOnly: dto.urgentOnly ?? false,
        mutedTypes: (dto.mutedTypes ?? []) as Prisma.InputJsonValue,
      },
      update: {
        ...(dto.pushEnabled !== undefined ? { pushEnabled: dto.pushEnabled } : {}),
        ...(dto.webPushEnabled !== undefined
          ? { webPushEnabled: dto.webPushEnabled }
          : {}),
        ...(dto.urgentOnly !== undefined ? { urgentOnly: dto.urgentOnly } : {}),
        ...(dto.mutedTypes !== undefined
          ? { mutedTypes: dto.mutedTypes as Prisma.InputJsonValue }
          : {}),
      },
    });

    return this.getPreferences(userId);
  }

  async sendTestPush(userId: string): Promise<PushTestResponseDto> {
    const devices = await this.prisma.pushDevice.findMany({
      where: { userId, isActive: true },
    });

    if (devices.length === 0) {
      return { sentCount: 0, failedCount: 0, totalDevices: 0 };
    }

    const res = await this.deliverToDevices(devices, {
      title: 'TaskFlow Push Test',
      body: 'Push notifications are active and connected for task updates.',
      companyId: '',
      entityId: 'test',
      entityType: 'task',
      type: NotificationType.TASK_ASSIGNED,
      isUrgent: false,
      route: '/notifications',
      payload: { test: true },
    });

    return {
      sentCount: res.sentCount,
      failedCount: res.failedCount,
      totalDevices: devices.length,
    };
  }

  async dispatchForRecipients(input: DispatchPushInput): Promise<void> {
    if (input.recipientMembershipIds.length === 0) return;

    const memberships = await this.prisma.companyMembership.findMany({
      where: {
        id: { in: input.recipientMembershipIds },
        status: RecordStatus.ACTIVE,
        user: { status: RecordStatus.ACTIVE },
      },
      select: { userId: true },
    });

    const userIds = Array.from(new Set(memberships.map((m) => m.userId)));
    if (userIds.length === 0) return;

    const [prefs, devices] = await Promise.all([
      this.prisma.notificationPreference.findMany({
        where: { userId: { in: userIds } },
      }),
      this.prisma.pushDevice.findMany({
        where: { userId: { in: userIds }, isActive: true },
      }),
    ]);

    if (devices.length === 0) return;

    const prefByUser = new Map(prefs.map((p) => [p.userId, p]));
    const isUrgent =
      URGENT_NOTIFICATION_TYPES.has(input.type) ||
      input.payload?.priority === 'URGENT' ||
      input.payload?.urgent === true;

    const eligibleDevices = devices.filter((device) => {
      const pref = prefByUser.get(device.userId);
      if (pref) {
        if (!pref.pushEnabled) return false;
        if (pref.urgentOnly && !isUrgent) return false;
        if (device.platform === PushPlatform.WEB_PUSH && !pref.webPushEnabled) {
          return false;
        }
        const muted = this.parseMutedTypes(pref.mutedTypes);
        if (muted.includes(input.type) && input.type !== NotificationType.TASK_URGENT) {
          return false;
        }
      }
      return true;
    });

    if (eligibleDevices.length === 0) return;

    const route = this.resolveRoute(input.entityType, input.entityId, input.companyId);

    await this.deliverToDevices(eligibleDevices, {
      title: input.title,
      body: input.body,
      companyId: input.companyId,
      entityId: input.entityId,
      entityType: input.entityType,
      type: input.type,
      isUrgent,
      route,
      payload: input.payload,
    });
  }

  private async deliverToDevices(
    devices: Array<{
      id: string;
      platform: PushPlatform;
      fcmToken: string | null;
      endpoint: string | null;
      p256dh: string | null;
      auth: string | null;
    }>,
    message: {
      title: string;
      body: string;
      companyId: string;
      entityId: string;
      entityType: string;
      type: NotificationType;
      isUrgent: boolean;
      route: string;
      payload?: Record<string, unknown>;
    },
  ): Promise<{ sentCount: number; failedCount: number }> {
    let sentCount = 0;
    let failedCount = 0;
    const staleIds: string[] = [];

    await Promise.allSettled(
      devices.map(async (device) => {
        if (device.platform === PushPlatform.WEB_PUSH) {
          if (!this.webPushReady || !device.endpoint || !device.p256dh || !device.auth) {
            return;
          }
          try {
            await webpush.sendNotification(
              {
                endpoint: device.endpoint,
                keys: { p256dh: device.p256dh, auth: device.auth },
              },
              JSON.stringify({
                title: message.title,
                body: message.body,
                tag: `taskflow-${message.entityType}-${message.entityId}`,
                urgent: message.isUrgent,
                route: message.route,
                companyId: message.companyId,
                entityId: message.entityId,
                entityType: message.entityType,
                type: message.type,
              }),
            );
            sentCount += 1;
          } catch (err) {
            failedCount += 1;
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              staleIds.push(device.id);
            }
          }
          return;
        }

        if (
          (device.platform === PushPlatform.ANDROID_FCM ||
            device.platform === PushPlatform.IOS_APNS) &&
          this.fcmMessaging &&
          device.fcmToken
        ) {
          try {
            const channelId = message.isUrgent ? 'urgent_tasks' : 'task_updates';
            await this.fcmMessaging.send({
              token: device.fcmToken,
              notification: {
                title: message.title,
                body: message.body,
              },
              data: {
                route: message.route,
                companyId: message.companyId,
                entityId: message.entityId,
                entityType: message.entityType,
                type: message.type,
                urgent: message.isUrgent ? 'true' : 'false',
                taskId:
                  typeof message.payload?.taskId === 'string'
                    ? message.payload.taskId
                    : message.entityId,
              },
              android: {
                priority: message.isUrgent ? 'high' : 'normal',
                notification: {
                  channelId,
                  color: '#0158ff',
                  icon: 'ic_stat_taskflow',
                  tag: `taskflow-${message.entityId}`,
                },
              },
            });
            sentCount += 1;
          } catch (err) {
            failedCount += 1;
            const code = (err as { code?: string })?.code;
            if (
              code === 'messaging/registration-token-not-registered' ||
              code === 'messaging/invalid-registration-token'
            ) {
              staleIds.push(device.id);
            }
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await this.prisma.pushDevice
        .updateMany({
          where: { id: { in: staleIds } },
          data: { isActive: false },
        })
        .catch(() => {});
    }

    return { sentCount, failedCount };
  }

  private resolveRoute(
    entityType: string,
    entityId: string,
    companyId: string,
  ): string {
    const query = new URLSearchParams();
    if (companyId) query.set('companyId', companyId);

    if (entityType === 'delay_reason') {
      return query.toString() ? `/delay-reviews?${query.toString()}` : '/delay-reviews';
    }
    if (entityType === 'daily_summary') {
      return query.toString() ? `/my-work?${query.toString()}` : '/my-work';
    }
    if (entityType === 'task' && entityId && entityId !== 'test') {
      query.set('taskId', entityId);
      return `/tasks?${query.toString()}`;
    }
    return '/notifications';
  }

  private parseMutedTypes(raw: Prisma.JsonValue | null | undefined): NotificationType[] {
    if (!Array.isArray(raw)) return [];
    const valid = new Set<string>(Object.values(NotificationType));
    return raw.filter((v): v is NotificationType => typeof v === 'string' && valid.has(v));
  }

  private deriveLabel(userAgent?: string, fallback = 'Device'): string {
    if (!userAgent) return fallback;
    if (/Android/i.test(userAgent)) return 'Android Device';
    if (/iPhone|iPad/i.test(userAgent)) return 'iOS Device';
    if (/Edg/i.test(userAgent)) return 'Edge Browser';
    if (/Chrome/i.test(userAgent)) return 'Chrome Browser';
    if (/Firefox/i.test(userAgent)) return 'Firefox Browser';
    if (/Safari/i.test(userAgent)) return 'Safari Browser';
    return fallback;
  }
}
