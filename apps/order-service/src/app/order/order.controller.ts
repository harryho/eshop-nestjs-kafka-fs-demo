import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpStatus,
  HttpException,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { OrderService } from './order.service.js';
import {
  CreateOrderDto,
  OrderResponseDto,
  OrderEventResponseDto,
} from './order.dto.js';
import { Order } from './order.entity.js';
import { OutboxEvent } from '@app/common';

@ApiTags('orders')
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, description: 'Order created successfully', type: OrderResponseDto })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async createOrder(@Body() createOrderDto: CreateOrderDto): Promise<OrderResponseDto> {
    try {
      const order = await this.orderService.createOrder(createOrderDto);
      return this.mapToOrderResponse(order);
    } catch (error) {
      throw new HttpException(
        error instanceof Error ? error.message : 'Failed to create order',
        HttpStatus.BAD_REQUEST
      );
    }
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID' })
  @ApiParam({ name: 'id', description: 'Order ID' })
  @ApiResponse({ status: 200, description: 'Order found', type: OrderResponseDto })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrder(@Param('id') id: string): Promise<OrderResponseDto> {
    const order = await this.orderService.findById(id);
    
    if (!order) {
      throw new HttpException('Order not found', HttpStatus.NOT_FOUND);
    }

    return this.mapToOrderResponse(order);
  }

  @Get(':id/events')
  @ApiOperation({ summary: 'Get order event history' })
  @ApiParam({ name: 'id', description: 'Order ID' })
  @ApiResponse({ 
    status: 200, 
    description: 'Order events retrieved', 
    type: [OrderEventResponseDto] 
  })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrderEvents(@Param('id') id: string): Promise<OrderEventResponseDto[]> {
    const events = await this.orderService.getOrderEvents(id);
    return events.map((event: OutboxEvent) => ({
      id: event.id,
      eventType: event.eventType,
      timestamp: event.createdAt.toISOString(),
      orderId: id,
      eventData: JSON.parse(event.eventData),
    }));
  }

  @Get()
  @ApiOperation({ summary: 'Search orders' })
  @ApiQuery({ name: 'customerId', required: false, description: 'Filter by customer ID' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by order status' })
  @ApiResponse({ 
    status: 200, 
    description: 'Orders retrieved', 
    type: [OrderResponseDto] 
  })
  async searchOrders(
    @Query('customerId') customerId?: string,
    @Query('status') status?: string
  ): Promise<OrderResponseDto[]> {
    const orders = await this.orderService.searchOrders({ customerId, status });
    return orders.map((order: Order) => this.mapToOrderResponse(order));
  }

  private mapToOrderResponse(order: Order): OrderResponseDto {
    return {
      id: order.id,
      customerId: order.customerId,
      status: order.status,
      totalAmount: order.totalAmount.amount,
      currency: order.totalAmount.currency,
      items: order.items.map(item => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.amount,
      })),
      shippingAddress: order.shippingAddress,
      billingAddress: order.billingAddress,
      notes: order.notes,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}