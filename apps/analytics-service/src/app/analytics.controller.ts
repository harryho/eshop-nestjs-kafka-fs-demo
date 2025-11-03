import { Controller, Get, Query, Delete, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service.js';
import { pino } from 'pino';

const logger = pino({ name: 'AnalyticsController' });

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * Health check endpoint
   */
  @Get('health')
  @ApiOperation({ summary: 'Health check for analytics service' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  healthCheck() {
    return { status: 'ok', service: 'analytics-service', timestamp: new Date() };
  }

  /**
   * Get daily order metrics
   */
  @Get('orders/daily')
  @ApiOperation({ summary: 'Get daily order metrics for date range' })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'Start date (ISO format)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'End date (ISO format)' })
  @ApiResponse({ status: 200, description: 'Daily order metrics' })
  async getDailyOrders(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    logger.info({ startDate, endDate }, 'GET /analytics/orders/daily');

    const metrics = await this.analyticsService.getDailyOrderMetrics({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });

    return {
      success: true,
      data: metrics,
      count: metrics.length,
    };
  }

  /**
   * Get hourly order metrics
   */
  @Get('orders/hourly')
  @ApiOperation({ summary: 'Get hourly order metrics for date range' })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'Start date (ISO format)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'End date (ISO format)' })
  @ApiResponse({ status: 200, description: 'Hourly order metrics' })
  async getHourlyOrders(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    logger.info({ startDate, endDate }, 'GET /analytics/orders/hourly');

    const metrics = await this.analyticsService.getHourlyOrderMetrics({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });

    return {
      success: true,
      data: metrics,
      count: metrics.length,
    };
  }

  /**
   * Get revenue metrics
   */
  @Get('revenue')
  @ApiOperation({ summary: 'Get revenue metrics for date range' })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'Start date (ISO format)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'End date (ISO format)' })
  @ApiResponse({ status: 200, description: 'Revenue metrics including total and daily breakdown' })
  async getRevenue(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    logger.info({ startDate, endDate }, 'GET /analytics/revenue');

    const metrics = await this.analyticsService.getRevenueMetrics({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });

    return {
      success: true,
      data: metrics,
    };
  }

  /**
   * Get payment metrics
   */
  @Get('payments')
  @ApiOperation({ summary: 'Get payment metrics for date range' })
  @ApiQuery({ name: 'startDate', required: true, type: String, description: 'Start date (ISO format)' })
  @ApiQuery({ name: 'endDate', required: true, type: String, description: 'End date (ISO format)' })
  @ApiResponse({ status: 200, description: 'Payment success/failure metrics' })
  async getPayments(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    logger.info({ startDate, endDate }, 'GET /analytics/payments');

    const metrics = await this.analyticsService.getPaymentMetrics({
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });

    return {
      success: true,
      data: metrics,
      count: metrics.length,
    };
  }

  /**
   * Get top products
   */
  @Get('products/top')
  @ApiOperation({ summary: 'Get top products by order count' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Number of products to return (default: 20)' })
  @ApiResponse({ status: 200, description: 'Top products by order count' })
  async getTopProducts(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 20;
    logger.info({ limit: limitNum }, 'GET /analytics/products/top');

    const products = await this.analyticsService.getTopProducts(limitNum);

    return {
      success: true,
      data: products,
      count: products.length,
    };
  }

  /**
   * Get product metrics by ID
   */
  @Get('products/:productId')
  @ApiOperation({ summary: 'Get metrics for specific product' })
  @ApiResponse({ status: 200, description: 'Product metrics' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getProductMetrics(@Param('productId') productId: string) {
    logger.info({ productId }, 'GET /analytics/products/:productId');

    const metrics = await this.analyticsService.getProductMetrics(productId);

    if (!metrics) {
      return {
        success: false,
        error: 'Product not found',
      };
    }

    return {
      success: true,
      data: metrics,
    };
  }

  /**
   * Get top customers
   */
  @Get('customers/top')
  @ApiOperation({ summary: 'Get top customers by total spent' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Number of customers to return (default: 20)' })
  @ApiResponse({ status: 200, description: 'Top customers by total spent' })
  async getTopCustomers(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 20;
    logger.info({ limit: limitNum }, 'GET /analytics/customers/top');

    const customers = await this.analyticsService.getTopCustomers(limitNum);

    return {
      success: true,
      data: customers,
      count: customers.length,
    };
  }

  /**
   * Get customer metrics by ID
   */
  @Get('customers/:customerId')
  @ApiOperation({ summary: 'Get metrics for specific customer' })
  @ApiResponse({ status: 200, description: 'Customer metrics' })
  @ApiResponse({ status: 404, description: 'Customer not found' })
  async getCustomerMetrics(@Param('customerId') customerId: string) {
    logger.info({ customerId }, 'GET /analytics/customers/:customerId');

    const metrics = await this.analyticsService.getCustomerMetrics(customerId);

    if (!metrics) {
      return {
        success: false,
        error: 'Customer not found',
      };
    }

    return {
      success: true,
      data: metrics,
    };
  }

  /**
   * Get overall system statistics
   */
  @Get('stats')
  @ApiOperation({ summary: 'Get overall system statistics' })
  @ApiResponse({ status: 200, description: 'System statistics including total events, customers, products, and recent activity' })
  async getSystemStats() {
    logger.info('GET /analytics/stats');

    const stats = await this.analyticsService.getSystemStats();

    return {
      success: true,
      data: stats,
    };
  }

  /**
   * Clean up old events (admin only - should be protected)
   */
  @Delete('events/cleanup')
  @ApiOperation({ summary: 'Delete old events (data retention)' })
  @ApiQuery({ name: 'daysToKeep', required: false, type: Number, description: 'Number of days to keep (default: 90)' })
  @ApiResponse({ status: 200, description: 'Number of events deleted' })
  async cleanupOldEvents(@Query('daysToKeep') daysToKeep?: string) {
    const days = daysToKeep ? parseInt(daysToKeep, 10) : 90;
    logger.info({ daysToKeep: days }, 'DELETE /analytics/events/cleanup');

    const count = await this.analyticsService.cleanupOldEvents(days);

    return {
      success: true,
      deletedCount: count,
      message: `Deleted ${count} events older than ${days} days`,
    };
  }
}
