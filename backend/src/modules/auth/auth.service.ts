import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { AuthProvider, OtpPurpose, User } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import { mailer } from '../../utils/mailer.js';
import { AuthRepository } from './auth.repository.js';

const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MINUTES = 10;

export class AuthService {
  private readonly googleClient: OAuth2Client;

  constructor(private readonly repo = new AuthRepository()) {
    this.googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  }

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      provider: user.provider,
      isVerified: user.isVerified,
      createdAt: user.createdAt
    };
  }

  private signToken(user: User): string {
    return jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );
  }

  private generateSixDigitCode(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  private hashCode(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }

  async register(input: { name: string; email: string; password: string }) {
    const existing = await this.repo.findUserByEmail(input.email);
    const passwordHash = await bcrypt.hash(input.password, 10);

    if (existing) {
      // If user was auto-created via passwordless OTP without a password, allow completing registration
      if (!existing.passwordHash) {
        const updated = await this.repo.updateUser(existing.id, {
          name: input.name,
          passwordHash
        });
        return {
          token: this.signToken(updated),
          user: this.sanitizeUser(updated)
        };
      }
      throw new AppError('Email is already registered', 409);
    }

    const user = await this.repo.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      provider: AuthProvider.LOCAL
    });

    return {
      token: this.signToken(user),
      user: this.sanitizeUser(user)
    };
  }

  async login(input: { email: string; password: string }) {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user || !user.passwordHash) {
      throw new AppError('Invalid email or password', 401);
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401);
    }

    return {
      token: this.signToken(user),
      user: this.sanitizeUser(user)
    };
  }

  async requestLoginOtp(input: { email: string; name?: string }) {
    let user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      const derivedName = input.name || input.email.split('@')[0];
      user = await this.repo.createUser({
        email: input.email,
        name: derivedName,
        provider: AuthProvider.LOCAL
      });
    }

    await this.repo.invalidateActiveOtps(user.id, OtpPurpose.LOGIN_OTP);

    const code = this.generateSixDigitCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await this.repo.createOtpToken({
      userId: user.id,
      codeHash: this.hashCode(code),
      purpose: OtpPurpose.LOGIN_OTP,
      expiresAt
    });

    const mailResult = await mailer.sendMail({
      to: user.email,
      subject: 'Your StagePass Login OTP',
      text: `Your one-time login code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`
    });
    const delivered = Boolean(mailResult?.delivered);

    return {
      message: delivered
        ? 'OTP sent to your email address'
        : 'OTP generated (SMTP not configured — use preview code below)',
      ...(env.NODE_ENV === 'development' && !delivered ? { devOtp: code } : {})
    };
  }

  async verifyLoginOtp(input: { email: string; otp: string }) {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    const tokenRecord = await this.repo.findLatestActiveOtp(user.id, OtpPurpose.LOGIN_OTP);
    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    if (tokenRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError('Too many failed attempts. Please request a new OTP.', 429);
    }

    if (tokenRecord.codeHash !== this.hashCode(input.otp)) {
      await this.repo.incrementOtpAttempts(tokenRecord.id);
      throw new AppError('Invalid or expired OTP', 400);
    }

    await this.repo.markOtpUsed(tokenRecord.id);
    const verifiedUser = user.isVerified
      ? user
      : await this.repo.updateUser(user.id, { isVerified: true });

    return {
      token: this.signToken(verifiedUser),
      user: this.sanitizeUser(verifiedUser)
    };
  }

  async forgotPassword(input: { email: string }) {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      return { message: 'If an account exists, a reset code has been sent.' };
    }

    await this.repo.invalidateActiveOtps(user.id, OtpPurpose.PASSWORD_RESET);

    const code = this.generateSixDigitCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await this.repo.createOtpToken({
      userId: user.id,
      codeHash: this.hashCode(code),
      purpose: OtpPurpose.PASSWORD_RESET,
      expiresAt
    });

    const mailResult = await mailer.sendMail({
      to: user.email,
      subject: 'StagePass Password Reset Code',
      text: `Your password reset code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`
    });
    const delivered = Boolean(mailResult?.delivered);

    return {
      message: delivered
        ? 'Reset code sent to your email address.'
        : 'Reset code generated (SMTP not configured — use preview code below).',
      ...(env.NODE_ENV === 'development' && !delivered ? { devOtp: code } : {})
    };
  }

  async resetPassword(input: { email: string; otp: string; newPassword: string }) {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError('Invalid or expired reset code', 400);
    }

    const tokenRecord = await this.repo.findLatestActiveOtp(user.id, OtpPurpose.PASSWORD_RESET);
    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new AppError('Invalid or expired reset code', 400);
    }

    if (tokenRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError('Too many failed attempts. Please request a new reset code.', 429);
    }

    if (tokenRecord.codeHash !== this.hashCode(input.otp)) {
      await this.repo.incrementOtpAttempts(tokenRecord.id);
      throw new AppError('Invalid or expired reset code', 400);
    }

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    await this.repo.markOtpUsed(tokenRecord.id);
    await this.repo.updateUser(user.id, { passwordHash });

    return { message: 'Password updated successfully' };
  }

  async googleLogin(credential: string) {
    if (!env.GOOGLE_CLIENT_ID) {
      throw new AppError('Google OAuth is not configured on the server', 503);
    }

    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: credential,
        audience: env.GOOGLE_CLIENT_ID
      });
      payload = ticket.getPayload();
    } catch {
      throw new AppError('Invalid Google credential', 401);
    }

    if (!payload || !payload.email) {
      throw new AppError('Google account email not available', 401);
    }

    const email = payload.email.toLowerCase();
    let user = await this.repo.findUserByEmail(email);

    if (!user) {
      user = await this.repo.createUser({
        email,
        name: payload.name || email.split('@')[0],
        googleId: payload.sub,
        provider: AuthProvider.GOOGLE,
        isVerified: true
      });
    } else if (!user.googleId) {
      user = await this.repo.updateUser(user.id, {
        googleId: payload.sub,
        isVerified: true
      });
    }

    return {
      token: this.signToken(user),
      user: this.sanitizeUser(user)
    };
  }

  async getProfile(userId: string) {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return { user: this.sanitizeUser(user) };
  }
}