import { BookingStatus, Event } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { EventSearchFilters, EventsRepository } from './events.repository.js';

export class EventsService {
  constructor(private readonly repo = new EventsRepository()) {}

  private formatEvent(event: Event) {
    return {
      ...event,
      ticketPrice: Number(event.ticketPrice)
    };
  }

  async createEvent(input: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: Date;
    bookingOpensAt?: Date | null;
    ticketPrice: number;
    seatsAvailable: number;
    imageUrl?: string | null;
  }) {
    const existing = await this.repo.findByEventCode(input.eventCode);
    if (existing) {
      throw new AppError(`Event code '${input.eventCode}' already exists`, 409);
    }

    const event = await this.repo.create(input);
    return { event: this.formatEvent(event) };
  }

  async listUpcomingEvents() {
    const events = await this.repo.findUpcoming(new Date());
    return { events: events.map((e) => this.formatEvent(e)) };
  }

  async searchEvents(filters: EventSearchFilters) {
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new AppError('minPrice cannot be greater than maxPrice', 400);
    }

    const events = await this.repo.searchUpcoming(new Date(), filters);
    return { events: events.map((e) => this.formatEvent(e)) };
  }

  async updateEvent(
    id: string,
    input: {
      eventCode?: string;
      name?: string;
      venue?: string;
      category?: string;
      eventDate?: Date;
      bookingOpensAt?: Date | null;
      ticketPrice?: number;
      seatsAvailable?: number;
      imageUrl?: string | null;
    }
  ) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const collision = await this.repo.findByEventCode(input.eventCode);
      if (collision) {
        throw new AppError(`Event code '${input.eventCode}' already exists`, 409);
      }
    }

    const updated = await this.repo.update(id, input);
    return { event: this.formatEvent(updated) };
  }

  async addSeats(id: string, seats: number) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const updated = await this.repo.incrementSeats(id, seats);
    return { event: this.formatEvent(updated) };
  }

  async deleteEvent(id: string) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const bookingCount = await this.repo.countBookings(id);
    if (bookingCount > 0) {
      throw new AppError('Cannot delete an event that has existing booking records', 409);
    }

    await this.repo.delete(id);
    return { message: 'Event deleted successfully' };
  }

  async getAdminOverview() {
    const [events, allBookings, totalWaitlist] = await Promise.all([
      prisma.event.findMany({
        include: {
          bookings: { where: { status: BookingStatus.CONFIRMED } },
          _count: { select: { reminders: true } }
        },
        orderBy: { eventDate: 'asc' }
      }),
      prisma.booking.findMany({
        include: {
          user: { select: { name: true, email: true } },
          event: { select: { eventCode: true, name: true, venue: true, eventDate: true } }
        },
        orderBy: { bookedAt: 'desc' }
      }),
      prisma.eventReminder.count()
    ]);

    const confirmedBookings = allBookings.filter((b) => b.status === BookingStatus.CONFIRMED);
    const totalRevenue = Number(
      confirmedBookings.reduce((sum, b) => sum + Number(b.totalPrice), 0).toFixed(2)
    );
    const totalTicketsSold = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
    const totalSeatsEmpty = events.reduce((sum, e) => sum + e.seatsAvailable, 0);
    const totalCapacity = totalTicketsSold + totalSeatsEmpty;
    const occupancyRate =
      totalCapacity > 0 ? Math.round((totalTicketsSold / totalCapacity) * 100) : 0;

    // Group stats by category
    const categoryMap = new Map<
      string,
      { category: string; eventsCount: number; ticketsSold: number; revenue: number }
    >();

    for (const ev of events) {
      const key = ev.category.toLowerCase();
      const prev = categoryMap.get(key) || {
        category: key,
        eventsCount: 0,
        ticketsSold: 0,
        revenue: 0
      };
      const evTickets = ev.bookings.reduce((s, b) => s + b.tickets, 0);
      const evRevenue = ev.bookings.reduce((s, b) => s + Number(b.totalPrice), 0);
      categoryMap.set(key, {
        category: key,
        eventsCount: prev.eventsCount + 1,
        ticketsSold: prev.ticketsSold + evTickets,
        revenue: Number((prev.revenue + evRevenue).toFixed(2))
      });
    }

    return {
      summary: {
        totalEvents: events.length,
        totalRevenue,
        totalTicketsSold,
        totalSeatsEmpty,
        occupancyRate,
        totalWaitlist
      },
      categoryBreakdown: Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue),
      recentBookings: allBookings.slice(0, 50).map((b) => ({
        id: b.id,
        refCode: b.id.slice(0, 8).toUpperCase(),
        attendeeName: b.user.name,
        attendeeEmail: b.user.email,
        eventCode: b.event.eventCode,
        eventName: b.event.name,
        venue: b.event.venue,
        eventDate: b.event.eventDate,
        tickets: b.tickets,
        couponCode: b.couponCode || null,
        totalPrice: Number(b.totalPrice),
        status: b.status,
        bookedAt: b.bookedAt
      }))
    };
  }

  async getEventAnalytics(id: string) {
    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        bookings: {
          include: {
            user: { select: { id: true, name: true, email: true } }
          },
          orderBy: { bookedAt: 'desc' }
        },
        _count: { select: { reminders: true } }
      }
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    const confirmed = event.bookings.filter((b) => b.status === BookingStatus.CONFIRMED);
    const cancelled = event.bookings.filter((b) => b.status === BookingStatus.CANCELLED);

    const ticketsBooked = confirmed.reduce((sum, b) => sum + b.tickets, 0);
    const totalCapacity = ticketsBooked + event.seatsAvailable;
    const fillRatePercent =
      totalCapacity > 0 ? Math.round((ticketsBooked / totalCapacity) * 100) : 0;
    const revenueCollected = Number(
      confirmed.reduce((sum, b) => sum + Number(b.totalPrice), 0).toFixed(2)
    );
    const totalDiscounts = Number(
      confirmed.reduce((sum, b) => sum + Number(b.discountAmount), 0).toFixed(2)
    );

    return {
      event: this.formatEvent(event),
      metrics: {
        ticketsBooked,
        seatsEmpty: event.seatsAvailable,
        totalCapacity,
        fillRatePercent,
        revenueCollected,
        totalDiscounts,
        cancelledBookingsCount: cancelled.length,
        waitlistCount: event._count.reminders
      },
      bookings: event.bookings.map((b) => ({
        id: b.id,
        refCode: b.id.slice(0, 8).toUpperCase(),
        attendeeName: b.user.name,
        attendeeEmail: b.user.email,
        tickets: b.tickets,
        couponCode: b.couponCode || '-',
        discountAmount: Number(b.discountAmount),
        totalPrice: Number(b.totalPrice),
        status: b.status,
        bookedAt: b.bookedAt
      }))
    };
  }

  async toggleReminder(userId: string, eventId: string) {
    const event = await this.repo.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    const existing = await prisma.eventReminder.findUnique({
      where: { userId_eventId: { userId, eventId } }
    });

    if (existing) {
      await prisma.eventReminder.delete({ where: { id: existing.id } });
      return { subscribed: false, message: 'Reminder removed' };
    }

    await prisma.eventReminder.create({ data: { userId, eventId } });
    return { subscribed: true, message: 'We will notify you for this event' };
  }

  async getUserReminders(userId: string) {
    const reminders = await prisma.eventReminder.findMany({
      where: { userId },
      select: { eventId: true }
    });
    return { eventIds: reminders.map((r) => r.eventId) };
  }
}