import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';
import { resetDatabase } from './setup.js';
import { mailer } from '../utils/mailer.js';

describe('Authentication Module (API & Edge Cases)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user with valid data and returns a JWT token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Harsha',
        email: 'harsha@example.com',
        password: 'Password@123'
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toMatchObject({
        name: 'Harsha',
        email: 'harsha@example.com',
        role: 'USER'
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Harsha',
        email: 'harsha@example.com',
        password: 'Password@123'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Harsha Duplicate',
        email: 'HARSHA@example.com',
        password: 'Password@123'
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it('rejects weak passwords or invalid email format with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123'
      });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Harsha',
        email: 'harsha@example.com',
        password: 'Password@123'
      });
    });

    it('logs in an existing user with valid credentials and returns JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'harsha@example.com',
        password: 'Password@123'
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('harsha@example.com');
    });

    it('rejects invalid password with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'harsha@example.com',
        password: 'WrongPassword@123'
      });

      expect(res.status).toBe(401);
    });

    it('rejects non-existent user with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'Password@123'
      });

      expect(res.status).toBe(401);
    });
  });

  describe('OTP Passwordless Login Flow', () => {
    it('sends an OTP to email and logs in user (auto-creating if new) upon valid verification', async () => {
      let capturedOtp = '';
      vi.spyOn(mailer, 'sendMail').mockImplementation(async (payload) => {
        const match = payload.text.match(/\b(\d{6})\b/);
        if (match) capturedOtp = match[1];
      });

      const reqRes = await request(app).post('/api/auth/otp/request').send({
        email: 'otpuser@example.com',
        name: 'OTP User'
      });

      expect(reqRes.status).toBe(200);
      expect(capturedOtp).toHaveLength(6);

      const verifyRes = await request(app).post('/api/auth/otp/verify').send({
        email: 'otpuser@example.com',
        otp: capturedOtp
      });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.token).toBeDefined();
      expect(verifyRes.body.user.email).toBe('otpuser@example.com');

      // Reusing the same OTP must fail
      const replayRes = await request(app).post('/api/auth/otp/verify').send({
        email: 'otpuser@example.com',
        otp: capturedOtp
      });
      expect(replayRes.status).toBe(400);
    });

    it('locks OTP after 5 failed attempts', async () => {
      vi.spyOn(mailer, 'sendMail').mockResolvedValue();

      await request(app).post('/api/auth/otp/request').send({
        email: 'brute@example.com'
      });

      for (let i = 0; i < 5; i++) {
        const badRes = await request(app).post('/api/auth/otp/verify').send({
          email: 'brute@example.com',
          otp: '000000'
        });
        expect(badRes.status).toBe(400);
      }

      const sixthRes = await request(app).post('/api/auth/otp/verify').send({
        email: 'brute@example.com',
        otp: '000000'
      });
      expect(sixthRes.status).toBe(429);
    });
  });

  describe('Forgot & Reset Password Flow', () => {
    it('resets password via email OTP and allows login with new password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Reset User',
        email: 'reset@example.com',
        password: 'OldPassword@123'
      });

      let resetCode = '';
      vi.spyOn(mailer, 'sendMail').mockImplementation(async (payload) => {
        const match = payload.text.match(/\b(\d{6})\b/);
        if (match) resetCode = match[1];
      });

      const forgotRes = await request(app).post('/api/auth/forgot-password').send({
        email: 'reset@example.com'
      });
      expect(forgotRes.status).toBe(200);
      expect(resetCode).toHaveLength(6);

      const resetRes = await request(app).post('/api/auth/reset-password').send({
        email: 'reset@example.com',
        otp: resetCode,
        newPassword: 'NewPassword@456'
      });
      expect(resetRes.status).toBe(200);

      // Old password fails
      const oldLogin = await request(app).post('/api/auth/login').send({
        email: 'reset@example.com',
        password: 'OldPassword@123'
      });
      expect(oldLogin.status).toBe(401);

      // New password succeeds
      const newLogin = await request(app).post('/api/auth/login').send({
        email: 'reset@example.com',
        password: 'NewPassword@456'
      });
      expect(newLogin.status).toBe(200);
    });
  });

  describe('GET /api/auth/me (Protected Route)', () => {
    it('returns authenticated user profile when valid Bearer token is provided', async () => {
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Profile User',
        email: 'profile@example.com',
        password: 'Password@123'
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${regRes.body.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user.email).toBe('profile@example.com');
    });

    it('rejects missing or tampered token with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(res.status).toBe(401);
    });
  });
});