import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

async function bootstrap() {
  await prisma.$connect();
  console.log('Connected to PostgreSQL database');

  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});