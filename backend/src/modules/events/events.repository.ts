import { Event, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export class EventsRepository {
  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  }

  async create(data: Prisma.EventCreateInput): Promise<Event> {
    return prisma.event.create({ data });
  }

  async update(id: string, data: Prisma.EventUpdateInput): Promise<Event> {
    return prisma.event.update({ where: { id }, data });
  }

  async incrementSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } }
    });
  }

  async countBookings(eventId: string): Promise<number> {
    return prisma.booking.count({ where: { eventId } });
  }

  async delete(id: string): Promise<void> {
    await prisma.event.delete({ where: { id } });
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: { eventDate: { gt: now } },
      orderBy: { eventDate: 'asc' }
    });
  }

  async searchUpcoming(now: Date, filters: EventSearchFilters): Promise<Event[]> {
    const dateFilter: Prisma.DateTimeFilter = { gt: now };
    if (filters.startDate && filters.startDate > now) {
      dateFilter.gte = filters.startDate;
    }
    if (filters.endDate) {
      dateFilter.lte = filters.endDate;
    }

    const priceFilter: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) priceFilter.gte = filters.minPrice;
    if (filters.maxPrice !== undefined) priceFilter.lte = filters.maxPrice;

    return prisma.event.findMany({
      where: {
        eventDate: dateFilter,
        ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
        ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
        ...(filters.category
          ? { category: { equals: filters.category, mode: 'insensitive' } }
          : {}),
        ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
          ? { ticketPrice: priceFilter }
          : {})
      },
      orderBy: { eventDate: 'asc' }
    });
  }
}