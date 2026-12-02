import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CompanyRole, RecordStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Capability } from '../../src/common/constants/roles.constants';
import { buildSwaggerDocument, configureApp } from '../../src/main';
import { PrismaService } from '../../src/prisma/prisma.service';
import { InMemoryPrismaService } from './helpers/in-memory-prisma';

describe('Auth, JWT + Refresh Tokens, RBAC & Swagger (e2e)', () => {
  let app: INestApplication;
  let prisma: InMemoryPrismaService;
  let superAdminEmail: string;

  beforeAll(async () => {
    prisma = new InMemoryPrismaService();
    superAdminEmail = 'superadmin@platform.local';
    const passwordHash = await bcrypt.hash('Password@123', 10);

    await prisma.user.create({
      data: {
        email: superAdminEmail,
        passwordHash,
        fullName: 'Platform Super Admin',
        timezone: 'UTC',
        isSuperAdmin: true,
        status: RecordStatus.ACTIVE,
      },
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('builds a complete Swagger OpenAPI document with JWT Bearer auth and tags', () => {
    const doc = buildSwaggerDocument(app);
    expect(doc.info.title).toBe('Task Management Platform API');
    expect(doc.components?.securitySchemes?.['JWT-auth']).toBeDefined();
    expect(doc.paths['/api/v1/auth/login']).toBeDefined();
    expect(doc.paths['/api/v1/auth/refresh']).toBeDefined();
    expect(doc.paths['/api/v1/auth/me']).toBeDefined();
    expect(doc.paths['/api/v1/auth/switch-company']).toBeDefined();
    expect(doc.paths['/api/v1/companies']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/settings']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/projects']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/tasks/dashboard']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/delay-reviews']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/analytics/overdue-pending']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/analytics/performance']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/analytics/leaderboard']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/me/dashboard']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/me/calendar']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/notifications']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/notifications/daily-summary/trigger']).toBeDefined();
    expect(doc.paths['/api/v1/health']).toBeDefined();
    expect(doc.paths['/api/v1/platform/overview']).toBeDefined();
    expect(doc.paths['/api/v1/platform/users']).toBeDefined();
    expect(doc.paths['/api/v1/companies/{companyId}/members']).toBeDefined();
    expect(doc.paths['/api/v1/roles/permissions-matrix']).toBeDefined();
  });

  it('supports full auth lifecycle, user profile on login, refresh rotation & reuse detection, and multi-company RBAC', async () => {
    const server = app.getHttpServer();

    // 1. Super Admin Login returns JWT + Refresh Token + full profile
    const saLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: superAdminEmail, password: 'Password@123' })
      .expect(200);

    expect(saLogin.body.tokens.accessToken).toBeDefined();
    expect(saLogin.body.tokens.refreshToken).toBeDefined();
    expect(saLogin.body.tokens.tokenType).toBe('Bearer');
    expect(saLogin.body.user).toMatchObject({
      email: superAdminEmail,
      fullName: 'Platform Super Admin',
      isSuperAdmin: true,
      status: 'ACTIVE',
    });

    const saToken = saLogin.body.tokens.accessToken;

    // 2. Super Admin creates two companies (Acme & Globex)
    const acmeRes = await request(server)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ name: 'Acme Corp' })
      .expect(201);
    const acmeId = acmeRes.body.id;

    const globexRes = await request(server)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ name: 'Globex Inc' })
      .expect(201);
    const globexId = globexRes.body.id;

    // 3. Super Admin assigns Alice as Company Admin of BOTH companies
    await request(server)
      .post(`/api/v1/companies/${acmeId}/admins`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({
        email: 'alice@acme.local',
        fullName: 'Alice Admin',
        password: 'Password@123',
        designation: 'VP Operations',
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/companies/${globexId}/admins`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({
        email: 'alice@acme.local',
        designation: 'Advisory Admin',
      })
      .expect(201);

    // 4. Alice logs in -> receives tokens + full profile with both memberships & activeCompany capabilities
    const aliceLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'alice@acme.local', password: 'Password@123' })
      .expect(200);

    expect(aliceLogin.body.user.fullName).toBe('Alice Admin');
    expect(aliceLogin.body.user.memberships).toHaveLength(2);
    expect(aliceLogin.body.user.activeCompany.companyId).toBe(acmeId);
    expect(aliceLogin.body.user.activeCompany.role).toBe(CompanyRole.COMPANY_ADMIN);
    expect(aliceLogin.body.user.activeCompany.capabilities).toContain(Capability.ANALYTICS_VIEW);

    const aliceAccess = aliceLogin.body.tokens.accessToken;
    const aliceRefresh1 = aliceLogin.body.tokens.refreshToken;

    // 5. Alice switches company to Globex
    const switchRes = await request(server)
      .post('/api/v1/auth/switch-company')
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ companyId: globexId })
      .expect(200);

    expect(switchRes.body.accessToken).toBeDefined();
    expect(switchRes.body.user.activeCompany.companyId).toBe(globexId);

    // 6. Company Admin cannot create a company (Super Admin only)
    await request(server)
      .post('/api/v1/companies')
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ name: 'Unauthorized Co' })
      .expect(403);

    // 7. Company Admin cannot add a member with COMPANY_ADMIN role (Super Admin only)
    await request(server)
      .post(`/api/v1/companies/${acmeId}/members`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        email: 'bob@acme.local',
        fullName: 'Bob Manager',
        password: 'Password@123',
        role: CompanyRole.COMPANY_ADMIN,
      })
      .expect(403);

    // 8. Company Admin adds Bob (manager) and Charlie (employee reporting to Bob)
    const bobRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/members`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        email: 'bob@acme.local',
        fullName: 'Bob Manager',
        password: 'Password@123',
        designation: 'Engineering Manager',
      })
      .expect(201);
    const bobMembershipId = bobRes.body.id;

    const charlieRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/members`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        email: 'charlie@acme.local',
        fullName: 'Charlie Dev',
        password: 'Password@123',
        designation: 'Backend Engineer',
        managerMembershipId: bobMembershipId,
      })
      .expect(201);
    const charlieMembershipId = charlieRes.body.id;

    // 9. Charlie logs in -> profile includes manager details & EMPLOYEE capabilities (no ANALYTICS_VIEW)
    const charlieLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'charlie@acme.local', password: 'Password@123' })
      .expect(200);

    expect(charlieLogin.body.user.activeCompany.role).toBe(CompanyRole.EMPLOYEE);
    expect(charlieLogin.body.user.activeCompany.capabilities).not.toContain(
      Capability.ANALYTICS_VIEW,
    );
    expect(charlieLogin.body.user.memberships[0].manager.fullName).toBe('Bob Manager');

    // Charlie cannot add members (403) or view Globex members (403)
    await request(server)
      .post(`/api/v1/companies/${acmeId}/members`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({
        email: 'new@acme.local',
        fullName: 'New User',
        password: 'Password@123',
      })
      .expect(403);

    await request(server)
      .get(`/api/v1/companies/${globexId}/members`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(403);

    // 10. Refresh token rotation works & returns full user profile
    const refreshRes = await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: aliceRefresh1 })
      .expect(200);

    const aliceRefresh2 = refreshRes.body.tokens.refreshToken;
    expect(aliceRefresh2).not.toBe(aliceRefresh1);
    expect(refreshRes.body.user.email).toBe('alice@acme.local');

    // Reusing aliceRefresh1 triggers token-family revocation -> both aliceRefresh1 and aliceRefresh2 fail!
    await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: aliceRefresh1 })
      .expect(401);

    await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: aliceRefresh2 })
      .expect(401);

    // 11. Deactivating Bob clears Charlie's manager (fallback to Company Admin) and blocks Bob's login
    await request(server)
      .patch(`/api/v1/companies/${acmeId}/members/${bobMembershipId}/status`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ status: RecordStatus.INACTIVE })
      .expect(200);

    await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'bob@acme.local', password: 'Password@123' })
      .expect(401);

    const charlieMe = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);
    expect(charlieMe.body.memberships[0].manager).toBeNull();
    expect(charlieMembershipId).toBeDefined();

    // 12. Permissions matrix endpoint works
    const matrixRes = await request(server)
      .get('/api/v1/roles/permissions-matrix')
      .set('Authorization', `Bearer ${saToken}`)
      .expect(200);
    expect(matrixRes.body.roles).toEqual([
      'SUPER_ADMIN',
      'COMPANY_ADMIN',
      'PROJECT_OWNER',
      'EMPLOYEE',
    ]);
    expect(matrixRes.body.capabilities.length).toBeGreaterThan(5);

    // 13. Company Settings & Projects (multiple owners, project member rules)
    const settingsRes = await request(server)
      .patch(`/api/v1/companies/${acmeId}/settings`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        earlyCompletionHours: 12,
        weightBeforeTime: 1.5,
        allowProjectOwnersCreateProjects: true,
      })
      .expect(200);
    expect(settingsRes.body.earlyCompletionHours).toBe(12);
    expect(settingsRes.body.weightBeforeTime).toBe(1.5);
    expect(settingsRes.body.allowProjectOwnersCreateProjects).toBe(true);

    // Employee cannot update settings (403)
    await request(server)
      .patch(`/api/v1/companies/${acmeId}/settings`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({ earlyCompletionHours: 48 })
      .expect(403);

    // Super Admin creates a project with Alice & Charlie as multiple owners
    const aliceMembershipId = aliceLogin.body.user.memberships.find(
      (m: { companyId: string }) => m.companyId === acmeId,
    ).membershipId;

    const projRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/projects`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({
        name: 'Mobile Rollout',
        description: 'Android & iOS launch',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-20T00:00:00.000Z',
        ownerMembershipIds: [aliceMembershipId, charlieMembershipId],
      })
      .expect(201);

    expect(projRes.body.owners).toHaveLength(2);
    expect(projRes.body.members).toHaveLength(2);

    // Because Charlie is now a Project Owner and allowProjectOwnersCreateProjects=true, Charlie can create a project
    await request(server)
      .post(`/api/v1/companies/${acmeId}/projects`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({
        name: 'Owner-Led Initiative',
        startDate: '2026-12-05T00:00:00.000Z',
        ownerMembershipIds: [charlieMembershipId],
      })
      .expect(201);

    // 14. Tasks, Sub-tasks, Extensions, Blocking & Project Task Dashboard
    const projectId = projRes.body.id;
    const futureParentDeadline = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const futureSubDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const tooLateSubDeadline = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();

    const parentTaskRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        title: 'Ship Auth SDK',
        assigneeMembershipId: charlieMembershipId,
        deadline: futureParentDeadline,
      })
      .expect(201);
    const parentTaskId = parentTaskRes.body.id;

    // Sub-task deadline > parent deadline fails (Sec 4.2)
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        parentTaskId,
        title: 'Invalid Late Subtask',
        assigneeMembershipId: charlieMembershipId,
        deadline: tooLateSubDeadline,
      })
      .expect(400);

    const subTaskRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        parentTaskId,
        title: 'Unit Test Token Refresh',
        assigneeMembershipId: charlieMembershipId,
        deadline: futureSubDeadline,
      })
      .expect(201);
    const subTaskId = subTaskRes.body.id;

    // Parent cannot complete until sub-task is completed
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${parentTaskId}/complete`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(400);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${subTaskId}/complete`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);

    // Block & Unblock parent task
    const blockedRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${parentTaskId}/block`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({
        blockingMembershipId: aliceMembershipId,
        reason: 'Waiting for staging secrets',
      })
      .expect(201);
    expect(blockedRes.body.isBlocked).toBe(true);

    // Dashboard shows blocked count
    const dashRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/tasks/dashboard`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(dashRes.body.summary.blocked).toBe(1);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${parentTaskId}/unblock`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);

    // Delayed task extension preserves wasDelayed even after completion
    const pastDeadline = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const delayedTaskRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        title: 'Overdue Task',
        assigneeMembershipId: charlieMembershipId,
        deadline: pastDeadline,
      })
      .expect(201);
    expect(delayedTaskRes.body.status).toBe('DELAYED');
    expect(delayedTaskRes.body.wasDelayed).toBe(true);

    const extendedDeadline = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const extRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${delayedTaskRes.body.id}/extensions`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        newDeadline: extendedDeadline,
        reason: 'Approved 48h extension',
      })
      .expect(201);
    expect(extRes.body.wasDelayed).toBe(true);
    expect(extRes.body.extensions).toHaveLength(1);

    // 15. Delay Reasons & Manager Acknowledgement (with Company Admin Fallback)
    // Non-delayed task cannot accept delay reasons
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${subTaskId}/delay-reasons`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({ reason: 'Not delayed' })
      .expect(400);

    // Delayed task accepts delay reason; since Bob was deactivated earlier, it routes via COMPANY_ADMIN_FALLBACK
    const delayReasonRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${delayedTaskRes.body.id}/delay-reasons`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({ reason: 'Waiting on vendor API key' })
      .expect(201);
    expect(delayReasonRes.body.reviewStatus).toBe('PENDING_REVIEW');
    expect(delayReasonRes.body.routedToType).toBe('COMPANY_ADMIN_FALLBACK');

    const queueRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/delay-reviews`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(queueRes.body.summary.pendingReview).toBe(1);
    expect(queueRes.body.reviews[0].reason).toBe('Waiting on vendor API key');

    const ackRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/delay-reviews/${delayReasonRes.body.id}/acknowledge`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ managerComment: 'Acknowledged — please prioritize today' })
      .expect(200);
    expect(ackRes.body.reviewStatus).toBe('ACKNOWLEDGED');
    expect(ackRes.body.managerComment).toBe('Acknowledged — please prioritize today');

    const completedDelayedRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${delayedTaskRes.body.id}/complete`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);
    expect(completedDelayedRes.body.status).toBe('COMPLETED');
    expect(completedDelayedRes.body.wasDelayed).toBe(true);

    // 16. Analytics & Leaderboard (FAQ #4: Restricted strictly to Company Admin & Super Admin)
    await request(server)
      .get(`/api/v1/companies/${acmeId}/analytics/leaderboard`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(403);

    await request(server)
      .get(`/api/v1/companies/${acmeId}/analytics/overdue-pending`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(403);

    const perfRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/analytics/performance`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    const charliePerf = perfRes.body.employees.find(
      (e: { employee: { membershipId: string } }) =>
        e.employee.membershipId === charlieMembershipId,
    );
    expect(charliePerf).toBeDefined();
    expect(charliePerf.delayedTasks).toBeGreaterThanOrEqual(1);
    expect(charliePerf.pctBeforeTime + charliePerf.pctOnTime + charliePerf.pctDelayed).toBeCloseTo(
      100,
      1,
    );

    await request(server)
      .get(`/api/v1/companies/${acmeId}/analytics/leaderboard`)
      .set('Authorization', `Bearer ${saToken}`)
      .expect(200);

    // 17. Personal Dashboard & Calendar View (Sec 7.1, 7.2 & 6.2 Blocking Others)
    // Block subTask or create a fresh blocked task waiting on Alice
    const blockedOnAliceTask = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({
        projectId,
        title: 'API Integration Waiting on Alice',
        assigneeMembershipId: charlieMembershipId,
        deadline: futureParentDeadline,
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${blockedOnAliceTask.body.id}/block`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .send({
        blockingMembershipId: aliceMembershipId,
        reason: 'Need production webhook secret',
      })
      .expect(201);

    const aliceMeDash = await request(server)
      .get(`/api/v1/companies/${acmeId}/me/dashboard?tz=Asia/Kolkata`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(aliceMeDash.body.summary.blockingOthersCount).toBe(1);
    expect(aliceMeDash.body.blockingOthers[0].taskTitle).toBe(
      'API Integration Waiting on Alice',
    );
    expect(aliceMeDash.body.blockingOthers[0].waitingUser.membershipId).toBe(
      charlieMembershipId,
    );

    const charlieMeDash = await request(server)
      .get(`/api/v1/companies/${acmeId}/me/dashboard?tz=Asia/Kolkata`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);
    expect(charlieMeDash.body.summary.myBlockedCount).toBe(1);

    const calFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const calTo = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const charlieCal = await request(server)
      .get(
        `/api/v1/companies/${acmeId}/me/calendar?from=${encodeURIComponent(calFrom)}&to=${encodeURIComponent(calTo)}&tz=Asia/Kolkata`,
      )
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);
    expect(charlieCal.body.timezone).toBe('Asia/Kolkata');
    expect(charlieCal.body.items.length).toBeGreaterThanOrEqual(1);
    expect(charlieCal.body.items[0].localDateKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // 18. In-App Notifications & Daily Task Summary Report (Sec 8 & FAQ #6)
    const aliceNotifs = await request(server)
      .get(`/api/v1/companies/${acmeId}/notifications`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(aliceNotifs.body.unreadCount).toBeGreaterThanOrEqual(1);
    expect(
      aliceNotifs.body.items.some((n: { type: string }) => n.type === 'TASK_BLOCKED'),
    ).toBe(true);

    // Mark first notification read
    await request(server)
      .patch(
        `/api/v1/companies/${acmeId}/notifications/${aliceNotifs.body.items[0].id}/read`,
      )
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);

    // Trigger Daily Task Summary for all active company employees
    const summaryRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/notifications/daily-summary/trigger`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(summaryRes.body.sentCount).toBeGreaterThanOrEqual(2);

    const charlieNotifsAfter = await request(server)
      .get(`/api/v1/companies/${acmeId}/notifications`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);
    expect(
      charlieNotifsAfter.body.items.some(
        (n: { type: string }) => n.type === 'DAILY_TASK_SUMMARY',
      ),
    ).toBe(true);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/notifications/read-all`)
      .set('Authorization', `Bearer ${charlieLogin.body.tokens.accessToken}`)
      .expect(200);

    // 19. Super Admin Platform Overview, Global Users Management & Health Check
    const healthRes = await request(server).get('/api/v1/health').expect(200);
    expect(healthRes.body.status).toBe('ok');

    // Non-Super Admin cannot access /platform/*
    await request(server)
      .get('/api/v1/platform/overview')
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(403);

    await request(server)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(403);

    const overviewRes = await request(server)
      .get('/api/v1/platform/overview')
      .set('Authorization', `Bearer ${saToken}`)
      .expect(200);
    expect(overviewRes.body.totalCompanies).toBe(2);
    expect(overviewRes.body.totalProjects).toBeGreaterThanOrEqual(2);
    expect(overviewRes.body.companies).toHaveLength(2);

    const usersRes = await request(server)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${saToken}`)
      .expect(200);
    expect(usersRes.body.length).toBeGreaterThanOrEqual(3);

    // Super Admin deactivates Charlie globally -> Charlie cannot login anywhere
    const charlieUserId = charlieLogin.body.user.id;
    await request(server)
      .patch(`/api/v1/platform/users/${charlieUserId}`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ status: RecordStatus.INACTIVE })
      .expect(200);

    await request(server)
      .post('/api/v1/auth/login')
      .send({ email: 'charlie@acme.local', password: 'Password@123' })
      .expect(401);

    // 20. Phase 11 V2 Features: DAG Dependencies, Templates, Attachments, CSV Export, iCal Feed, Slack Config
    const futureTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const depPrereqRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        title: 'DAG Prerequisite Task',
        deadline: futureTwoDays,
      })
      .expect(201);
    const prereqId = depPrereqRes.body.id;

    const depChildRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        title: 'DAG Dependent Task',
        deadline: futureTwoDays,
      })
      .expect(201);
    const depChildId = depChildRes.body.id;

    const addDepRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${depChildId}/dependencies`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ dependsOnTaskId: prereqId })
      .expect(201);
    expect(addDepRes.body.dependencies).toHaveLength(1);

    // Reverse edge causes cycle -> 400
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${prereqId}/dependencies`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ dependsOnTaskId: depChildId })
      .expect(400);

    // Completing dependent task before prerequisite completes -> 400
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${depChildId}/complete`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(400);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${prereqId}/complete`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${depChildId}/complete`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);

    // Recurring Task Templates
    const tplRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/task-templates`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        projectId,
        title: 'Weekly QA Smoke Audit',
        recurrenceFrequency: 'WEEKLY',
        dueOffsetDays: 5,
      })
      .expect(201);
    const spawnRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/task-templates/${tplRes.body.id}/instantiate`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({})
      .expect(201);
    expect(spawnRes.body.title).toBe('Weekly QA Smoke Audit');

    // Attachments presign + confirm
    const presignRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${depChildId}/attachments/presign`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        fileName: 'spec.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12000,
      })
      .expect(201);
    const confirmAttRes = await request(server)
      .post(
        `/api/v1/companies/${acmeId}/tasks/${depChildId}/attachments/${presignRes.body.attachment.id}/confirm`,
      )
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ url: 'https://files.example.com/spec.pdf' })
      .expect(200);
    expect(confirmAttRes.body.attachments).toHaveLength(1);
    expect(confirmAttRes.body.attachments[0].status).toBe('READY');

    // Analytics CSV Export
    const csvRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/analytics/export`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('EmployeeName');

    // Signed iCalendar Feed
    const feedMetaRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/me/calendar/feed-url?includeCompanyWide=true`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .expect(200);
    expect(feedMetaRes.body.feedPath).toContain('/api/v1/calendar/feed.ics?token=');

    const icsRes = await request(server).get(feedMetaRes.body.feedPath).expect(200);
    expect(icsRes.text).toContain('BEGIN:VCALENDAR');
    expect(icsRes.text).toContain('BEGIN:VEVENT');

    // Company Slack & Email Digest Integration Settings
    const slackSettingsRes = await request(server)
      .patch(`/api/v1/companies/${acmeId}/settings`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        slackWebhookUrl: 'https://hooks.slack.com/services/T000/B000/TEST',
        emailDigestEnabled: true,
      })
      .expect(200);
    expect(slackSettingsRes.body.emailDigestEnabled).toBe(true);

    // 21. Manual QA Updates: Auto-generated password invite, Extension Project-Admin only, IST default, 24h Read Notification retention
    const autoPwdMemberRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/members`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({
        email: 'autopwd@acme.local',
        fullName: 'Auto User',
        designation: 'QA',
      })
      .expect(201);
    expect(typeof autoPwdMemberRes.body.generatedPassword).toBe('string');
    expect(autoPwdMemberRes.body.generatedPassword.length).toBeGreaterThanOrEqual(8);
    expect(autoPwdMemberRes.body.user.timezone).toBe('Asia/Kolkata');

    // Auto-generated employee can log in immediately with returned temporary password
    const autoLoginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({
        email: 'autopwd@acme.local',
        password: autoPwdMemberRes.body.generatedPassword,
      })
      .expect(200);
    const autoAccess = autoLoginRes.body.tokens.accessToken;

    // Regular project team member cannot grant deadline extensions -> 403 even if task creator
    await request(server)
      .post(`/api/v1/companies/${acmeId}/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${aliceAccess}`)
      .send({ memberMembershipIds: [autoPwdMemberRes.body.id] })
      .expect(201);

    const empTaskRes = await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks`)
      .set('Authorization', `Bearer ${autoAccess}`)
      .send({
        projectId,
        title: 'Team Task No Self Extension',
        assigneeMembershipId: autoPwdMemberRes.body.id,
        deadline: futureTwoDays,
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/companies/${acmeId}/tasks/${empTaskRes.body.id}/extensions`)
      .set('Authorization', `Bearer ${autoAccess}`)
      .send({
        newDeadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        reason: 'Self extend attempt',
      })
      .expect(403);

    // Read notifications older than 24h are hidden & pruned
    prisma.notifications.push({
      id: '11111111-1111-4111-8111-111111111111',
      companyId: acmeId,
      recipientMembershipId: autoPwdMemberRes.body.id,
      type: 'TASK_ASSIGNED',
      entityType: 'task',
      entityId: empTaskRes.body.id,
      title: 'Expired Read Notification',
      body: 'Read 25h ago',
      payload: null,
      isRead: true,
      readAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000),
    });
    const notifAutoRes = await request(server)
      .get(`/api/v1/companies/${acmeId}/notifications`)
      .set('Authorization', `Bearer ${autoAccess}`)
      .expect(200);
    expect(
      notifAutoRes.body.items.some(
        (n: { title: string }) => n.title === 'Expired Read Notification',
      ),
    ).toBe(false);
  });
});
