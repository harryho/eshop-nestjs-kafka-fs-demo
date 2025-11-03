import { Injectable, Logger, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { ClientKafka, EventPattern, Payload } from '@nestjs/microservices';
import { PrismaService } from './prisma.service.js';
import { Prisma } from '../generated/prisma/index.js';

// Event interfaces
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

interface InventoryAdjustedEvent {
  eventType: 'InventoryAdjusted';
  productId: string;
  warehouseId: string;
  delta: number;
  reason: string;
  orderId?: string;
  previousQty: number;
  newQty: number;
  occurredAt: string;
  traceId: string;
  correlationId: string;
  version: number;
  retry: any | null;
}

interface StockLevelChangedEvent {
  eventType: 'StockLevelChanged';
  productId: string;
  warehouseId: string;
  oldQty: number;
  newQty: number;
  cause: string;
  occurredAt: string;
  traceId: string;
  correlationId: string;
  version: number;
  retry: any | null;
}

class InsufficientStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientStockError';
  }
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);
  private readonly defaultWarehouseId: string;

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
    private readonly prisma: PrismaService,
  ) {
    this.defaultWarehouseId = process.env.DEFAULT_WAREHOUSE_ID || 'wh_MEL';
  }

  /**
   * Handle OrderStatusChanged events to reserve or release stock
   */
  @EventPattern('OrderStatusChanged')
  async handleOrderStatusChanged(@Payload() event: OrderStatusChangedEvent) {
    this.logger.log(
      `Received OrderStatusChanged event for order ${event.orderId}, status: ${event.currentStatus}`
    );

    try {
      if (event.currentStatus === 'PLACED') {
        await this.reserveStock(event);
      } else if (event.currentStatus === 'CANCELLED') {
        await this.releaseStock(event);
      }
    } catch (error) {
      this.logger.error(`Failed to handle order status change for order ${event.orderId}:`, error);
      
      if (error instanceof InsufficientStockError) {
        this.logger.error('Insufficient stock - non-retryable error');
        // In production, this would go to DLQ
      }
      
      throw error;
    }
  }

  /**
   * Reserve stock for an order
   */
  private async reserveStock(event: OrderStatusChangedEvent): Promise<void> {
    this.logger.log(`Reserving stock for order ${event.orderId}`);

    await this.prisma.$transaction(async (tx) => {
      for (const item of event.lineItems) {
        // Get current stock level
        const stockLevel = await tx.stockLevel.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: this.defaultWarehouseId,
            },
          },
        });

        if (!stockLevel) {
          throw new InsufficientStockError(
            `Product ${item.productId} not found in warehouse ${this.defaultWarehouseId}`
          );
        }

        if (stockLevel.quantity < item.quantity) {
          throw new InsufficientStockError(
            `Insufficient stock for product ${item.productId}. Required: ${item.quantity}, Available: ${stockLevel.quantity}`
          );
        }

        // Optimistic locking: check-and-decrement
        const previousQty = stockLevel.quantity;
        const newQty = previousQty - item.quantity;

        const updated = await tx.stockLevel.updateMany({
          where: {
            productId: item.productId,
            warehouseId: this.defaultWarehouseId,
            version: stockLevel.version,
            quantity: {
              gte: item.quantity,
            },
          },
          data: {
            quantity: {
              decrement: item.quantity,
            },
            reserved: {
              increment: item.quantity,
            },
            available: {
              decrement: item.quantity,
            },
            version: {
              increment: 1,
            },
          },
        });

        if (updated.count === 0) {
          throw new InsufficientStockError(
            `Concurrent update detected for product ${item.productId}. Please retry.`
          );
        }

        // Create reservation record
        await tx.reservation.create({
          data: {
            orderId: event.orderId,
            productId: item.productId,
            warehouseId: this.defaultWarehouseId,
            quantity: item.quantity,
            status: 'ACTIVE',
          },
        });

        // Publish InventoryAdjusted event per REQ.md §5.4
        await tx.outboxEvent.create({
          data: {
            aggregateId: item.productId,
            aggregateType: 'Inventory',
            eventType: 'InventoryAdjusted',
            eventData: {
              eventType: 'InventoryAdjusted',
              productId: item.productId,
              warehouseId: this.defaultWarehouseId,
              delta: -item.quantity,
              reason: 'ORDER_RESERVED',
              orderId: event.orderId,
              previousQty,
              newQty,
              occurredAt: new Date().toISOString(),
              traceId: event.traceId,
              correlationId: event.orderId,
              version: 1,
              retry: null,
            } as InventoryAdjustedEvent,
            correlationId: event.orderId,
          },
        });

        // Publish StockLevelChanged event per REQ.md §5.5
        await tx.outboxEvent.create({
          data: {
            aggregateId: item.productId,
            aggregateType: 'Inventory',
            eventType: 'StockLevelChanged',
            eventData: {
              eventType: 'StockLevelChanged',
              productId: item.productId,
              warehouseId: this.defaultWarehouseId,
              oldQty: previousQty,
              newQty,
              cause: 'ORDER_RESERVED',
              occurredAt: new Date().toISOString(),
              traceId: event.traceId,
              correlationId: item.productId,
              version: 1,
              retry: null,
            } as StockLevelChangedEvent,
            correlationId: item.productId,
          },
        });

        this.logger.log(
          `Reserved ${item.quantity} units of product ${item.productId} for order ${event.orderId}`
        );
      }
    });

    this.logger.log(`Stock reservation complete for order ${event.orderId}`);
  }

  /**
   * Release stock for a cancelled order
   */
  private async releaseStock(event: OrderStatusChangedEvent): Promise<void> {
    this.logger.log(`Releasing stock for cancelled order ${event.orderId}`);

    await this.prisma.$transaction(async (tx) => {
      // Find active reservations for this order
      const reservations = await tx.reservation.findMany({
        where: {
          orderId: event.orderId,
          status: 'ACTIVE',
        },
      });

      if (reservations.length === 0) {
        this.logger.warn(`No active reservations found for order ${event.orderId}`);
        return;
      }

      for (const reservation of reservations) {
        // Get current stock level
        const stockLevel = await tx.stockLevel.findUnique({
          where: {
            productId_warehouseId: {
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
            },
          },
        });

        if (!stockLevel) {
          this.logger.error(`Stock level not found for product ${reservation.productId}`);
          continue;
        }

        const previousQty = stockLevel.quantity;
        const newQty = previousQty + reservation.quantity;

        // Release the reservation
        await tx.stockLevel.update({
          where: {
            productId_warehouseId: {
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
            },
          },
          data: {
            quantity: {
              increment: reservation.quantity,
            },
            reserved: {
              decrement: reservation.quantity,
            },
            available: {
              increment: reservation.quantity,
            },
            version: {
              increment: 1,
            },
          },
        });

        // Mark reservation as released
        await tx.reservation.update({
          where: { id: reservation.id },
          data: { status: 'RELEASED' },
        });

        // Publish InventoryAdjusted event per REQ.md §5.4
        await tx.outboxEvent.create({
          data: {
            aggregateId: reservation.productId,
            aggregateType: 'Inventory',
            eventType: 'InventoryAdjusted',
            eventData: {
              eventType: 'InventoryAdjusted',
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
              delta: reservation.quantity,
              reason: 'ORDER_CANCELLED',
              orderId: event.orderId,
              previousQty,
              newQty,
              occurredAt: new Date().toISOString(),
              traceId: event.traceId,
              correlationId: event.orderId,
              version: 1,
              retry: null,
            } as InventoryAdjustedEvent,
            correlationId: event.orderId,
          },
        });

        // Publish StockLevelChanged event per REQ.md §5.5
        await tx.outboxEvent.create({
          data: {
            aggregateId: reservation.productId,
            aggregateType: 'Inventory',
            eventType: 'StockLevelChanged',
            eventData: {
              eventType: 'StockLevelChanged',
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
              oldQty: previousQty,
              newQty,
              cause: 'ORDER_CANCELLED',
              occurredAt: new Date().toISOString(),
              traceId: event.traceId,
              correlationId: reservation.productId,
              version: 1,
              retry: null,
            } as StockLevelChangedEvent,
            correlationId: reservation.productId,
          },
        });

        this.logger.log(
          `Released ${reservation.quantity} units of product ${reservation.productId} from order ${event.orderId}`
        );
      }
    });

    this.logger.log(`Stock release complete for order ${event.orderId}`);
  }

  /**
   * Get stock level for a product
   */
  async getStockLevel(productId: string, warehouseId?: string): Promise<any> {
    const warehouse = warehouseId || this.defaultWarehouseId;

    const stockLevel = await this.prisma.stockLevel.findUnique({
      where: {
        productId_warehouseId: {
          productId,
          warehouseId: warehouse,
        },
      },
      include: {
        product: true,
      },
    });

    if (!stockLevel) {
      throw new NotFoundException(`Stock level not found for product ${productId} in warehouse ${warehouse}`);
    }

    return stockLevel;
  }

  /**
   * Manually adjust stock (for admin purposes)
   */
  async adjustStock(productId: string, delta: number, reason: string, warehouseId?: string): Promise<any> {
    const warehouse = warehouseId || this.defaultWarehouseId;

    this.logger.log(`Adjusting stock for product ${productId} by ${delta}, reason: ${reason}`);

    return await this.prisma.$transaction(async (tx) => {
      const stockLevel = await tx.stockLevel.findUnique({
        where: {
          productId_warehouseId: {
            productId,
            warehouseId: warehouse,
          },
        },
      });

      if (!stockLevel) {
        throw new NotFoundException(`Stock level not found for product ${productId}`);
      }

      const previousQty = stockLevel.quantity;
      const newQty = previousQty + delta;

      if (newQty < 0) {
        throw new BadRequestException('Adjustment would result in negative stock');
      }

      const updated = await tx.stockLevel.update({
        where: {
          productId_warehouseId: {
            productId,
            warehouseId: warehouse,
          },
        },
        data: {
          quantity: newQty,
          available: stockLevel.available + delta,
          version: {
            increment: 1,
          },
        },
      });

      // Publish events
      await tx.outboxEvent.create({
        data: {
          aggregateId: productId,
          aggregateType: 'Inventory',
          eventType: 'InventoryAdjusted',
          eventData: {
            eventType: 'InventoryAdjusted',
            productId,
            warehouseId: warehouse,
            delta,
            reason,
            previousQty,
            newQty,
            occurredAt: new Date().toISOString(),
            traceId: 'manual-adjustment',
            correlationId: productId,
            version: 1,
            retry: null,
          } as InventoryAdjustedEvent,
          correlationId: productId,
        },
      });

      await tx.outboxEvent.create({
        data: {
          aggregateId: productId,
          aggregateType: 'Inventory',
          eventType: 'StockLevelChanged',
          eventData: {
            eventType: 'StockLevelChanged',
            productId,
            warehouseId: warehouse,
            oldQty: previousQty,
            newQty,
            cause: reason,
            occurredAt: new Date().toISOString(),
            traceId: 'manual-adjustment',
            correlationId: productId,
            version: 1,
            retry: null,
          } as StockLevelChangedEvent,
          correlationId: productId,
        },
      });

      return updated;
    });
  }
}
