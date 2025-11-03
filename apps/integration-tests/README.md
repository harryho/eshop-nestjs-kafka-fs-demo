# Integration Tests

Comprehensive integration tests for the Kafka Microservices Demo project.

## Overview

These tests validate the complete event-driven flow across all microservices:
- Order Service
- Payment Service  
- Inventory Service
- Outbox Relay Worker

## Test Suites

### 1. E2E Order Flow (`order-flow.e2e.test.ts`)
Tests the complete order processing flow from creation to inventory reservation:
- Order creation via REST API
- Event publishing through transactional outbox
- Payment processing
- Inventory reservation
- Event ordering validation
- Service health checks

### 2. Idempotency Tests (`idempotency.test.ts`)
Validates that duplicate events are handled correctly:
- Payment idempotency (no duplicate charges)
- Duplicate order creation handling
- Event deduplication

### 3. Concurrent Processing Tests (`concurrent-processing.test.ts`)
Tests system behavior under concurrent load:
- Multiple concurrent order creations
- Race condition prevention in inventory
- Overselling prevention
- Payment processing under load
- Performance benchmarks

## Prerequisites

Before running tests, ensure all services are running:

```bash
# Start infrastructure (from project root)
docker-compose up -d

# Start services
cd apps/order-service && npm run start:dev &
cd apps/payment-service && npm run start:dev &
cd apps/outbox-relay-worker && npm run start:dev &
cd apps/inventory-service && npm run start:dev &
```

## Running Tests

```bash
# Install dependencies
npm install

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run E2E tests only
npm run test:e2e

# Run with coverage
npm run test:coverage
```

## Test Configuration

### Service Endpoints
Tests connect to services on these ports:
- Order Service: `http://localhost:3001`
- Payment Service: `http://localhost:3002`
- Inventory Service: `http://localhost:3004`

### Timeouts
- Individual test timeout: 30 seconds
- beforeAll timeout: 60 seconds (service startup)
- Event processing wait: 2-5 seconds

## Test Data

The `TestDataFactory` helper generates test data:
- Random customer IDs and emails
- Sample products with quantities and prices
- Realistic order totals with tax and shipping

## CI/CD Integration

These tests are designed to run in CI/CD pipelines:

```yaml
# Example GitHub Actions
- name: Run Integration Tests
  run: |
    docker-compose up -d
    npm run test:ci
  env:
    NODE_ENV: test
```

## Test Results

Tests validate:
- ✅ Order creation and status updates
- ✅ Payment processing and idempotency
- ✅ Inventory reservation with optimistic locking
- ✅ Event ordering and consistency
- ✅ Service health and availability
- ✅ Concurrent processing without race conditions
- ✅ Performance under load

## Debugging

Enable verbose logging:
```bash
DEBUG=* npm test
```

View service logs:
```bash
docker-compose logs -f order-service
docker-compose logs -f payment-service
docker-compose logs -f inventory-service
```

## Known Limitations

1. **Test Data Seeding**: Currently tests don't seed inventory data, so some assertions are commented out
2. **Order Cancellation**: Cancellation endpoint not yet implemented
3. **Retry Testing**: Retry mechanism tests require simulated failures (TODO)
4. **DLQ Testing**: Dead letter queue tests require non-retryable error injection (TODO)

## Future Enhancements

- [ ] Add Testcontainers for isolated database instances
- [ ] Implement test data seeding/cleanup
- [ ] Add chaos engineering tests (service failures)
- [ ] Add performance regression tests
- [ ] Implement load testing suite (1K, 10K orders)
- [ ] Add contract testing between services
- [ ] Implement snapshot testing for events

## Contributing

When adding new tests:
1. Follow the existing test structure
2. Use `TestDataFactory` for test data
3. Add proper cleanup in `afterEach`
4. Document test purpose in comments
5. Keep tests isolated and idempotent
6. Add timeout handling for async operations

## Support

For issues or questions about tests:
- Check service logs first
- Verify all services are healthy
- Ensure infrastructure (Kafka, PostgreSQL) is running
- Review test documentation above
