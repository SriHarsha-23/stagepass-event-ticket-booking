import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('Admin@1234', 10);
  const userPassword = await bcrypt.hash('User@1234', 10);

  await prisma.user.upsert({
    where: { email: 'admin@eventdesk.io' },
    update: {},
    create: {
      email: 'admin@eventdesk.io',
      name: 'EventDesk Admin',
      passwordHash: adminPassword,
      role: Role.ADMIN,
      isVerified: true
    }
  });

  await prisma.user.upsert({
    where: { email: 'user@eventdesk.io' },
    update: {},
    create: {
      email: 'user@eventdesk.io',
      name: 'Sri Harsha',
      passwordHash: userPassword,
      role: Role.USER,
      isVerified: true
    }
  });

  const daysAhead = (d: number) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

  const sampleEvents = [
    {
      eventCode: 'SYS-2026',
      name: 'Distributed Systems & Rust Con',
      venue: 'NIMHANS Convention Centre, Bengaluru',
      category: 'conference',
      eventDate: daysAhead(7),
      ticketPrice: 1499,
      seatsAvailable: 85
    },
    {
      eventCode: 'IND-808',
      name: 'Deccan Indie & Synth Live',
      venue: 'Shilpakala Vedika, Hyderabad',
      category: 'concert',
      eventDate: daysAhead(12),
      ticketPrice: 799,
      seatsAvailable: 42
    },
    {
      eventCode: 'THR-404',
      name: 'The Glass Menagerie — Stage Production',
      venue: 'Chowdiah Memorial Hall, Bengaluru',
      category: 'theatre',
      eventDate: daysAhead(18),
      ticketPrice: 550,
      seatsAvailable: 16
    },
    {
      eventCode: 'SPT-101',
      name: 'Southern Open Badminton Finals',
      venue: 'Gachibowli Indoor Stadium, Hyderabad',
      category: 'sports',
      eventDate: daysAhead(24),
      ticketPrice: 650,
      seatsAvailable: 140
    }
  ];

  for (const ev of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {},
      create: ev
    });
  }

  console.log('Seed completed: admin@eventdesk.io (Admin@1234) & user@eventdesk.io (User@1234)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });