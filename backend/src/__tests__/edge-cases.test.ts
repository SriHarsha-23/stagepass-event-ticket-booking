import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';
import { resetDatabase } from './setup.js';

describe('Extended Features & Hidden Edge Cases', () => {
  let adminToken = '';
  let userToken = '';

  const futureDate = (daysFromNow: number) =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();
    await prisma.coupon.deleteMany();

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Edge User',
      email: 'edgeuser@example.com',
      password: 'Password@123'
    });
    userToken = userRes.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'Edge Admin',
      email: 'edgeadmin@example.com',
      password: 'Password@123'
    });
    await prisma.user.update({
      where: { email: 'edgeadmin@example.com' },
      data: { role: Role.ADMIN }
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'edgeadmin@example.com',
      password: 'Password@123'
    });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.coupon.deleteMany();
    await prisma.$disconnect();
  });

  it('applies valid promo coupon at booking, enforces maxUses limit, and reflects in admin analytics & CSV export', async () => {
    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PROMO-01',
        name: 'Promo Concert',
        venue: 'Hyderabad Arena',
        category: 'concert',
        eventDate: futureDate(10),
        ticketPrice: 1000,
        seatsAvailable: 10
      });
    const eventId = evRes.body.event.id;

    // Admin creates single-use 25% off coupon
    const cpRes = await request(app)
      .post('/api/coupons')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'VIP25',
        discountType: 'PERCENTAGE',
        discountValue: 25,
        maxUses: 1
      });
    expect(cpRes.status).toBe(201);

    // User books 2 tickets (2000 - 25% = 1500)
    const book1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2, couponCode: 'VIP25' });
    expect(book1.status).toBe(201);
    expect(book1.body.booking.totalPrice).toBe(1500);
    expect(book1.body.booking.discountAmount).toBe(500);

    // Second booking using exhausted single-use coupon is rejected
    const book2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1, couponCode: 'VIP25' });
    expect(book2.status).toBe(400);
    expect(book2.body.error).toMatch(/limit/i);

    // Admin analytics reflects ticketsBooked=2, seatsEmpty=8, revenueCollected=1500
    const analytics = await request(app)
      .get(`/api/events/${eventId}/analytics`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.metrics).toMatchObject({
      ticketsBooked: 2,
      seatsEmpty: 8,
      revenueCollected: 1500,
      totalDiscounts: 500
    });

    // Per-event CSV export returns downloadable CSV containing attendee and coupon data
    const csvRes = await request(app)
      .get(`/api/events/${eventId}/export`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('PROMO-01');
    expect(csvRes.text).toContain('VIP25');
    expect(csvRes.text).toContain('edgeuser@example.com');
  });

  it('prevents booking before bookingOpensAt window and supports Notify Me reminder toggle', async () => {
    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SCHED-01',
        name: 'Scheduled Drop Show',
        venue: 'Bengaluru Arena',
        category: 'concert',
        eventDate: futureDate(15),
        bookingOpensAt: futureDate(2),
        ticketPrice: 800,
        seatsAvailable: 50
      });
    const eventId = evRes.body.event.id;

    // Booking before bookingOpensAt must be rejected
    const earlyBook = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(earlyBook.status).toBe(400);
    expect(earlyBook.body.error).toMatch(/not opened/i);

    // User subscribes to Notify Me reminder
    const subRes = await request(app)
      .post(`/api/events/${eventId}/notify`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(subRes.status).toBe(200);
    expect(subRes.body.subscribed).toBe(true);
  });

  it('blocks admin from deleting an event that has existing bookings (409 Conflict)', async () => {
    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LOCK-DEL',
        name: 'Booked Event',
        venue: 'Chennai',
        category: 'sports',
        eventDate: futureDate(5),
        ticketPrice: 400,
        seatsAvailable: 20
      });
    const eventId = evRes.body.event.id;

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const delRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(409);
  });
});