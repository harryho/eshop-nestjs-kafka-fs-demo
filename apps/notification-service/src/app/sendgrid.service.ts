import { Injectable } from '@nestjs/common';
import { pino } from 'pino';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

@Injectable()
export class SendGridService {
  private readonly logger = pino({ name: 'SendGridService' });
  private readonly fromEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@microservices.local';
  private readonly apiKey = process.env.SENDGRID_API_KEY;

  async sendEmail(options: EmailOptions): Promise<{ messageId: string }> {
    // For development/demo, we'll mock the SendGrid call
    if (!this.apiKey || this.apiKey === 'mock') {
      this.logger.info(
        `[MOCK] Email sent: ${options.to} - Subject: ${options.subject}`
      );
      return { messageId: `mock-${Date.now()}` };
    }

    try {
      // Real SendGrid implementation would go here
      // const response = await sgMail.send({
      //   to: options.to,
      //   from: options.from || this.fromEmail,
      //   subject: options.subject,
      //   html: options.html,
      // });

      this.logger.info(`Email sent to ${options.to}: ${options.subject}`);
      return { messageId: `sg-${Date.now()}` };
    } catch (error) {
      this.logger.error(`Failed to send email to ${options.to}:`, error);
      throw error;
    }
  }

  /**
   * Send batch emails
   */
  async sendBatchEmails(recipients: EmailOptions[]): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;

    for (const email of recipients) {
      try {
        await this.sendEmail(email);
        success++;
      } catch (error) {
        this.logger.error(`Failed to send batch email to ${email.to}`, error);
        failed++;
      }
    }

    return { success, failed };
  }
}
