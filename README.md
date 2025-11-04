# Kafka Microservices Demo

**Event-Driven Microservices Architecture with NestJS, Kafka, and React**

[![NestJS](https://img.shields.io/badge/NestJS-11.1.8-E0234E?logo=nestjs)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5.3-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Kafka](https://img.shields.io/badge/Kafka-Latest-231F20?logo=apache-kafka)](https://kafka.apache.org/)

---

## 🚀 Quick Start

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

---

## 📚 Documentation

### For Developers

👉 **[Complete Developer Guide](docs/DEVELOPER-GUIDE.md)** - Everything you need to develop, test, and debug

**Quick Links:**
- [Getting Started](docs/DEVELOPER-GUIDE.md#getting-started) - Initial setup
- [Service Documentation](docs/DEVELOPER-GUIDE.md#service-documentation) - API endpoints and usage
- [Testing Guide](docs/DEVELOPER-GUIDE.md#testing) - Running tests
- [Debugging](docs/DEVELOPER-GUIDE.md#debugging) - Debug tools and techniques
- [Troubleshooting](docs/DEVELOPER-GUIDE.md#troubleshooting) - Common issues and solutions

### Project Documentation

- 📋 [Project Status & TODO](docs/TODO.md) - Current progress (85% complete)
- 🏗️ [Architecture Overview](docs/IMPLEMENTATION-SUMMARY.md) - System design
- 📝 [Requirements](docs/REQ.md) - Event schemas and specifications
- 🚢 [Week 12 Summary](docs/WEEK-12-DEPLOYMENT-SUMMARY.md) - Latest deployment status

### Service-Specific Docs

- [Web Client](apps/web-client/README.md) - React app guide
- [Integration Tests](apps/integration-tests/README.md) - Testing suite
- [Analytics Service](apps/analytics-service/README.md) - Analytics API

---

## 🏛️ Architecture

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
- NestJS 11.1.8 (Framework)
- KafkaJS (Kafka client)
- Prisma 6.18.0 (ORM)
- PostgreSQL (Database)
- Redis (Caching)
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

---

## 🔍 Monitoring & Observability

- **Kafka UI:** http://localhost:8080 - Browse topics and messages
- **Jaeger:** http://localhost:16686 - Distributed tracing (currently disabled)
- **Prometheus:** http://localhost:9090 - Metrics collection
- **Grafana:** http://localhost:3100 - Dashboards
- **API Docs:** 
  - Order Service: http://localhost:3001/api
  - Catalog Service: http://localhost:3005/api
  - Analytics Service: http://localhost:3006/api

---

## ✅ Project Status

**Current Progress:** 85% (12 of 14 weeks complete)

- ✅ All 7 backend services implemented and operational
- ✅ React web client with production build ready
- ✅ Event-driven architecture with transactional outbox pattern
- ✅ Integration tests passing
- ✅ Docker Compose local environment
- ⏳ AWS deployment pending (MSK, ECR, ECS, RDS, S3/CloudFront)

See [docs/TODO.md](docs/TODO.md) for detailed progress tracking.

---

## 🧪 Testing

```bash
# Run integration tests
cd apps/integration-tests
npm test

# Run specific test suite
npm test -- order-flow.e2e.test.ts

# Run with coverage
npm test -- --coverage
```

See [Developer Guide - Testing](docs/DEVELOPER-GUIDE.md#testing) for more details.

---

## 🛠️ Development

### Building

```bash
# Build all services
npm run build

# Build specific service
npx nx build <service-name>

# Build web client for production
cd apps/web-client && npm run build
```

### Code Quality

```bash
# Lint
npm run lint

# Format
npm run format

# Type check
npm run type-check
```

---

## 📦 Nx Workspace

This project uses [Nx](https://nx.dev) for monorepo management.

```bash
# Visualize project graph
npx nx graph

# Run task for specific project
npx nx <target> <project-name>

# See all available tasks
npx nx show projects
```

---

## 🤝 Contributing

1. Read the [Developer Guide](docs/DEVELOPER-GUIDE.md)
2. Check [TODO.md](docs/TODO.md) for open tasks
3. Follow code style (ESLint + Prettier)
4. Write tests for new features
5. Update documentation

---

## 📄 License

MIT License - See LICENSE file for details

---

## 📞 Support

- Check [Troubleshooting Guide](docs/DEVELOPER-GUIDE.md#troubleshooting)
- Review [Service Documentation](docs/DEVELOPER-GUIDE.md#service-documentation)
- See [Known Issues](docs/TODO.md#known-limitations-to-be-addressed)

---

**Built with ❤️ using NestJS, React, and Kafka**
