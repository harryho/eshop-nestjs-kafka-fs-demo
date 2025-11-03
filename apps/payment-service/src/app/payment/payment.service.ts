import { Injectable, Logger, Inject } from '@nestjs/common';
import { ClientKafka, EventPattern, Payload } from '@nestjs/microservices';
import { StripeService } from './stripe.service.js';

// Import event types from common library
interface OrderStatusChangedEvent {
  eventType: 'OrderStatusChanged';
  orderId: string;
  previousStatus: string | null;
  currentStatus: string;
  lineItems: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
  totals: {
    subtotal: number;
    tax: number;
    shipping: number;
    grandTotal: number;
  };
  customerId: string;
  occurredAt: string;
  traceId: string;
  correlationId: string;
  version: number;
  retry: any | null;
}

interface PaymentProcessedEvent {
  eventType: 'PaymentProcessed';
  paymentId: string;
  orderId: string;
  status: 'SUCCEEDED' | 'FAILED';
  amount: number;
  currency: string;
  method: string;
  processor: string;
  processorRef: string;
  customerId: string;
  occurredAt: string;
  traceId: string;
  correlationId: string;
  version: number;
  retry: any | null;
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly processedPayments = new Map<string, boolean>();

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
    private readonly stripeService: StripeService,
  ) {}

  /**
   * Handle OrderStatusChanged events and process payments
   * Implements idempotency to prevent duplicate charges
   */
  @EventPattern('OrderStatusChanged')
  async handleOrderStatusChanged(@Payload() event: OrderStatusChangedEvent) {
    this.logger.log(`Received OrderStatusChanged event for order ${event.orderId}, status: ${event.currentStatus}`);

    // Only process orders with PLACED status
    if (event.currentStatus !== 'PLACED') {
      this.logger.debug(`Ignoring order ${event.orderId} with status ${event.currentStatus}`);
      return;
    }

    const idempotencyKey = `payment-${event.orderId}`;

    // Check if already processed (in-memory cache for quick lookup)
    if (this.processedPayments.has(idempotencyKey)) {
      this.logger.warn(`Duplicate payment request for order ${event.orderId}, skipping`);
      return;
    }

    try {
      // Process payment with PSP
      const chargeResponse = await this.stripeService.charge({
        amount: event.totals.grandTotal,
        currency: 'AUD',
        orderId: event.orderId,
        customerId: event.customerId,
        idempotencyKey,
      });

      this.logger.log(
        `Payment processed for order ${event.orderId}: ${chargeResponse.status}, txn: ${chargeResponse.transactionId}`
      );

      // Mark as processed to prevent duplicates
      this.processedPayments.set(idempotencyKey, true);

      // Emit PaymentProcessed event with full REQ.md §5.1 schema
      const paymentProcessedEvent: PaymentProcessedEvent = {
        eventType: 'PaymentProcessed',
        paymentId: chargeResponse.transactionId,
        orderId: event.orderId,
        status: chargeResponse.success ? 'SUCCEEDED' : 'FAILED',
        amount: event.totals.grandTotal,
        currency: 'AUD',
        method: 'CARD',
        processor: 'Stripe',
        processorRef: chargeResponse.transactionId,
        customerId: event.customerId,
        occurredAt: new Date().toISOString(),
        traceId: event.traceId,
        correlationId: event.orderId,
        version: 1,
        retry: null, // Producer initializes as null per REQ.md §5
      };

      // Publish to Kafka
      await this.publishEvent('PaymentProcessed', paymentProcessedEvent);

      this.logger.log(`PaymentProcessed event published for order ${event.orderId}`);
    } catch (error) {
      this.logger.error(`Payment processing failed for order ${event.orderId}:`, error);
      
      // Emit failed payment event
      const failedEvent: PaymentProcessedEvent = {
        eventType: 'PaymentProcessed',
        paymentId: `failed_${Date.now()}`,
        orderId: event.orderId,
        status: 'FAILED',
        amount: event.totals.grandTotal,
        currency: 'AUD',
        method: 'CARD',
        processor: 'Stripe',
        processorRef: '',
        customerId: event.customerId,
        occurredAt: new Date().toISOString(),
        traceId: event.traceId,
        correlationId: event.orderId,
        version: 1,
        retry: null,
      };

      await this.publishEvent('PaymentProcessed', failedEvent);
      
      // In production, this would trigger retry logic
      throw error;
    }
  }

  private async publishEvent(topic: string, event: any): Promise<void> {
    try {
      await this.kafkaClient.emit(topic, {
        key: event.orderId,
        value: JSON.stringify(event),
        headers: {
          eventId: event.paymentId,
          eventType: event.eventType,
          traceId: event.traceId,
          correlationId: event.correlationId,
        },
      }).toPromise();
    } catch (error) {
      this.logger.error(`Failed to publish event to topic ${topic}:`, error);
      throw error;
    }
  }

  /**
   * Get payment status for an order
   */
  async getPaymentStatus(orderId: string): Promise<{ processed: boolean }> {
    const idempotencyKey = `payment-${orderId}`;
    return {
      processed: this.processedPayments.has(idempotencyKey),
    };
  }
}
