import { NotificationType, PushPlatform, TaskPriority } from '@prisma/client';
import * as webpush from 'web-push';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PushService } from '../../src/push/push.service';

jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
}));

describe('PushService dispatch & preferences', () => {
  const mockPrisma = {
    companyMembership: { findMany: jest.fn() },
    notificationPreference: { findMany: jest.fn() },
    pushDevice: { findMany: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };

  let service: PushService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.VAPID_PUBLIC_KEY = 'test-pub-key';
    process.env.VAPID_PRIVATE_KEY = 'test-priv-key';
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    service = new PushService(mockPrisma as unknown as PrismaService);
    service.onModuleInit();
  });

  it('respects urgentOnly & mutedTypes preferences while still delivering TASK_URGENT', async () => {
    mockPrisma.companyMembership.findMany.mockResolvedValue([
      { userId: 'u-urgent-only' },
      { userId: 'u-normal' },
    ]);

    mockPrisma.notificationPreference.findMany.mockResolvedValue([
      { userId: 'u-urgent-only', pushEnabled: true, webPushEnabled: true, urgentOnly: true, mutedTypes: [] },
      { userId: 'u-normal', pushEnabled: true, webPushEnabled: true, urgentOnly: false, mutedTypes: [NotificationType.COMMENT_ADDED] },
    ]);

    mockPrisma.pushDevice.findMany.mockResolvedValue([
      {
        id: 'd1',
        userId: 'u-urgent-only',
        platform: PushPlatform.WEB_PUSH,
        endpoint: 'https://push.test/u1',
        p256dh: 'p1',
        auth: 'a1',
        fcmToken: null,
      },
      {
        id: 'd2',
        userId: 'u-normal',
        platform: PushPlatform.WEB_PUSH,
        endpoint: 'https://push.test/u2',
        p256dh: 'p2',
        auth: 'a2',
        fcmToken: null,
      },
    ]);

    (webpush.sendNotification as jest.Mock).mockResolvedValue({});

    // Normal comment should skip both u-urgent-only (urgentOnly) and u-normal (muted COMMENT_ADDED)
    await service.dispatchForRecipients({
      companyId: 'c1',
      recipientMembershipIds: ['m1', 'm2'],
      type: NotificationType.COMMENT_ADDED,
      entityType: 'task',
      entityId: 't1',
      title: 'New comment',
      body: 'Alice: check logs',
    });
    expect(webpush.sendNotification).not.toHaveBeenCalled();

    // Urgent assignment should notify both users with urgent=true deep link
    await service.dispatchForRecipients({
      companyId: 'c1',
      recipientMembershipIds: ['m1', 'm2'],
      type: NotificationType.TASK_URGENT,
      entityType: 'task',
      entityId: 't2',
      title: '[URGENT] Task assigned: Hotfix',
      body: 'Assigned by Alice Admin',
      payload: { taskId: 't2', priority: TaskPriority.URGENT, urgent: true },
    });

    expect(webpush.sendNotification).toHaveBeenCalledTimes(2);
    const firstPayload = JSON.parse(
      (webpush.sendNotification as jest.Mock).mock.calls[0][1] as string,
    );
    expect(firstPayload.urgent).toBe(true);
    expect(firstPayload.route).toBe('/tasks?companyId=c1&taskId=t2');
  });

  it('deactivates expired 410 Gone Web Push subscriptions automatically', async () => {
    mockPrisma.companyMembership.findMany.mockResolvedValue([{ userId: 'u1' }]);
    mockPrisma.notificationPreference.findMany.mockResolvedValue([]);
    mockPrisma.pushDevice.findMany.mockResolvedValue([
      {
        id: 'stale-dev',
        userId: 'u1',
        platform: PushPlatform.WEB_PUSH,
        endpoint: 'https://push.test/expired',
        p256dh: 'p',
        auth: 'a',
        fcmToken: null,
      },
    ]);

    (webpush.sendNotification as jest.Mock).mockRejectedValue({ statusCode: 410 });

    await service.dispatchForRecipients({
      companyId: 'c1',
      recipientMembershipIds: ['m1'],
      type: NotificationType.TASK_ASSIGNED,
      entityType: 'task',
      entityId: 't3',
      title: 'Task assigned',
      body: 'Assigned by Bob',
    });

    expect(mockPrisma.pushDevice.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['stale-dev'] } },
      data: { isActive: false },
    });
  });
});
