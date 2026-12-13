import { BookingStatus, DiscountType, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

interface LockedEventRow {
  id: string;
  eventDate: Date;
  bookingOpensAt: Date | null;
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
    couponCode: string | null;
    discountAmount: Prisma.Decimal;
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
      discountAmount: Number(booking.discountAmount),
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

  async bookTickets(userId: string, eventId: string, tickets: number, couponCode?: string) {
    const booking = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT "id", "eventDate", "bookingOpensAt", "ticketPrice", "seatsAvailable"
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

      if (event.bookingOpensAt && new Date(event.bookingOpensAt) > new Date()) {
        throw new AppError('Ticket booking has not opened yet for this event', 400);
      }

      if (event.seatsAvailable < tickets) {
        throw new AppError(
          `Not enough seats available. Requested ${tickets}, available ${event.seatsAvailable}`,
          400
        );
      }

      const unitPrice = Number(event.ticketPrice);
      const subtotal = Number((unitPrice * tickets).toFixed(2));
      let discountAmount = 0;
      let appliedCode: string | null = null;

      if (couponCode) {
        const coupon = await tx.coupon.findUnique({ where: { code: couponCode } });
        if (!coupon || !coupon.isActive) {
          throw new AppError('Invalid or inactive promo code', 400);
        }
        if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
          throw new AppError('This promo code has expired', 400);
        }
        if (coupon.usedCount >= coupon.maxUses) {
          throw new AppError('This promo code has reached its redemption limit', 400);
        }

        const val = Number(coupon.discountValue);
        const rawDiscount =
          coupon.discountType === DiscountType.PERCENTAGE ? (subtotal * val) / 100 : val;
        discountAmount = Math.min(subtotal, Number(rawDiscount.toFixed(2)));
        appliedCode = coupon.code;

        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } }
        });
      }

      const finalTotal = Number((subtotal - discountAmount).toFixed(2));

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } }
      });

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: new Prisma.Decimal(finalTotal.toFixed(2)),
          couponCode: appliedCode,
          discountAmount: new Prisma.Decimal(discountAmount.toFixed(2)),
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