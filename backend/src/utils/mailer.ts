import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

class MailerService {
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    const hasRealCredentials =
      env.SMTP_HOST &&
      env.SMTP_USER &&
      env.SMTP_PASS &&
      !env.SMTP_USER.includes('your-email') &&
      !env.SMTP_PASS.includes('your-16-char');

    if (hasRealCredentials && env.NODE_ENV !== 'test') {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS
        }
      });
    }
  }

  async sendMail(payload: EmailPayload): Promise<{ delivered: boolean }> {
    if (!this.transporter) {
      if (env.NODE_ENV !== 'test') {
        console.log(`\n[DEV MAIL] To: ${payload.to} | ${payload.subject}\n${payload.text}\n`);
      }
      return { delivered: false };
    }

    try {
      await this.transporter.sendMail({
        from: env.SMTP_FROM,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html
      });
      return { delivered: true };
    } catch (err) {
      if (env.NODE_ENV !== 'test') {
        console.warn('[SMTP WARNING] Failed to send via SMTP, falling back to console log:', (err as Error).message);
        console.log(`\n[DEV MAIL FALLBACK] To: ${payload.to} | ${payload.subject}\n${payload.text}\n`);
      }
      return { delivered: false };
    }
  }
}

export const mailer = new MailerService();