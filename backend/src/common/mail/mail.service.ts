import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export interface SendCredentialsEmailInput {
  to: string;
  fullName: string;
  companyName: string;
  roleLabel: string;
  password: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransporter() {
    const host = process.env.SMTP_HOST?.trim();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    if (!host || !user || !pass) {
      return null;
    }

    const port = Number(process.env.SMTP_PORT || '587');
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  async sendWelcomeCredentials(input: SendCredentialsEmailInput): Promise<boolean> {
    const transporter = this.createTransporter();
    const appUrl =
      process.env.APP_PUBLIC_URL?.trim() || 'https://task-api.manasrai.tech';
    const subject = `Your TaskFlow Workspace Account (${input.companyName})`;
    const text = [
      `Hi ${input.fullName},`,
      '',
      `You have been invited to ${input.companyName} on TaskFlow as ${input.roleLabel}.`,
      '',
      `Login Email: ${input.to}`,
      `Temporary Password: ${input.password}`,
      `Workspace URL: ${appUrl}`,
      '',
      'Please sign in and change your password under Settings after first login.',
    ].join('\n');

    if (!transporter) {
      if (process.env.NODE_ENV !== 'test') {
        this.logger.log(
          `[SMTP not configured] Welcome credentials generated for ${input.to} (${input.companyName})`,
        );
      }
      return false;
    }

    const from =
      process.env.SMTP_FROM?.trim() ||
      process.env.SMTP_USER?.trim() ||
      'noreply@taskflow.local';

    try {
      await transporter.sendMail({
        from,
        to: input.to,
        subject,
        text,
      });
      return true;
    } catch (err) {
      this.logger.warn(
        `Failed to send welcome email to ${input.to}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }
}
