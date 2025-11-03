import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { pino } from 'pino';

const logger = pino({ name: 'AnalyticsService' });

interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface DailyOrdersResult {
  date: Date;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
}

interface HourlyOrdersResult {
  hour: Date;
  totalOrders: number;
  totalRevenue: number;
}

interface RevenueMetrics {
  totalRevenue: number;
  averageOrderValue: number;
  dailyRevenue: Array<{ date: Date; revenue: number }>;
}

interface PaymentMetricsResult {
  date: Date;
  totalPayments: number;
  successfulCount: number;
  failedCount: number;
  totalAmount: number;
  successRate: number;
}

interface ProductMetricsResult {
  productId: string;
  productName: string;
  orderCount: number;
  totalQuantity: number;
  totalRevenue: number;
  lastOrderedAt: Date;
}

interface CustomerMetricsResult {
  customerId: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderAt: Date;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get daily order metrics for date range
   */
  async getDailyOrderMetrics(dateRange: DateRange): Promise<DailyOrdersResult[]> {
    logger.info({ dateRange }, 'Fetching daily order metrics');

    const metrics = await this.prisma.dailyOrderMetrics.findMany({
      where: {
        date: {
          gte: dateRange.startDate,
          lte: dateRange.endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    return metrics.map(m => ({
      date: m.date,
      totalOrders: m.totalOrders,
      completedOrders: m.completedOrders,
      cancelledOrders: m.cancelledOrders,
      totalRevenue: Number(m.totalRevenue),
      averageOrderValue: Number(m.averageOrderValue),
    }));
  }

  /**
   * Get hourly order metrics for date range
   */
  async getHourlyOrderMetrics(dateRange: DateRange): Promise<HourlyOrdersResult[]> {
    logger.info({ dateRange }, 'Fetching hourly order metrics');

    const metrics = await this.prisma.hourlyOrderMetrics.findMany({
      where: {
        hour: {
          gte: dateRange.startDate,
          lte: dateRange.endDate,
        },
      },
      orderBy: { hour: 'asc' },
    });

    return metrics.map(m => ({
      hour: m.hour,
      totalOrders: m.totalOrders,
      totalRevenue: Number(m.totalRevenue),
    }));
  }

  /**
   * Get revenue metrics for date range
   */
  async getRevenueMetrics(dateRange: DateRange): Promise<RevenueMetrics> {
    logger.info({ dateRange }, 'Calculating revenue metrics');

    const dailyMetrics = await this.prisma.dailyOrderMetrics.findMany({
      where: {
        date: {
          gte: dateRange.startDate,
          lte: dateRange.endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    const totalRevenue = dailyMetrics.reduce(
      (sum, m) => sum + Number(m.totalRevenue),
      0,
    );

    const totalOrders = dailyMetrics.reduce((sum, m) => sum + m.totalOrders, 0);

    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return {
      totalRevenue,
      averageOrderValue,
      dailyRevenue: dailyMetrics.map(m => ({
        date: m.date,
        revenue: Number(m.totalRevenue),
      })),
    };
  }

  /**
   * Get payment metrics for date range
   */
  async getPaymentMetrics(dateRange: DateRange): Promise<PaymentMetricsResult[]> {
    logger.info({ dateRange }, 'Fetching payment metrics');

    const metrics = await this.prisma.paymentMetrics.findMany({
      where: {
        date: {
          gte: dateRange.startDate,
          lte: dateRange.endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    return metrics.map(m => ({
      date: m.date,
      totalPayments: m.totalPayments,
      successfulCount: m.successfulCount,
      failedCount: m.failedCount,
      totalAmount: Number(m.totalAmount),
      successRate: Number(m.successRate),
    }));
  }

  /**
   * Get top products by order count
   */
  async getTopProducts(limit = 20): Promise<ProductMetricsResult[]> {
    logger.info({ limit }, 'Fetching top products');

    const metrics = await this.prisma.productMetrics.findMany({
      orderBy: { orderCount: 'desc' },
      take: limit,
    });

    return metrics.map(m => ({
      productId: m.productId,
      productName: m.productName,
      orderCount: m.orderCount,
      totalQuantity: m.totalQuantity,
      totalRevenue: Number(m.totalRevenue),
      lastOrderedAt: m.lastOrderedAt,
    }));
  }

  /**
   * Get top customers by total spent
   */
  async getTopCustomers(limit = 20): Promise<CustomerMetricsResult[]> {
    logger.info({ limit }, 'Fetching top customers');

    const metrics = await this.prisma.customerMetrics.findMany({
      orderBy: { totalSpent: 'desc' },
      take: limit,
    });

    return metrics.map(m => ({
      customerId: m.customerId,
      totalOrders: m.totalOrders,
      totalSpent: Number(m.totalSpent),
      averageOrderValue: Number(m.averageOrderValue),
      lastOrderAt: m.lastOrderAt,
    }));
  }

  /**
   * Get customer metrics by customer ID
   */
  async getCustomerMetrics(customerId: string): Promise<CustomerMetricsResult | null> {
    logger.info({ customerId }, 'Fetching customer metrics');

    const metrics = await this.prisma.customerMetrics.findUnique({
      where: { customerId },
    });

    if (!metrics) return null;

    return {
      customerId: metrics.customerId,
      totalOrders: metrics.totalOrders,
      totalSpent: Number(metrics.totalSpent),
      averageOrderValue: Number(metrics.averageOrderValue),
      lastOrderAt: metrics.lastOrderAt,
    };
  }

  /**
   * Get product metrics by product ID
   */
  async getProductMetrics(productId: string): Promise<ProductMetricsResult | null> {
    logger.info({ productId }, 'Fetching product metrics');

    const metrics = await this.prisma.productMetrics.findUnique({
      where: { productId },
    });

    if (!metrics) return null;

    return {
      productId: metrics.productId,
      productName: metrics.productName,
      orderCount: metrics.orderCount,
      totalQuantity: metrics.totalQuantity,
      totalRevenue: Number(metrics.totalRevenue),
      lastOrderedAt: metrics.lastOrderedAt,
    };
  }

  /**
   * Get overall system statistics
   */
  async getSystemStats() {
    logger.info('Fetching system statistics');

    const [
      totalEventsCount,
      totalCustomers,
      totalProducts,
      latestEventTime,
    ] = await Promise.all([
      this.prisma.event.count(),
      this.prisma.customerMetrics.count(),
      this.prisma.productMetrics.count(),
      this.prisma.event.findFirst({
        orderBy: { occurredAt: 'desc' },
        select: { occurredAt: true },
      }),
    ]);

    // Get metrics for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentMetrics = await this.prisma.dailyOrderMetrics.findMany({
      where: {
        date: { gte: thirtyDaysAgo },
      },
    });

    const totalOrders = recentMetrics.reduce((sum, m) => sum + m.totalOrders, 0);
    const totalRevenue = recentMetrics.reduce(
      (sum, m) => sum + Number(m.totalRevenue),
      0,
    );

    return {
      totalEventsProcessed: totalEventsCount,
      totalCustomers,
      totalProducts,
      lastEventAt: latestEventTime?.occurredAt,
      last30Days: {
        totalOrders,
        totalRevenue,
        averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      },
    };
  }

  /**
   * Clean up old events (data retention)
   */
  async cleanupOldEvents(daysToKeep = 90) {
    logger.info({ daysToKeep }, 'Cleaning up old events');

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.prisma.event.deleteMany({
      where: {
        occurredAt: { lt: cutoffDate },
      },
    });

    logger.info({ count: result.count }, 'Deleted old events');
    return result.count;
  }
}
