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
    if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.NODE_ENV !== 'test') {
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

  async sendMail(payload: EmailPayload): Promise<void> {
    if (!this.transporter) {
      if (env.NODE_ENV !== 'test') {
        console.log(`[MAILER FALLBACK] To: ${payload.to} | Subject: ${payload.subject} | Body: ${payload.text}`);
      }
      return;
    }

    await this.transporter.sendMail({
      from: env.SMTP_FROM,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html
    });
  }
}

export const mailer = new MailerService();