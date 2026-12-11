import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    fileParallelism: false,
    testTimeout: 15000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://testuser:testpassword@localhost:5433/event_booking_test?schema=public',
      JWT_SECRET: 'test-jwt-secret-key-min-32-characters-long',
      JWT_EXPIRES_IN: '1d',
      GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
      SMTP_HOST: '',
      SMTP_PORT: '587',
      SMTP_USER: '',
      SMTP_PASS: '',
      SMTP_FROM: 'noreply@eventbook.local'
    }
  }
});