import { Injectable } from '@nestjs/common';
import { 
  OrderStatus, 
  OrderStatusChangedEvent, 
  createBaseEvent,
  OrderItem,
  OutboxEvent
} from '@app/common';
import { Order, OrderRepository } from './order.entity.js';
import { CreateOrderDto } from './order.dto.js';

export interface SearchOrdersOptions {
  customerId?: string;
  status?: string;
}

// Mock repository for now
class MockOrderRepository implements OrderRepository {
  private orders: Map<string, Order> = new Map();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, order);
  }

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) || null;
  }

  async findByCustomerId(customerId: string): Promise<Order[]> {
    return Array.from(this.orders.values()).filter(order => order.customerId === customerId);
  }

  async update(order: Order): Promise<void> {
    this.orders.set(order.id, order);
  }

  async delete(id: string): Promise<void> {
    this.orders.delete(id);
  }

  async findByStatus(status: OrderStatus): Promise<Order[]> {
    return Array.from(this.orders.values()).filter(order => order.status === status);
  }
}

@Injectable()
export class OrderService {
  private orderRepository: OrderRepository = new MockOrderRepository();
  private outboxEvents: OutboxEvent[] = [];

  async createOrder(createOrderDto: CreateOrderDto): Promise<Order> {
    // Map DTO to domain objects
    const orderItems: OrderItem[] = createOrderDto.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: {
        amount: item.unitPrice,
        currency: 'USD', // Default currency
      },
      totalPrice: {
        amount: item.unitPrice * item.quantity,
        currency: 'USD',
      },
    }));

    // Create order domain entity
    const order = new Order(
      createOrderDto.customerId,
      orderItems,
      createOrderDto.shippingAddress,
      createOrderDto.billingAddress,
      createOrderDto.notes
    );

    // Save order to database
    await this.orderRepository.save(order);

    // Create and publish OrderStatusChanged event
    const event: OrderStatusChangedEvent = {
      ...createBaseEvent('OrderStatusChanged', 'order-service'),
      eventType: 'OrderStatusChanged',
      orderId: order.id,
      status: order.status,
      customerId: order.customerId,
      orderDetails: order.getOrderDetails(),
      previousStatus: undefined,
      reason: 'Order created',
    };

    // Save to outbox for guaranteed delivery
    await this.saveEventToOutbox(order.id, event);

    return order;
  }

  async findById(id: string): Promise<Order | null> {
    return this.orderRepository.findById(id);
  }

  async searchOrders(options: SearchOrdersOptions): Promise<Order[]> {
    if (options.customerId) {
      return this.orderRepository.findByCustomerId(options.customerId);
    }
    
    if (options.status) {
      return this.orderRepository.findByStatus(options.status as OrderStatus);
    }

    // For now, return empty array. In production, you'd implement pagination
    return [];
  }

  async getOrderEvents(_orderId: string): Promise<OutboxEvent[]> {
    // Return events from mock outbox
    return this.outboxEvents;
  }

  async updateOrderStatus(
    orderId: string, 
    newStatus: OrderStatus, 
    reason?: string
  ): Promise<void> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const previousStatus = order.status;
    order.updateStatus(newStatus);
    
    await this.orderRepository.update(order);

    // Create and publish OrderStatusChanged event
    const event: OrderStatusChangedEvent = {
      ...createBaseEvent('OrderStatusChanged', 'order-service'),
      eventType: 'OrderStatusChanged',
      orderId: order.id,
      status: newStatus,
      customerId: order.customerId,
      orderDetails: order.getOrderDetails(),
      previousStatus,
      reason,
    };

    await this.saveEventToOutbox(orderId, event);
  }

  private async saveEventToOutbox(aggregateId: string, event: OrderStatusChangedEvent): Promise<void> {
    const outboxEvent: OutboxEvent = {
      id: event.id,
      aggregateId,
      aggregateType: 'Order',
      eventType: event.eventType,
      eventData: JSON.stringify(event),
      eventVersion: event.version,
      correlationId: event.correlationId,
      causationId: event.causationId,
      createdAt: new Date(),
      attempts: 0,
    };

    this.outboxEvents.push(outboxEvent);
  }
}