# Integration Tests

Comprehensive integration tests for the Eshop Kafka NestJS React Demo project.

**For complete testing documentation, see [../../docs/DEVELOPER-GUIDE.md#testing](../../docs/DEVELOPER-GUIDE.md#testing)**

## Overview

Tests validate the complete event-driven flow across all microservices:
- Order Service
- Payment Service  
- Inventory Service
- Outbox Relay Worker

## Test Suites

1. **E2E Order Flow** (`order-flow.e2e.test.ts`) - Complete order processing
2. **Idempotency Tests** (`idempotency.test.ts`) - Duplicate event handling
3. **Concurrent Processing** (`concurrent-processing.test.ts`) - Load and race conditions

## Quick Start

```bash
# 1. Start infrastructure
docker-compose up -d

# 2. Start all services (from project root)
npm run start:order-service
npm run start:payment-service
npm run start:inventory-service
npm run start:outbox-relay-worker

# 3. Run tests
cd apps/integration-tests
npm test
```

## Running Tests

```bash
# All tests
npm test

# Specific suite
npm test -- order-flow.e2e.test.ts

# With coverage
npm test -- --coverage

# Watch mode
npm test -- --watch
```

## Test Configuration

**Service Endpoints:**
- Order Service: http://localhost:3001
- Payment Service: http://localhost:3002
- Inventory Service: http://localhost:3004

**Timeouts:**
- Test: 30s
- Service startup: 60s
- Event processing wait: 2-5s

## Test Results

Tests validate:
- ✅ Order creation and status updates
- ✅ Payment processing and idempotency
- ✅ Inventory reservation with optimistic locking
- ✅ Event ordering and consistency
- ✅ Concurrent processing without race conditions

## Debugging

```bash
# Verbose logging
DEBUG=* npm test

# Service logs
docker-compose logs -f order-service
docker-compose logs -f payment-service
```

## Additional Documentation

- [Developer Guide - Testing](../../docs/DEVELOPER-GUIDE.md#testing)
- [Troubleshooting](../../docs/DEVELOPER-GUIDE.md#troubleshooting)
- [Service Documentation](../../docs/DEVELOPER-GUIDE.md#service-documentation)
