import { Injectable, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { SendGridService } from './sendgrid.service.js';
import { pino } from 'pino';
import { v4 as uuidv4 } from 'uuid';

interface OrderStatusChangedEvent {
  eventType: 'OrderStatusChanged';
  orderId: string;
  status: string;
  customerId: string;
  customerEmail: string;
  totalAmount?: { amount: number; currency: string };
  occurredAt: string;
  traceId?: string;
  correlationId?: string;
}

interface PaymentProcessedEvent {
  eventType: 'PaymentProcessed';
  paymentId: string;
  orderId: string;
  status: 'SUCCEEDED' | 'FAILED';
  amount: number;
  currency: string;
  customerId: string;
  customerEmail?: string;
  occurredAt: string;
  traceId?: string;
  correlationId?: string;
}

interface NotificationRecord {
  id: string;
  orderId: string;
  customerId: string;
  email: string;
  type: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  retryCount: number;
  lastError?: string;
  createdAt: Date;
  sentAt?: Date;
}

@Injectable()
export class NotificationService {
  private readonly logger = pino({ name: 'NotificationService' });
  private readonly sendGridService: SendGridService;
  private notificationHistory = new Map<string, NotificationRecord>();
  private customerRateLimits = new Map<string, { count: number; resetAt: number }>();
  private readonly RATE_LIMIT_PER_MINUTE = 100;
  private readonly MAX_RETRIES = 3;

  constructor(sendGridService: SendGridService) {
    this.sendGridService = sendGridService;
  }

  /**
   * Handle OrderStatusChanged events
   * Send notifications for order confirmation and completion
   */
  @EventPattern('OrderStatusChanged')
  async handleOrderStatusChanged(@Payload() event: OrderStatusChangedEvent) {
    this.logger.info(
      `Received OrderStatusChanged event for order ${event.orderId}, status: ${event.status}`
    );

    // Only notify on specific status changes
    if (event.status === 'PLACED') {
      await this.sendOrderConfirmation(event);
    } else if (event.status === 'COMPLETED') {
      await this.sendShipmentNotification(event);
    } else if (event.status === 'CANCELLED') {
      await this.sendCancellationNotification(event);
    }
  }

  /**
   * Handle PaymentProcessed events
   * Send payment confirmation or failure notifications
   */
  @EventPattern('PaymentProcessed')
  async handlePaymentProcessed(@Payload() event: PaymentProcessedEvent) {
    this.logger.info(
      `Received PaymentProcessed event for payment ${event.paymentId}, status: ${event.status}`
    );

    if (event.status === 'SUCCEEDED') {
      await this.sendPaymentSuccessNotification(event);
    } else if (event.status === 'FAILED') {
      await this.sendPaymentFailureNotification(event);
    }
  }

  private async sendOrderConfirmation(event: OrderStatusChangedEvent) {
    const notificationId = uuidv4();

    // Check rate limit
    if (!this.checkRateLimit(event.customerId)) {
      this.logger.warn(
        `Rate limit exceeded for customer ${event.customerId}. Notification delayed.`
      );
      return;
    }

    try {
      const record: NotificationRecord = {
        id: notificationId,
        orderId: event.orderId,
        customerId: event.customerId,
        email: event.customerEmail,
        type: 'ORDER_CONFIRMATION',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
      };

      this.notificationHistory.set(notificationId, record);

      const template = this.getOrderConfirmationTemplate(event);

      await this.sendGridService.sendEmail({
        to: event.customerEmail,
        subject: `Order Confirmation #${event.orderId}`,
        html: template,
      });

      record.status = 'SENT';
      record.sentAt = new Date();

      this.logger.info(
        `Order confirmation sent to ${event.customerEmail} for order ${event.orderId}`
      );
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private async sendPaymentSuccessNotification(event: PaymentProcessedEvent) {
    const notificationId = uuidv4();

    if (!this.checkRateLimit(event.customerId)) {
      this.logger.warn(
        `Rate limit exceeded for customer ${event.customerId}. Notification delayed.`
      );
      return;
    }

    try {
      const record: NotificationRecord = {
        id: notificationId,
        orderId: event.orderId,
        customerId: event.customerId,
        email: event.customerEmail || `${event.customerId}@example.com`,
        type: 'PAYMENT_SUCCESS',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
      };

      this.notificationHistory.set(notificationId, record);

      const template = this.getPaymentSuccessTemplate(event);

      await this.sendGridService.sendEmail({
        to: record.email,
        subject: `Payment Confirmation for Order #${event.orderId}`,
        html: template,
      });

      record.status = 'SENT';
      record.sentAt = new Date();

      this.logger.info(
        `Payment success notification sent to ${record.email} for order ${event.orderId}`
      );
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private async sendPaymentFailureNotification(event: PaymentProcessedEvent) {
    const notificationId = uuidv4();

    if (!this.checkRateLimit(event.customerId)) {
      this.logger.warn(
        `Rate limit exceeded for customer ${event.customerId}. Notification delayed.`
      );
      return;
    }

    try {
      const record: NotificationRecord = {
        id: notificationId,
        orderId: event.orderId,
        customerId: event.customerId,
        email: event.customerEmail || `${event.customerId}@example.com`,
        type: 'PAYMENT_FAILURE',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
      };

      this.notificationHistory.set(notificationId, record);

      const template = this.getPaymentFailureTemplate(event);

      await this.sendGridService.sendEmail({
        to: record.email,
        subject: `Payment Failed for Order #${event.orderId}`,
        html: template,
      });

      record.status = 'SENT';
      record.sentAt = new Date();

      this.logger.warn(
        `Payment failure notification sent to ${record.email} for order ${event.orderId}`
      );
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private async sendShipmentNotification(event: OrderStatusChangedEvent) {
    const notificationId = uuidv4();

    if (!this.checkRateLimit(event.customerId)) {
      this.logger.warn(
        `Rate limit exceeded for customer ${event.customerId}. Notification delayed.`
      );
      return;
    }

    try {
      const record: NotificationRecord = {
        id: notificationId,
        orderId: event.orderId,
        customerId: event.customerId,
        email: event.customerEmail,
        type: 'SHIPMENT_NOTIFICATION',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
      };

      this.notificationHistory.set(notificationId, record);

      const template = this.getShipmentTemplate(event);

      await this.sendGridService.sendEmail({
        to: event.customerEmail,
        subject: `Your Order #${event.orderId} is Shipped!`,
        html: template,
      });

      record.status = 'SENT';
      record.sentAt = new Date();

      this.logger.info(
        `Shipment notification sent to ${event.customerEmail} for order ${event.orderId}`
      );
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private async sendCancellationNotification(event: OrderStatusChangedEvent) {
    const notificationId = uuidv4();

    if (!this.checkRateLimit(event.customerId)) {
      this.logger.warn(
        `Rate limit exceeded for customer ${event.customerId}. Notification delayed.`
      );
      return;
    }

    try {
      const record: NotificationRecord = {
        id: notificationId,
        orderId: event.orderId,
        customerId: event.customerId,
        email: event.customerEmail,
        type: 'CANCELLATION',
        status: 'PENDING',
        retryCount: 0,
        createdAt: new Date(),
      };

      this.notificationHistory.set(notificationId, record);

      const template = this.getCancellationTemplate(event);

      await this.sendGridService.sendEmail({
        to: event.customerEmail,
        subject: `Order #${event.orderId} Cancelled`,
        html: template,
      });

      record.status = 'SENT';
      record.sentAt = new Date();

      this.logger.info(
        `Cancellation notification sent to ${event.customerEmail} for order ${event.orderId}`
      );
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private async handleNotificationError(notificationId: string, error: unknown) {
    const record = this.notificationHistory.get(notificationId);
    if (!record) return;

    record.retryCount++;
    record.lastError = error instanceof Error ? error.message : String(error);

    if (record.retryCount < this.MAX_RETRIES) {
      const delay = Math.pow(2, record.retryCount) * 1000; // Exponential backoff
      this.logger.warn(
        `Notification failed (${record.type}), retry ${record.retryCount}/${this.MAX_RETRIES} after ${delay}ms`
      );

      setTimeout(() => {
        this.retryNotification(notificationId);
      }, delay);
    } else {
      record.status = 'FAILED';
      this.logger.error(
        `Notification failed after ${this.MAX_RETRIES} retries: ${record.type} for order ${record.orderId}`
      );
    }
  }

  private async retryNotification(notificationId: string) {
    const record = this.notificationHistory.get(notificationId);
    if (!record) return;

    try {
      // Get the original event details and retry sending
      // For demo purposes, we'll just log the retry
      this.logger.info(`Retrying notification ${notificationId}`);
    } catch (error) {
      await this.handleNotificationError(notificationId, error);
    }
  }

  private checkRateLimit(customerId: string): boolean {
    const now = Date.now();
    const limit = this.customerRateLimits.get(customerId);

    if (!limit || limit.resetAt < now) {
      // Reset limit window
      this.customerRateLimits.set(customerId, {
        count: 1,
        resetAt: now + 60000, // 1 minute
      });
      return true;
    }

    if (limit.count >= this.RATE_LIMIT_PER_MINUTE) {
      return false;
    }

    limit.count++;
    return true;
  }

  private getOrderConfirmationTemplate(event: OrderStatusChangedEvent): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h1>Order Confirmation</h1>
          <p>Thank you for your order!</p>
          <p><strong>Order ID:</strong> ${event.orderId}</p>
          <p><strong>Customer:</strong> ${event.customerId}</p>
          ${event.totalAmount ? `<p><strong>Total:</strong> ${event.totalAmount.currency} ${event.totalAmount.amount}</p>` : ''}
          <p>Your order has been placed and is being processed.</p>
          <p>Best regards,<br/>The Order Team</p>
        </body>
      </html>
    `;
  }

  private getPaymentSuccessTemplate(event: PaymentProcessedEvent): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h1>Payment Confirmed</h1>
          <p>Your payment has been successfully processed!</p>
          <p><strong>Order ID:</strong> ${event.orderId}</p>
          <p><strong>Amount:</strong> ${event.currency} ${event.amount}</p>
          <p><strong>Payment ID:</strong> ${event.paymentId}</p>
          <p>Your order is now confirmed and will be shipped soon.</p>
          <p>Best regards,<br/>The Payment Team</p>
        </body>
      </html>
    `;
  }

  private getPaymentFailureTemplate(event: PaymentProcessedEvent): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h1>Payment Failed</h1>
          <p>We encountered an issue processing your payment.</p>
          <p><strong>Order ID:</strong> ${event.orderId}</p>
          <p><strong>Amount:</strong> ${event.currency} ${event.amount}</p>
          <p>Please try again or contact our support team.</p>
          <p>Best regards,<br/>The Payment Team</p>
        </body>
      </html>
    `;
  }

  private getShipmentTemplate(event: OrderStatusChangedEvent): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h1>Your Order is Shipped!</h1>
          <p>Great news! Your order is on its way.</p>
          <p><strong>Order ID:</strong> ${event.orderId}</p>
          <p>You will receive a tracking number shortly.</p>
          <p>Thank you for your business!</p>
          <p>Best regards,<br/>The Logistics Team</p>
        </body>
      </html>
    `;
  }

  private getCancellationTemplate(event: OrderStatusChangedEvent): string {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h1>Order Cancelled</h1>
          <p>Your order has been cancelled as requested.</p>
          <p><strong>Order ID:</strong> ${event.orderId}</p>
          <p>If you have questions, please contact our support team.</p>
          <p>Best regards,<br/>The Customer Service Team</p>
        </body>
      </html>
    `;
  }

  /**
   * Get notification status for admin
   */
  getNotificationStatus(notificationId: string): NotificationRecord | null {
    return this.notificationHistory.get(notificationId) || null;
  }

  /**
   * Get notifications for a customer
   */
  getCustomerNotifications(customerId: string): NotificationRecord[] {
    return Array.from(this.notificationHistory.values()).filter(
      (record) => record.customerId === customerId
    );
  }
}
