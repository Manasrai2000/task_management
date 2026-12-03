import { CompanyRole, PrismaClient, RecordStatus, TaskStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Password@123', 10);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@platform.local' },
    update: {},
    create: {
      email: 'superadmin@platform.local',
      passwordHash,
      fullName: 'Platform Super Admin',
      timezone: 'Asia/Kolkata',
      isSuperAdmin: true,
      status: RecordStatus.ACTIVE,
    },
  });

  const acme = await prisma.company.upsert({
    where: { slug: 'acme-corp' },
    update: {},
    create: {
      name: 'Acme Corp',
      slug: 'acme-corp',
      status: RecordStatus.ACTIVE,
      settings: { create: {} },
    },
  });

  const globex = await prisma.company.upsert({
    where: { slug: 'globex-inc' },
    update: {},
    create: {
      name: 'Globex Inc',
      slug: 'globex-inc',
      status: RecordStatus.ACTIVE,
      settings: { create: {} },
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@acme.local' },
    update: {},
    create: {
      email: 'admin@acme.local',
      passwordHash,
      fullName: 'Alice Admin',
      timezone: 'Asia/Kolkata',
      isSuperAdmin: false,
      status: RecordStatus.ACTIVE,
    },
  });

  // Multi-company admin: admin of Acme AND admin of Globex
  const adminAcmeMembership = await prisma.companyMembership.upsert({
    where: { companyId_userId: { companyId: acme.id, userId: adminUser.id } },
    update: {},
    create: {
      companyId: acme.id,
      userId: adminUser.id,
      role: CompanyRole.COMPANY_ADMIN,
      designation: 'Head of Operations',
      status: RecordStatus.ACTIVE,
    },
  });

  await prisma.companyMembership.upsert({
    where: { companyId_userId: { companyId: globex.id, userId: adminUser.id } },
    update: {},
    create: {
      companyId: globex.id,
      userId: adminUser.id,
      role: CompanyRole.COMPANY_ADMIN,
      designation: 'Advisory Admin',
      status: RecordStatus.ACTIVE,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@acme.local' },
    update: {},
    create: {
      email: 'manager@acme.local',
      passwordHash,
      fullName: 'Bob Manager',
      timezone: 'Asia/Kolkata',
      status: RecordStatus.ACTIVE,
    },
  });

  const managerMembership = await prisma.companyMembership.upsert({
    where: { companyId_userId: { companyId: acme.id, userId: managerUser.id } },
    update: {},
    create: {
      companyId: acme.id,
      userId: managerUser.id,
      role: CompanyRole.EMPLOYEE,
      designation: 'Engineering Manager',
      status: RecordStatus.ACTIVE,
    },
  });

  const employeeUser = await prisma.user.upsert({
    where: { email: 'employee@acme.local' },
    update: {},
    create: {
      email: 'employee@acme.local',
      passwordHash,
      fullName: 'Charlie Employee',
      timezone: 'Asia/Kolkata',
      status: RecordStatus.ACTIVE,
    },
  });

  const employeeMembership = await prisma.companyMembership.upsert({
    where: { companyId_userId: { companyId: acme.id, userId: employeeUser.id } },
    update: {},
    create: {
      companyId: acme.id,
      userId: employeeUser.id,
      role: CompanyRole.EMPLOYEE,
      designation: 'Backend Engineer',
      managerMembershipId: managerMembership.id,
      status: RecordStatus.ACTIVE,
    },
  });

  const existingSeedProject = await prisma.project.findFirst({
    where: { companyId: acme.id, name: 'Platform Launch' },
  });

  const seedProject =
    existingSeedProject ??
    (await prisma.project.create({
      data: {
        companyId: acme.id,
        name: 'Platform Launch',
        description: 'Core web admin panel and mobile delivery milestone',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T23:59:59.000Z'),
        createdByMembershipId: adminAcmeMembership.id,
        owners: {
          create: [
            { membershipId: adminAcmeMembership.id },
            { membershipId: managerMembership.id },
          ],
        },
        members: {
          create: [
            { membershipId: adminAcmeMembership.id },
            { membershipId: managerMembership.id },
            { membershipId: employeeMembership.id },
          ],
        },
      },
    }));

  const existingTaskCount = await prisma.task.count({
    where: { projectId: seedProject.id },
  });

  if (existingTaskCount === 0) {
    const parentTask = await prisma.task.create({
      data: {
        companyId: acme.id,
        projectId: seedProject.id,
        title: 'Build Auth & Multi-Tenant API',
        description: 'Implement JWT access + rotating refresh tokens and RBAC policies',
        notes: 'Keep Swagger docs up to date for mobile team',
        assigneeMembershipId: employeeMembership.id,
        createdByMembershipId: managerMembership.id,
        status: TaskStatus.IN_PROGRESS,
        originalDeadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        currentDeadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.task.create({
      data: {
        companyId: acme.id,
        projectId: seedProject.id,
        parentTaskId: parentTask.id,
        title: 'Write Refresh Token Reuse Detection Tests',
        assigneeMembershipId: employeeMembership.id,
        createdByMembershipId: managerMembership.id,
        status: TaskStatus.IN_PROGRESS,
        originalDeadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        currentDeadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    });

    const pastDeadline = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const delayedTask = await prisma.task.create({
      data: {
        companyId: acme.id,
        projectId: seedProject.id,
        title: 'Configure Production Push Certificates',
        description: 'APNs & FCM credentials for mobile notifications',
        assigneeMembershipId: employeeMembership.id,
        createdByMembershipId: adminAcmeMembership.id,
        status: TaskStatus.DELAYED,
        originalDeadline: pastDeadline,
        currentDeadline: pastDeadline,
        wasDelayed: true,
        delayedAt: pastDeadline,
        isBlocked: true,
        blocks: {
          create: {
            companyId: acme.id,
            blockedByMembershipId: employeeMembership.id,
            blockingMembershipId: managerMembership.id,
            reason: 'Waiting for Apple Developer team invite approval',
          },
        },
      },
    });

    await prisma.taskDelayReason.create({
      data: {
        companyId: acme.id,
        taskId: delayedTask.id,
        submittedByMembershipId: employeeMembership.id,
        reason: 'Apple Developer team invite is still pending approval from IT.',
      },
    });

    await prisma.task.create({
      data: {
        companyId: acme.id,
        projectId: seedProject.id,
        title: 'Prepare Mobile QA Test Matrix',
        createdByMembershipId: adminAcmeMembership.id,
        status: TaskStatus.UNASSIGNED,
        originalDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        currentDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  const existingDelayReasonCount = await prisma.taskDelayReason.count({
    where: { companyId: acme.id },
  });
  if (existingDelayReasonCount === 0) {
    const delayed = await prisma.task.findFirst({
      where: { companyId: acme.id, status: TaskStatus.DELAYED },
    });
    if (delayed) {
      await prisma.taskDelayReason.create({
        data: {
          companyId: acme.id,
          taskId: delayed.id,
          submittedByMembershipId: employeeMembership.id,
          reason: 'Apple Developer team invite is still pending approval from IT.',
        },
      });
    }
  }

  console.log('Seed completed:', {
    superAdmin: superAdmin.email,
    companies: [acme.slug, globex.slug],
    adminUser: adminUser.email,
    managerUser: managerUser.email,
    employeeUser: employeeUser.email,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
