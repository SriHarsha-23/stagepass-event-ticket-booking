import { AuthProvider, OtpPurpose, Prisma, User } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

export class AuthRepository {
  async findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async createUser(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  }

  async updateUser(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return prisma.user.update({ where: { id }, data });
  }

  async invalidateActiveOtps(userId: string, purpose: OtpPurpose): Promise<void> {
    await prisma.otpToken.updateMany({
      where: { userId, purpose, used: false },
      data: { used: true }
    });
  }

  async createOtpToken(data: {
    userId: string;
    codeHash: string;
    purpose: OtpPurpose;
    expiresAt: Date;
  }) {
    return prisma.otpToken.create({ data });
  }

  async findLatestActiveOtp(userId: string, purpose: OtpPurpose) {
    return prisma.otpToken.findFirst({
      where: { userId, purpose, used: false },
      orderBy: { createdAt: 'desc' }
    });
  }

  async incrementOtpAttempts(id: string) {
    return prisma.otpToken.update({
      where: { id },
      data: { attempts: { increment: 1 } }
    });
  }

  async markOtpUsed(id: string) {
    return prisma.otpToken.update({
      where: { id },
      data: { used: true }
    });
  }
}