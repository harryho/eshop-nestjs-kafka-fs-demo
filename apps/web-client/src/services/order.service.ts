import { apiClient } from './api-client';

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateOrderRequest {
  customerId: string;
  customerEmail: string;
  items: OrderItem[];
}

export interface Order {
  id: string;
  customerId: string;
  customerEmail: string;
  status: 'PENDING' | 'PLACED' | 'RESERVED' | 'COMPLETED' | 'CANCELLED';
  totalAmount: number;
  currency: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface OrderEvent {
  id: string;
  orderId: string;
  eventType: string;
  eventData: Record<string, unknown>;
  occurredAt: string;
}

export interface SearchOrdersParams {
  customerId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
}

class OrderService {
  private baseUrl = '/orders';

  async createOrder(data: CreateOrderRequest): Promise<Order> {
    return apiClient.post<Order>(this.baseUrl, data);
  }

  async getOrder(orderId: string): Promise<Order> {
    return apiClient.get<Order>(`${this.baseUrl}/${orderId}`);
  }

  async getOrderEvents(orderId: string): Promise<OrderEvent[]> {
    return apiClient.get<OrderEvent[]>(`${this.baseUrl}/${orderId}/events`);
  }

  async searchOrders(params: SearchOrdersParams): Promise<OrdersResponse> {
    return apiClient.get<OrdersResponse>(`${this.baseUrl}/search`, { params });
  }

  async getOrdersByCustomer(customerId: string): Promise<Order[]> {
    const response = await this.searchOrders({ customerId, limit: 100 });
    return response.data;
  }

  async healthCheck(): Promise<{ status: string }> {
    return apiClient.get<{ status: string }>('/health');
  }
}

export const orderService = new OrderService();
