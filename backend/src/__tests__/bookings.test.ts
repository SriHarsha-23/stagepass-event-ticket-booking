import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';
import { resetDatabase } from './setup.js';

describe('Bookings Module (Transactions, Concurrency & Edge Cases)', () => {
  let userOneToken = '';
  let userTwoToken = '';
  let upcomingEventId = '';
  let pastEventId = '';

  const futureDate = (daysFromNow: number) =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetDatabase();

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Alice Buyer',
      email: 'alice@example.com',
      password: 'Password@123'
    });
    userOneToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Bob Buyer',
      email: 'bob@example.com',
      password: 'Password@123'
    });
    userTwoToken = u2.body.token;

    const upcoming = await prisma.event.create({
      data: {
        eventCode: 'BOOK-01',
        name: 'Cloud Architecture Workshop',
        venue: 'Bengaluru Tech Park',
        category: 'conference',
        eventDate: futureDate(10),
        ticketPrice: 1250,
        seatsAvailable: 5
      }
    });
    upcomingEventId = upcoming.id;

    const past = await prisma.event.create({
      data: {
        eventCode: 'PAST-01',
        name: 'Expired Meetup',
        venue: 'Hyderabad Hub',
        category: 'conference',
        eventDate: pastDate(1),
        ticketPrice: 500,
        seatsAvailable: 20
      }
    });
    pastEventId = past.id;
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, deducts seatsAvailable, and snapshots totalPrice', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        eventId: upcomingEventId,
        tickets: 2,
        totalPrice: 2500,
        status: 'CONFIRMED'
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(updatedEvent?.seatsAvailable).toBe(3);

      // Admin changes ticket price later -> historical booking totalPrice must remain 2500
      await prisma.event.update({
        where: { id: upcomingEventId },
        data: { ticketPrice: 2000 }
      });

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(2500);
    });

    it('rejects non-integer, zero, or negative ticket counts without altering seats', async () => {
      for (const badTickets of [0, -2, 1.5, 'two']) {
        const res = await request(app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
      }

      const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(event?.seatsAvailable).toBe(5);
    });

    it('rejects booking when requested tickets exceed seatsAvailable', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 6 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/enough seats|available/i);

      const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(event?.seatsAvailable).toBe(5);
    });

    it('rejects booking for an event that has already passed', async () => {
      const res = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
    });

    it('prevents overbooking under concurrent parallel requests (race condition test)', async () => {
      // Event has 5 seats. Fire 4 parallel requests each asking for 2 tickets (8 requested total).
      // Strictly 2 requests must succeed (21) and 2 must fail (400), leaving 1 seat available.
      const requests = [userOneToken, userTwoToken, userOneToken, userTwoToken].map((token) =>
        request(app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 })
      );

      const responses = await Promise.all(requests);
      const successes = responses.filter((r) => r.status === 201);
      const failures = responses.filter((r) => r.status === 400);

      expect(successes).toHaveLength(2);
      expect(failures).toHaveLength(2);

      const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(event?.seatsAvailable).toBe(1);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('allows only the booking owner to cancel before event starts and restores seats once', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      const bookingId = bookRes.body.booking.id;

      // Another user cannot cancel Alice's booking
      const forbiddenRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(forbiddenRes.status).toBe(403);

      // Alice cancels her booking -> seats restored from 2 back to 5
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');

      const eventAfterCancel = await prisma.event.findUnique({ where: { id: upcomingEventId } });
      expect(eventAfterCancel?.seatsAvailable).toBe(5);

      // Second cancellation attempt must fail and NOT double-refund seats
      const doubleCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(doubleCancelRes.status).toBe(400);

      const eventAfterDoubleCancel = await prisma.event.findUnique({
        where: { id: upcomingEventId }
      });
      expect(eventAfterDoubleCancel?.seatsAvailable).toBe(5);
    });

    it('rejects cancellation after the event start time has passed', async () => {
      const alice = await prisma.user.findUniqueOrThrow({ where: { email: 'alice@example.com' } });
      const pastBooking = await prisma.booking.create({
        data: {
          userId: alice.id,
          eventId: pastEventId,
          tickets: 2,
          totalPrice: 1000,
          status: 'CONFIRMED'
        }
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${pastBooking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);
    });
  });
});