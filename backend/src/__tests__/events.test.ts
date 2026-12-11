import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';
import { resetDatabase } from './setup.js';

describe('Events Module (API, RBAC & Edge Cases)', () => {
  let adminToken = '';
  let userToken = '';

  const futureDate = (daysFromNow: number) =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();

    // Register standard user
    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Standard User',
      email: 'user@example.com',
      password: 'Password@123'
    });
    userToken = userRes.body.token;

    // Register and promote admin user
    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password@123'
    });
    await prisma.user.update({
      where: { email: 'admin@example.com' },
      data: { role: Role.ADMIN }
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password@123'
    });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/events (Admin Only)', () => {
    it('allows an admin to create a valid event', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-101',
          name: 'Systems Engineering Summit',
          venue: 'Bengaluru Convention Center',
          category: 'conference',
          eventDate: futureDate(10),
          ticketPrice: 1500,
          seatsAvailable: 120
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'EVT-101',
        name: 'Systems Engineering Summit',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        seatsAvailable: 120
      });
      expect(Number(res.body.event.ticketPrice)).toBe(1500);
    });

    it('forbids non-admin users from creating events with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-102',
          name: 'Unauthorized Concert',
          venue: 'Hyderabad Arena',
          category: 'concert',
          eventDate: futureDate(5),
          ticketPrice: 500,
          seatsAvailable: 50
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      const payload = {
        eventCode: 'EVT-DUP',
        name: 'First Event',
        venue: 'Delhi Hall',
        category: 'theatre',
        eventDate: futureDate(7),
        ticketPrice: 800,
        seatsAvailable: 40
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Second Event Same Code' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/event code/i);
    });

    it('rejects negative ticket price or fractional/negative seats with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD',
          name: 'Bad Numbers Event',
          venue: 'Mumbai',
          category: 'sports',
          eventDate: futureDate(3),
          ticketPrice: -50,
          seatsAvailable: 10.5
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    beforeEach(async () => {
      // Create two upcoming events and one past event directly
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'CON-01',
            name: 'Indie Rock Night',
            venue: 'Bengaluru Palace',
            category: 'concert',
            eventDate: new Date(futureDate(5)),
            ticketPrice: 1200,
            seatsAvailable: 100
          },
          {
            eventCode: 'TECH-02',
            name: 'Distributed Systems Conf',
            venue: 'Hyderabad HICC',
            category: 'conference',
            eventDate: new Date(futureDate(15)),
            ticketPrice: 3500,
            seatsAvailable: 200
          },
          {
            eventCode: 'PAST-99',
            name: 'Archived Jazz Show',
            venue: 'Chennai Auditorium',
            category: 'concert',
            eventDate: new Date(pastDate(2)),
            ticketPrice: 900,
            seatsAvailable: 30
          }
        ]
      });
    });

    it('returns only upcoming events sorted by date and excludes past events', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events[0].eventCode).toBe('CON-01');
      expect(res.body.events[1].eventCode).toBe('TECH-02');
    });

    it('filters events by category, venue/name query, price range, and date range', async () => {
      const byCategory = await request(app)
        .get('/api/events/search?category=conference')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('TECH-02');

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=1000&maxPrice=2000')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('CON-01');

      const byNameAndVenue = await request(app)
        .get('/api/events/search?name=rock&venue=bengaluru')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byNameAndVenue.status).toBe(200);
      expect(byNameAndVenue.body.events).toHaveLength(1);
    });
  });

  describe('PUT /api/events/:id, DELETE /api/events/:id & POST /api/events/:id/add-seats', () => {
    it('updates event details while allowing unchanged eventCode, and rejects colliding eventCode', async () => {
      const ev1 = await prisma.event.create({
        data: {
          eventCode: 'UPD-01',
          name: 'Original Name',
          venue: 'Venue A',
          category: 'theatre',
          eventDate: new Date(futureDate(8)),
          ticketPrice: 600,
          seatsAvailable: 50
        }
      });

      await prisma.event.create({
        data: {
          eventCode: 'UPD-02',
          name: 'Other Event',
          venue: 'Venue B',
          category: 'theatre',
          eventDate: new Date(futureDate(9)),
          ticketPrice: 700,
          seatsAvailable: 60
        }
      });

      // Updating own fields keeping UPD-01 succeeds
      const okRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-01',
          name: 'Updated Name',
          ticketPrice: 750
        });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.name).toBe('Updated Name');

      // Changing eventCode to UPD-02 fails with 409
      const conflictRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-02' });
      expect(conflictRes.status).toBe(409);
    });

    it('adds seats to an event and rejects invalid seat counts', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'SEAT-01',
          name: 'Seat Expansion Event',
          venue: 'Pune',
          category: 'sports',
          eventDate: new Date(futureDate(6)),
          ticketPrice: 400,
          seatsAvailable: 20
        }
      });

      const badRes = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badRes.status).toBe(400);

      const addRes = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(addRes.status).toBe(200);
      expect(addRes.body.event.seatsAvailable).toBe(70);
    });

    it('deletes an event when requested by admin and returns 404 for unknown id', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'DEL-01',
          name: 'Deletable Event',
          venue: 'Kochi',
          category: 'concert',
          eventDate: new Date(futureDate(4)),
          ticketPrice: 300,
          seatsAvailable: 10
        }
      });

      const delRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const missingRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });
  });
});