import { Injectable, NotFoundException } from '@nestjs/common';
import { LeadStatus, Prisma } from '@prisma/client';
import { TenantContext } from '../common/interfaces/auth-context.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto, EventsQueryDto, UpdateEventDto } from './dto/events.dto';

const ownerSelect = {
  id: true,
  user: { select: { id: true, fullName: true, email: true } },
};

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(companyId: string, query: EventsQueryDto) {
    const where: Prisma.EventWhereInput = {
      companyId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { location: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const events = await this.prisma.event.findMany({
      where,
      orderBy: { startsAt: 'desc' },
      include: {
        owner: { select: ownerSelect },
        _count: { select: { leads: true } },
      },
    });

    const wonByEvent = await this.prisma.lead.groupBy({
      by: ['eventId'],
      where: {
        companyId,
        eventId: { in: events.map((e) => e.id) },
        status: LeadStatus.WON,
      },
      _count: true,
    });
    const wonMap = new Map(wonByEvent.map((r) => [r.eventId, r._count]));

    return events.map((e) => ({
      ...e,
      leadsCaptured: e._count.leads,
      wonLeads: wonMap.get(e.id) ?? 0,
    }));
  }

  async getAnalytics(companyId: string) {
    const events = await this.list(companyId, {});
    const summary = events.reduce(
      (acc, ev) => {
        acc.totalEvents += 1;
        acc.totalCapacity += ev.capacity;
        acc.totalAttendees += ev.attendees;
        acc.totalLeadsCaptured += ev.leadsCaptured;
        acc.totalInterested += ev.interestedCount;
        acc.totalFinalized += ev.finalizedCount;
        acc.totalWonLeads += ev.wonLeads;
        return acc;
      },
      {
        totalEvents: 0,
        totalCapacity: 0,
        totalAttendees: 0,
        totalLeadsCaptured: 0,
        totalInterested: 0,
        totalFinalized: 0,
        totalWonLeads: 0,
      },
    );

    return {
      summary,
      events: events.map((e) => ({
        id: e.id,
        name: e.name,
        type: e.type,
        status: e.status,
        startsAt: e.startsAt,
        capacity: e.capacity,
        attendees: e.attendees,
        leadsCaptured: e.leadsCaptured,
        interestedCount: e.interestedCount,
        finalizedCount: e.finalizedCount,
        wonLeads: e.wonLeads,
        conversionRate:
          e.leadsCaptured > 0
            ? Number(((e.wonLeads / e.leadsCaptured) * 100).toFixed(1))
            : 0,
      })),
    };
  }

  async create(companyId: string, dto: CreateEventDto, tenant: TenantContext) {
    return this.prisma.event.create({
      data: {
        companyId,
        ownerMembershipId: dto.ownerMembershipId ?? tenant.membershipId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        type: dto.type,
        status: dto.status,
        location: dto.location?.trim() || null,
        startsAt: new Date(dto.startsAt),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        capacity: dto.capacity ?? 0,
        attendees: dto.attendees ?? 0,
        interestedCount: dto.interestedCount ?? 0,
        finalizedCount: dto.finalizedCount ?? 0,
      },
      include: { owner: { select: ownerSelect } },
    });
  }

  async update(companyId: string, eventId: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, companyId },
    });
    if (!existing) throw new NotFoundException('Event not found in this company');

    return this.prisma.event.update({
      where: { id: eventId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.location !== undefined
          ? { location: dto.location?.trim() || null }
          : {}),
        ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
        ...(dto.endsAt !== undefined
          ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null }
          : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.attendees !== undefined ? { attendees: dto.attendees } : {}),
        ...(dto.interestedCount !== undefined
          ? { interestedCount: dto.interestedCount }
          : {}),
        ...(dto.finalizedCount !== undefined
          ? { finalizedCount: dto.finalizedCount }
          : {}),
      },
      include: { owner: { select: ownerSelect } },
    });
  }

  async remove(companyId: string, eventId: string) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, companyId },
    });
    if (!existing) throw new NotFoundException('Event not found in this company');
    await this.prisma.event.delete({ where: { id: eventId } });
    return { deleted: true, id: eventId };
  }
}
