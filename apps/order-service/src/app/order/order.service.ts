import { Injectable } from '@nestjs/common';
import { 
  OrderStatus, 
  OrderStatusChangedEvent, 
  createBaseEvent,
  OrderItem as CommonOrderItem,
} from '@app/common';
import { Order } from './order.entity.js';
import { CreateOrderDto } from './order.dto.js';
import { PrismaService } from '../prisma.service.js';

export interface SearchOrdersOptions {
  customerId?: string;
  status?: string;
}

@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(createOrderDto: CreateOrderDto): Promise<Order> {
    // Calculate total amount
    const totalAmount = createOrderDto.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );

    // Map DTO to domain objects
    const orderItems: CommonOrderItem[] = createOrderDto.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: {
        amount: item.unitPrice,
        currency: 'USD',
      },
      totalPrice: {
        amount: item.unitPrice * item.quantity,
        currency: 'USD',
      },
    }));

    // Create order in database with items and initial event
    const dbOrder = await this.prisma.$transaction(async (tx) => {
      // Create order
      const order = await tx.order.create({
        data: {
          customerId: createOrderDto.customerId,
          customerEmail: createOrderDto.customerEmail || `${createOrderDto.customerId}@example.com`,
          status: OrderStatus.PENDING,
          totalAmount,
          items: {
            create: createOrderDto.items.map(item => ({
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              price: item.unitPrice,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // Create OrderStatusChanged event
      const event: OrderStatusChangedEvent = {
        ...createBaseEvent('OrderStatusChanged', 'order-service'),
        eventType: 'OrderStatusChanged',
        orderId: order.id,
        status: OrderStatus.PENDING,
        customerId: order.customerId,
        orderDetails: {
          totalAmount: {
            amount: Number(order.totalAmount),
            currency: 'USD',
          },
          items: orderItems,
          shippingAddress: createOrderDto.shippingAddress,
          billingAddress: createOrderDto.billingAddress,
          notes: createOrderDto.notes,
        },
        previousStatus: undefined,
        reason: 'Order created',
      };

      // Save event to order_events table
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          eventType: event.eventType,
          eventData: JSON.parse(JSON.stringify(event)),
          correlationId: event.correlationId,
        },
      });

      // Save to outbox for guaranteed delivery
      await tx.outboxEvent.create({
        data: {
          aggregateId: order.id,
          aggregateType: 'Order',
          eventType: event.eventType,
          eventData: JSON.parse(JSON.stringify(event)),
          correlationId: event.correlationId,
          causationId: event.causationId,
        },
      });

      return order;
    });

    // Map database order to domain entity
    return this.mapToOrderEntity(dbOrder, orderItems, createOrderDto);
  }

  async findById(id: string): Promise<Order | null> {
    const dbOrder = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!dbOrder) {
      return null;
    }

    return this.mapToOrderEntity(dbOrder, [], {});
  }

  async searchOrders(options: SearchOrdersOptions): Promise<Order[]> {
    const where: {customerId?: string; status?: string} = {};
    
    if (options.customerId) {
      where.customerId = options.customerId;
    }
    
    if (options.status) {
      where.status = options.status;
    }

    const dbOrders = await this.prisma.order.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit results
    });

    return dbOrders.map(order => this.mapToOrderEntity(order, [], {}));
  }

  async getOrderEvents(orderId: string): Promise<any[]> {
    const events = await this.prisma.orderEvent.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
    });

    return events.map(e => e.eventData);
  }

  async updateOrderStatus(
    orderId: string, 
    newStatus: OrderStatus, 
    reason?: string
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Get current order
      const dbOrder = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!dbOrder) {
        throw new Error(`Order ${orderId} not found`);
      }

      const previousStatus = dbOrder.status as OrderStatus;

      // Update order status
      await tx.order.update({
        where: { id: orderId },
        data: { 
          status: newStatus,
          version: { increment: 1 },
        },
      });

      // Map items to common format
      const orderItems: CommonOrderItem[] = dbOrder.items.map(item => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: {
          amount: Number(item.price),
          currency: 'USD',
        },
        totalPrice: {
          amount: Number(item.price) * item.quantity,
          currency: 'USD',
        },
      }));

      // Create OrderStatusChanged event
      const event: OrderStatusChangedEvent = {
        ...createBaseEvent('OrderStatusChanged', 'order-service'),
        eventType: 'OrderStatusChanged',
        orderId: dbOrder.id,
        status: newStatus,
        customerId: dbOrder.customerId,
        orderDetails: {
          totalAmount: {
            amount: Number(dbOrder.totalAmount),
            currency: 'USD',
          },
          items: orderItems,
          shippingAddress: {
            street: 'N/A',
            city: 'N/A',
            state: 'N/A',
            zipCode: 'N/A',
            country: 'N/A',
          },
        },
        previousStatus,
        reason,
      };

      // Save event to order_events table
      await tx.orderEvent.create({
        data: {
          orderId: dbOrder.id,
          eventType: event.eventType,
          eventData: JSON.parse(JSON.stringify(event)),
          correlationId: event.correlationId,
        },
      });

      // Save to outbox
      await tx.outboxEvent.create({
        data: {
          aggregateId: dbOrder.id,
          aggregateType: 'Order',
          eventType: event.eventType,
          eventData: JSON.parse(JSON.stringify(event)),
          correlationId: event.correlationId,
          causationId: event.causationId,
        },
      });
    });
  }

  private mapToOrderEntity(dbOrder: any, orderItems: CommonOrderItem[], dto: any): Order {
    const items = orderItems.length > 0 
      ? orderItems 
      : dbOrder.items?.map((item: any) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: {
            amount: Number(item.price),
            currency: 'USD',
          },
          totalPrice: {
            amount: Number(item.price) * item.quantity,
            currency: 'USD',
          },
        })) || [];

    return new Order(
      dbOrder.customerId,
      items,
      dto.shippingAddress,
      dto.billingAddress,
      dto.notes,
      dbOrder.id,
      dbOrder.status as OrderStatus
    );
  }
}