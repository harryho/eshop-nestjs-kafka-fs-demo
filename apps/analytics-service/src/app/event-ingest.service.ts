import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { PrismaService } from './prisma.service.js';
import { pino } from 'pino';

const logger = pino({ name: 'EventIngestService' });

interface BaseEvent {
  eventType: string;
  occurredAt: string;
  traceId?: string;
  correlationId?: string;
}

interface OrderStatusChangedEvent extends BaseEvent {
  eventType: 'OrderStatusChanged';
  orderId: string;
  status: string;
  customerId: string;
  orderDetails?: {
    totalAmount?: { amount: number; currency: string };
    items?: Array<{ productId: string; productName: string; quantity: number }>;
  };
}

interface PaymentProcessedEvent extends BaseEvent {
  eventType: 'PaymentProcessed';
  paymentId: string;
  orderId: string;
  status: 'SUCCEEDED' | 'FAILED';
  amount: number;
  currency: string;
  customerId: string;
}

interface InventoryAdjustedEvent extends BaseEvent {
  eventType: 'InventoryAdjusted';
  productId: string;
  warehouseId: string;
  quantityChange: number;
  reason: string;
  orderId?: string;
}

interface StockLevelChangedEvent extends BaseEvent {
  eventType: 'StockLevelChanged';
  productId: string;
  warehouseId: string;
  previousLevel: number;
  newLevel: number;
  orderId?: string;
}

@Injectable()
export class EventIngestService implements OnModuleInit {
  private eventBatch: any[] = [];
  private readonly BATCH_SIZE = 100;
  private readonly BATCH_INTERVAL = 5000; // 5 seconds
  private batchTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    // Start batch processing timer
    this.batchTimer = setInterval(() => {
      this.flushBatch();
    }, this.BATCH_INTERVAL);

    logger.info('Event ingest service initialized with batch processing');
  }

  /**
   * Handle OrderStatusChanged events
   */
  @EventPattern('OrderStatusChanged')
  async handleOrderStatusChanged(@Payload() event: OrderStatusChangedEvent) {
    logger.debug(`Ingesting OrderStatusChanged event: ${event.orderId}`);

    this.addToBatch({
      eventType: 'OrderStatusChanged',
      eventData: event,
      orderId: event.orderId,
      customerId: event.customerId,
      amount: event.orderDetails?.totalAmount?.amount,
      currency: event.orderDetails?.totalAmount?.currency,
      status: event.status,
      occurredAt: new Date(event.occurredAt),
    });

    // Update aggregations
    await this.updateOrderMetrics(event);
    await this.updateCustomerMetrics(event);
    if (event.orderDetails?.items) {
      await this.updateProductMetrics(event);
    }
  }

  /**
   * Handle PaymentProcessed events
   */
  @EventPattern('PaymentProcessed')
  async handlePaymentProcessed(@Payload() event: PaymentProcessedEvent) {
    logger.debug(`Ingesting PaymentProcessed event: ${event.paymentId}`);

    this.addToBatch({
      eventType: 'PaymentProcessed',
      eventData: event,
      orderId: event.orderId,
      customerId: event.customerId,
      amount: event.amount,
      currency: event.currency,
      status: event.status,
      occurredAt: new Date(event.occurredAt),
    });

    // Update payment metrics
    await this.updatePaymentMetrics(event);
  }

  /**
   * Handle InventoryAdjusted events
   */
  @EventPattern('InventoryAdjusted')
  async handleInventoryAdjusted(@Payload() event: InventoryAdjustedEvent) {
    logger.debug(`Ingesting InventoryAdjusted event: ${event.productId}`);

    this.addToBatch({
      eventType: 'InventoryAdjusted',
      eventData: event,
      productId: event.productId,
      orderId: event.orderId,
      occurredAt: new Date(event.occurredAt),
    });
  }

  /**
   * Handle StockLevelChanged events
   */
  @EventPattern('StockLevelChanged')
  async handleStockLevelChanged(@Payload() event: StockLevelChangedEvent) {
    logger.debug(`Ingesting StockLevelChanged event: ${event.productId}`);

    this.addToBatch({
      eventType: 'StockLevelChanged',
      eventData: event,
      productId: event.productId,
      orderId: event.orderId,
      occurredAt: new Date(event.occurredAt),
    });
  }

  /**
   * Add event to batch for bulk insert
   */
  private addToBatch(eventData: any) {
    this.eventBatch.push(eventData);

    // Flush if batch size reached
    if (this.eventBatch.length >= this.BATCH_SIZE) {
      this.flushBatch();
    }
  }

  /**
   * Flush batch to database
   */
  private async flushBatch() {
    if (this.eventBatch.length === 0) return;

    const batch = [...this.eventBatch];
    this.eventBatch = [];

    try {
      await this.prisma.event.createMany({
        data: batch,
        skipDuplicates: true,
      });

      logger.info(`Flushed ${batch.length} events to database`);
    } catch (error) {
      logger.error({ err: error }, 'Failed to flush event batch');
      // Re-add to batch for retry
      this.eventBatch.unshift(...batch);
    }
  }

  /**
   * Update order metrics aggregations
   */
  private async updateOrderMetrics(event: OrderStatusChangedEvent) {
    try {
      const date = new Date(event.occurredAt);
      date.setHours(0, 0, 0, 0);

      const hour = new Date(event.occurredAt);
      hour.setMinutes(0, 0, 0);

      const amount = event.orderDetails?.totalAmount?.amount || 0;

      // Update daily metrics
      await this.prisma.dailyOrderMetrics.upsert({
        where: { date },
        create: {
          date,
          totalOrders: 1,
          [`${event.status.toLowerCase()}Orders`]: 1,
          totalRevenue: amount,
          averageOrderValue: amount,
        },
        update: {
          totalOrders: { increment: 1 },
          [`${event.status.toLowerCase()}Orders`]: { increment: 1 },
          totalRevenue: { increment: amount },
        },
      });

      // Update hourly metrics
      await this.prisma.hourlyOrderMetrics.upsert({
        where: { hour },
        create: {
          hour,
          totalOrders: 1,
          totalRevenue: amount,
        },
        update: {
          totalOrders: { increment: 1 },
          totalRevenue: { increment: amount },
        },
      });

      // Recalculate average order value
      const dailyMetrics = await this.prisma.dailyOrderMetrics.findUnique({
        where: { date },
      });
      if (dailyMetrics) {
        const avgOrderValue = Number(dailyMetrics.totalRevenue) / dailyMetrics.totalOrders;
        await this.prisma.dailyOrderMetrics.update({
          where: { date },
          data: { averageOrderValue: avgOrderValue },
        });
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to update order metrics');
    }
  }

  /**
   * Update payment metrics aggregations
   */
  private async updatePaymentMetrics(event: PaymentProcessedEvent) {
    try {
      const date = new Date(event.occurredAt);
      date.setHours(0, 0, 0, 0);

      const isSuccess = event.status === 'SUCCEEDED';

      await this.prisma.paymentMetrics.upsert({
        where: { date },
        create: {
          date,
          totalPayments: 1,
          successfulCount: isSuccess ? 1 : 0,
          failedCount: isSuccess ? 0 : 1,
          totalAmount: isSuccess ? event.amount : 0,
          successRate: isSuccess ? 100 : 0,
        },
        update: {
          totalPayments: { increment: 1 },
          successfulCount: { increment: isSuccess ? 1 : 0 },
          failedCount: { increment: isSuccess ? 0 : 1 },
          totalAmount: { increment: isSuccess ? event.amount : 0 },
        },
      });

      // Recalculate success rate
      const metrics = await this.prisma.paymentMetrics.findUnique({
        where: { date },
      });
      if (metrics) {
        const successRate = (metrics.successfulCount / metrics.totalPayments) * 100;
        await this.prisma.paymentMetrics.update({
          where: { date },
          data: { successRate },
        });
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to update payment metrics');
    }
  }

  /**
   * Update product metrics
   */
  private async updateProductMetrics(event: OrderStatusChangedEvent) {
    if (!event.orderDetails?.items) return;

    try {
      for (const item of event.orderDetails.items) {
        await this.prisma.productMetrics.upsert({
          where: { productId: item.productId },
          create: {
            productId: item.productId,
            productName: item.productName,
            orderCount: 1,
            totalQuantity: item.quantity,
            totalRevenue: 0, // Would need price info
            lastOrderedAt: new Date(event.occurredAt),
          },
          update: {
            orderCount: { increment: 1 },
            totalQuantity: { increment: item.quantity },
            lastOrderedAt: new Date(event.occurredAt),
          },
        });
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to update product metrics');
    }
  }

  /**
   * Update customer metrics
   */
  private async updateCustomerMetrics(event: OrderStatusChangedEvent) {
    try {
      const amount = event.orderDetails?.totalAmount?.amount || 0;

      await this.prisma.customerMetrics.upsert({
        where: { customerId: event.customerId },
        create: {
          customerId: event.customerId,
          totalOrders: 1,
          totalSpent: amount,
          averageOrderValue: amount,
          lastOrderAt: new Date(event.occurredAt),
        },
        update: {
          totalOrders: { increment: 1 },
          totalSpent: { increment: amount },
          lastOrderAt: new Date(event.occurredAt),
        },
      });

      // Recalculate average order value
      const customerMetrics = await this.prisma.customerMetrics.findUnique({
        where: { customerId: event.customerId },
      });
      if (customerMetrics) {
        const avgOrderValue = Number(customerMetrics.totalSpent) / customerMetrics.totalOrders;
        await this.prisma.customerMetrics.update({
          where: { customerId: event.customerId },
          data: { averageOrderValue: avgOrderValue },
        });
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to update customer metrics');
    }
  }
}
