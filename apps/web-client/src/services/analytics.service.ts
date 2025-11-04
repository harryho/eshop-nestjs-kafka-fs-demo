import { apiClient } from './api-client';

export interface DailyOrderMetrics {
  date: string;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
}

export interface HourlyOrderMetrics {
  hour: string;
  totalOrders: number;
  totalRevenue: number;
}

export interface RevenueMetrics {
  totalRevenue: number;
  averageOrderValue: number;
  dailyRevenue: Array<{
    date: string;
    revenue: number;
  }>;
}

export interface PaymentMetrics {
  date: string;
  totalPayments: number;
  successfulCount: number;
  failedCount: number;
  totalAmount: number;
  successRate: number;
}

export interface ProductMetrics {
  productId: string;
  productName: string;
  orderCount: number;
  totalQuantity: number;
  totalRevenue: number;
  lastOrderedAt: string;
}

export interface CustomerMetrics {
  customerId: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderAt: string;
}

export interface SystemStats {
  totalEventsProcessed: number;
  totalCustomers: number;
  totalProducts: number;
  lastEventAt: string;
  last30Days: {
    totalOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
  };
}

export interface DateRangeParams {
  startDate: string;
  endDate: string;
}

class AnalyticsService {
  private baseUrl = 'http://localhost:3006/analytics';

  async getDailyOrders(params: DateRangeParams): Promise<DailyOrderMetrics[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: DailyOrderMetrics[];
    }>(`${this.baseUrl}/orders/daily`, { params });
    return response.data;
  }

  async getHourlyOrders(params: DateRangeParams): Promise<HourlyOrderMetrics[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: HourlyOrderMetrics[];
    }>(`${this.baseUrl}/orders/hourly`, { params });
    return response.data;
  }

  async getRevenue(params: DateRangeParams): Promise<RevenueMetrics> {
    const response = await apiClient.get<{
      success: boolean;
      data: RevenueMetrics;
    }>(`${this.baseUrl}/revenue`, { params });
    return response.data;
  }

  async getPaymentMetrics(params: DateRangeParams): Promise<PaymentMetrics[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: PaymentMetrics[];
    }>(`${this.baseUrl}/payments`, { params });
    return response.data;
  }

  async getTopProducts(limit = 20): Promise<ProductMetrics[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: ProductMetrics[];
    }>(`${this.baseUrl}/products/top`, { params: { limit } });
    return response.data;
  }

  async getProductMetrics(productId: string): Promise<ProductMetrics> {
    const response = await apiClient.get<{
      success: boolean;
      data: ProductMetrics;
    }>(`${this.baseUrl}/products/${productId}`);
    return response.data;
  }

  async getTopCustomers(limit = 20): Promise<CustomerMetrics[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: CustomerMetrics[];
    }>(`${this.baseUrl}/customers/top`, { params: { limit } });
    return response.data;
  }

  async getCustomerMetrics(customerId: string): Promise<CustomerMetrics> {
    const response = await apiClient.get<{
      success: boolean;
      data: CustomerMetrics;
    }>(`${this.baseUrl}/customers/${customerId}`);
    return response.data;
  }

  async getSystemStats(): Promise<SystemStats> {
    const response = await apiClient.get<{
      success: boolean;
      data: SystemStats;
    }>(`${this.baseUrl}/stats`);
    return response.data;
  }

  async healthCheck(): Promise<{ status: string }> {
    return apiClient.get<{ status: string }>(`${this.baseUrl}/health`);
  }
}

export const analyticsService = new AnalyticsService();
