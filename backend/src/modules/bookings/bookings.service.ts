import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

interface LockedEventRow {
  id: string;
  eventDate: Date;
  ticketPrice: Prisma.Decimal;
  seatsAvailable: number;
}

export class BookingsService {
  private formatBooking(booking: {
    id: string;
    userId: string;
    eventId: string;
    tickets: number;
    totalPrice: Prisma.Decimal;
    bookedAt: Date;
    status: BookingStatus;
    event?: {
      id: string;
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      eventDate: Date;
      ticketPrice: Prisma.Decimal;
    };
  }) {
    return {
      ...booking,
      totalPrice: Number(booking.totalPrice),
      ...(booking.event
        ? {
            event: {
              ...booking.event,
              ticketPrice: Number(booking.event.ticketPrice)
            }
          }
        : {})
    };
  }

  async bookTickets(userId: string, eventId: string, tickets: number) {
    const booking = await prisma.$transaction(async (tx) => {
      // Lock the event row until transaction commits so concurrent bookings serialize cleanly
      const rows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT "id", "eventDate", "ticketPrice", "seatsAvailable"
        FROM "Event"
        WHERE "id" = ${eventId}
        FOR UPDATE
      `;

      const event = rows[0];
      if (!event) {
        throw new AppError('Event not found', 404);
      }

      if (new Date(event.eventDate) <= new Date()) {
        throw new AppError('Cannot book tickets for a past event', 400);
      }

      if (event.seatsAvailable < tickets) {
        throw new AppError(
          `Not enough seats available. Requested ${tickets}, available ${event.seatsAvailable}`,
          400
        );
      }

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } }
      });

      const unitPrice = Number(event.ticketPrice);
      const totalPrice = new Prisma.Decimal((unitPrice * tickets).toFixed(2));

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED
        },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              category: true,
              eventDate: true,
              ticketPrice: true
            }
          }
        }
      });
    });

    return { booking: this.formatBooking(booking) };
  }

  async getUserBookings(userId: string) {
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            eventDate: true,
            ticketPrice: true
          }
        }
      },
      orderBy: { bookedAt: 'desc' }
    });

    return { bookings: bookings.map((b) => this.formatBooking(b)) };
  }

  async cancelBooking(userId: string, bookingId: string) {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              category: true,
              eventDate: true,
              ticketPrice: true
            }
          }
        }
      });

      if (!existing) {
        throw new AppError('Booking not found', 404);
      }

      if (existing.userId !== userId) {
        throw new AppError('You are not authorized to cancel this booking', 403);
      }

      if (existing.status === BookingStatus.CANCELLED) {
        throw new AppError('Booking is already cancelled', 400);
      }

      if (new Date(existing.event.eventDate) <= new Date()) {
        throw new AppError('Cannot cancel a booking after the event has started', 400);
      }

      await tx.event.update({
        where: { id: existing.eventId },
        data: { seatsAvailable: { increment: existing.tickets } }
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              category: true,
              eventDate: true,
              ticketPrice: true
            }
          }
        }
      });
    });

    return { booking: this.formatBooking(updated) };
  }
}