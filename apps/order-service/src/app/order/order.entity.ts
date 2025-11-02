import { v4 as uuidv4 } from 'uuid';
import { OrderStatus, Money, OrderDetails, Address, OrderItem } from '@app/common';

export interface OrderEntity {
  id: string;
  customerId: string;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: Money;
  shippingAddress: Address;
  billingAddress?: Address;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class Order implements OrderEntity {
  public readonly id: string;
  public readonly customerId: string;
  public status: OrderStatus;
  public readonly items: OrderItem[];
  public readonly totalAmount: Money;
  public readonly shippingAddress: Address;
  public readonly billingAddress?: Address;
  public readonly notes?: string;
  public readonly createdAt: Date;
  public updatedAt: Date;

  constructor(
    customerId: string,
    items: OrderItem[],
    shippingAddress?: Address,
    billingAddress?: Address,
    notes?: string,
    id?: string,
    status?: OrderStatus
  ) {
    this.id = id || uuidv4();
    this.customerId = customerId;
    this.status = status || OrderStatus.PENDING;
    this.items = items;
    this.totalAmount = this.calculateTotal(items);
    this.shippingAddress = shippingAddress || { street: '', city: '', state: '', zipCode: '', country: '' };
    this.billingAddress = billingAddress;
    this.notes = notes;
    this.createdAt = new Date();
    this.updatedAt = new Date();
  }

  private calculateTotal(items: OrderItem[]): Money {
    const total = items.reduce((sum, item) => sum + item.totalPrice.amount, 0);
    return {
      amount: total,
      currency: items[0]?.totalPrice.currency || 'USD',
    };
  }

  public updateStatus(newStatus: OrderStatus): void {
    this.status = newStatus;
    this.updatedAt = new Date();
  }

  public getOrderDetails(): OrderDetails {
    return {
      items: this.items,
      totalAmount: this.totalAmount,
      shippingAddress: this.shippingAddress,
      billingAddress: this.billingAddress,
      notes: this.notes,
    };
  }

  public static fromDatabase(data: OrderEntity): Order {
    const order = Object.create(Order.prototype);
    Object.assign(order, data);
    return order;
  }
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
  findByCustomerId(customerId: string): Promise<Order[]>;
  update(order: Order): Promise<void>;
  delete(id: string): Promise<void>;
  findByStatus(status: OrderStatus): Promise<Order[]>;
}