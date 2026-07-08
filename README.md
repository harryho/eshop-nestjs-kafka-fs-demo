# E-Shop Kafka Microservices Demo (NestJS)

[![GitHub](https://img.shields.io/badge/GitHub-harryho/eshop--nestjs--kafka--fs--demo-181717?logo=github)](https://github.com/harryho/eshop-nestjs-kafka-fs-demo)
[![NestJS](https://img.shields.io/badge/NestJS-11.1.8-E0234E?logo=nestjs)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5.3-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Kafka](https://img.shields.io/badge/Kafka-Latest-231F20?logo=apache-kafka)](https://kafka.apache.org/)

**Event-driven microservices architecture** built with NestJS, Kafka, and React — demonstrating the transactional outbox pattern, idempotent payment processing, optimistic inventory locking, and distributed tracing.

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- npm 10+

### Get Running in 5 Minutes

```bash
# 1. Install dependencies
npm install

# 2. Start infrastructure (Kafka, PostgreSQL, Redis, etc.)
docker-compose up -d

# 3. Run database migrations
cd apps/order-service && npx prisma migrate deploy && cd ../..
cd apps/inventory-service && npx prisma migrate deploy && cd ../..
cd apps/catalog-service && npx prisma migrate deploy && cd ../..
cd apps/analytics-service && npx prisma migrate deploy && cd ../..

# 4. Build shared libraries
npx nx build @app/common

# 5. Start services (in separate terminals)
npm run start:order-service      # Port 3001
npm run start:payment-service    # Port 3004
npm run start:inventory-service  # Port 3002
npm run start:outbox-relay-worker
npm run start:catalog-service    # Port 3005
npm run start:analytics-service  # Port 3006
npm run start:notification-service # Port 3007

# 6. Start web client
cd apps/web-client && npm run dev  # http://localhost:5173
```

### Create Your First Order

```bash
curl -X POST http://localhost:3001/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "cust-123",
    "customerEmail": "test@example.com",
    "items": [{
      "productId": "prod-001",
      "productName": "Test Product",
      "quantity": 2,
      "unitPrice": 99.99
    }]
  }'
```

## Architecture

### Services

| Service | Port | Description |
|---------|------|-------------|
| **Order Service** | 3001 | Order management REST API with event sourcing |
| **Payment Service** | 3004 | Stripe payment processing with idempotency |
| **Inventory Service** | 3002 | Stock management with optimistic locking |
| **Outbox Relay Worker** | 3003 | Reliable event publishing to Kafka |
| **Catalog Service** | 3005 | Product catalog with Redis caching |
| **Analytics Service** | 3006 | Metrics and business intelligence |
| **Notification Service** | 3007 | Email notifications via SendGrid |
| **Web Client** | 5173 | React web application |

### Event Flow

```
Order Created → OrderStatusChanged (PLACED) → Kafka
                         ↓
              Payment Service → PaymentProcessed
                         ↓
              Inventory Service → Stock Reserved
                         ↓
              Notification Service → Email Sent
                         ↓
              Analytics Service → Metrics Updated
```

### Tech Stack

**Backend:**
- NestJS 11.1.8
- KafkaJS
- Prisma 6.18.0
- PostgreSQL
- Redis
- TimescaleDB (Analytics)

**Frontend:**
- React 18.3.1
- TypeScript 5.5.3
- Vite 5.4.3
- TanStack Query 5.56.0
- Tailwind CSS 3.4.11

**Infrastructure:**
- Kafka (Event streaming)
- Docker Compose (Local development)
- Jaeger (Distributed tracing)
- Prometheus (Metrics)
- Grafana (Dashboards)

## Monitoring & Observability

| Tool | URL | Purpose |
|------|-----|---------|
| Kafka UI | http://localhost:8080 | Browse topics and messages |
| Jaeger | http://localhost:16686 | Distributed tracing |
| Prometheus | http://localhost:9090 | Metrics collection |
| Grafana | http://localhost:3100 | Dashboards |

## Testing

```bash
# Run integration tests
cd apps/integration-tests && npm test

# Run with coverage
cd apps/integration-tests && npm test -- --coverage
```

## Development

```bash
# Build all services
npm run build

# Lint
npm run lint

# Format
npm run format

# Type check
npm run type-check
```

## Nx Workspace

This project uses [Nx](https://nx.dev) for monorepo management:

```bash
# Visualize project graph
npx nx graph

# See all available tasks
npx nx show projects
```

## Repository

```text
  repo:    https://github.com/harryho/eshop-nestjs-kafka-fs-demo
  clone:   git clone https://github.com/harryho/eshop-nestjs-kafka-fs-demo.git
  topics:  NestJS · Kafka · Microservices · Event-Driven · TypeScript · React
```

## License

MIT — see [LICENSE](LICENSE) for details.
