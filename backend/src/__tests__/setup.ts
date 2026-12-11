import { prisma } from '../config/prisma.js';

export async function resetDatabase() {
  await prisma.booking.deleteMany();
  await prisma.otpToken.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}