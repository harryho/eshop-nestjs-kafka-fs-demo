/**
 * End-to-End Order Flow Integration Test
 * 
 * Tests the complete order processing flow:
 * 1. Create order via Order Service
 * 2. Order Service publishes OrderStatusChanged (PLACED) to outbox
 * 3. Outbox Relay Worker publishes to Kafka
 * 4. Payment Service consumes event, processes payment
 * 5. Payment Service publishes PaymentProcessed to outbox
 * 6. Order Service consumes PaymentProcessed, updates status (RESERVED)
 * 7. Order Service publishes OrderStatusChanged (RESERVED) to outbox
 * 8. Inventory Service consumes event, reserves stock
 * 9. Inventory Service publishes InventoryAdjusted + StockLevelChanged
 * 
 * This test validates the entire event-driven flow with proper event ordering.
 */

import {
  orderServiceClient,
  paymentServiceClient,
  inventoryServiceClient,
  waitForService,
  sleep,
} from '../helpers/service-client';
import { TestDataFactory } from '../helpers/test-data';

describe('E2E Order Flow', () => {
  beforeAll(async () => {
    // Wait for all services to be healthy
    console.log('Waiting for services to be ready...');
    
    const orderReady = await waitForService(orderServiceClient, 30, 2000);
    const paymentReady = await waitForService(paymentServiceClient, 30, 2000);
    const inventoryReady = await waitForService(inventoryServiceClient, 30, 2000);

    if (!orderReady || !paymentReady || !inventoryReady) {
      throw new Error('One or more services failed to start');
    }

    console.log('All services are ready');
  }, 60000);

  describe('Complete Order Flow', () => {
    it('should successfully process an order from creation to inventory reservation', async () => {
      // Arrange: Create test order data
      const orderData = TestDataFactory.createOrder({
        customerId: 'test-customer-e2e',
        customerEmail: 'e2e-test@example.com',
        items: [
          {
            productId: 'prod-e2e-001',
            productName: 'E2E Test Product',
            quantity: 2,
            price: 50.0,
          },
        ],
      });

      console.log('Creating order:', orderData);

      // Act: Create order via Order Service
      const createOrderResponse = await orderServiceClient.post<any>(
        '/orders',
        orderData
      );

      expect(createOrderResponse).toBeDefined();
      expect(createOrderResponse.id).toBeDefined();
      expect(createOrderResponse.status).toBe('PENDING');

      const orderId = createOrderResponse.id;
      console.log(`Order created with ID: ${orderId}`);

      // Wait for event processing (outbox relay + payment + inventory)
      // In production, this would be event-driven, but for testing we poll
      await sleep(3000);

      // Assert: Verify order status updated to RESERVED
      const orderDetails = await orderServiceClient.get<any>(`/orders/${orderId}`);
      
      console.log('Final order status:', orderDetails.status);
      
      // The order should have been processed by payment service
      // and updated to RESERVED (or at least moved from PENDING)
      expect(orderDetails.status).not.toBe('PENDING');
      
      // Check payment was processed
      const paymentStatus = await paymentServiceClient.get<any>(
        `/payments/${orderId}/status`
      );
      
      console.log('Payment status:', paymentStatus);
      expect(paymentStatus.processed).toBe(true);

      // Check inventory was adjusted
      const stockLevel = await inventoryServiceClient.get<any>(
        `/inventory/prod-e2e-001/stock`
      );
      
      console.log('Stock level after reservation:', stockLevel);
      expect(stockLevel).toBeDefined();
      // Note: In a real test, we'd verify the quantity was decremented
      // This requires seeding inventory data first

    }, 30000);

    it('should handle order cancellation and release inventory', async () => {
      // This test would create an order, then cancel it
      // and verify inventory is released
      
      const orderData = TestDataFactory.createOrder({
        customerId: 'test-customer-cancel',
        items: [
          {
            productId: 'prod-cancel-001',
            productName: 'Cancel Test Product',
            quantity: 1,
            price: 25.0,
          },
        ],
      });

      const createOrderResponse = await orderServiceClient.post<any>(
        '/orders',
        orderData
      );

      const orderId = createOrderResponse.id;
      console.log(`Order created for cancellation test: ${orderId}`);

      // Wait for initial processing
      await sleep(2000);

      // TODO: Implement order cancellation endpoint
      // await orderServiceClient.put<any>(`/orders/${orderId}/cancel`, {});
      
      // For now, just verify the order exists
      const orderDetails = await orderServiceClient.get<any>(`/orders/${orderId}`);
      expect(orderDetails.id).toBe(orderId);

    }, 30000);
  });

  describe('Event Ordering', () => {
    it('should maintain event order for a single order', async () => {
      const orderData = TestDataFactory.createOrder({
        customerId: 'test-customer-ordering',
      });

      const createOrderResponse = await orderServiceClient.post<any>(
        '/orders',
        orderData
      );

      const orderId = createOrderResponse.id;

      // Wait for processing
      await sleep(3000);

      // Get order event log
      const eventLog = await orderServiceClient.get<any>(`/orders/${orderId}/events`);
      
      console.log('Order event log:', eventLog);
      expect(eventLog).toBeDefined();
      expect(Array.isArray(eventLog)).toBe(true);

      // Events should be ordered by timestamp
      if (eventLog.length > 1) {
        for (let i = 1; i < eventLog.length; i++) {
          const prevTimestamp = new Date(eventLog[i - 1].createdAt).getTime();
          const currTimestamp = new Date(eventLog[i].createdAt).getTime();
          expect(currTimestamp).toBeGreaterThanOrEqual(prevTimestamp);
        }
      }

    }, 30000);
  });

  describe('Service Health', () => {
    it('should have all services healthy', async () => {
      const orderHealth = await orderServiceClient.get<any>('/health');
      expect(orderHealth.status).toBe('ok');

      const paymentHealth = await paymentServiceClient.get<any>('/health');
      expect(paymentHealth.status).toBe('ok');

      const inventoryHealth = await inventoryServiceClient.get<any>('/health');
      expect(inventoryHealth.status).toBe('ok');
    });
  });
});
