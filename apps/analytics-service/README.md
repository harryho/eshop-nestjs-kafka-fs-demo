# Analytics Service

The Analytics Service is responsible for event ingestion, metrics aggregation, and providing a dashboard API for business intelligence and monitoring.

## Features

- **Event Ingestion**: Consumes events from Kafka topics (OrderStatusChanged, PaymentProcessed, InventoryAdjusted, StockLevelChanged)
- **Batch Processing**: Processes events in batches of 100 with 5-second interval for efficient database writes
- **Real-time Aggregation**: Updates pre-aggregated metrics on event consumption
- **Time-series Storage**: Uses TimescaleDB for efficient time-series analytics
- **Dashboard API**: Provides REST endpoints for analytics queries
- **Data Retention**: Configurable retention policies (90 days raw, 365 days aggregated)

## Database Schema

### Events Table
Raw event storage for detailed analysis
- `eventType`: Type of event (OrderStatusChanged, PaymentProcessed, etc.)
- `eventData`: Full event payload (JSONB)
- `occurredAt`: Event timestamp
- Associated IDs: orderId, customerId, productId

### Aggregated Metrics Tables
- **DailyOrderMetrics**: Daily order counts, revenue, completion rates
- **HourlyOrderMetrics**: Hourly order volume and revenue
- **PaymentMetrics**: Payment success/failure rates, transaction volumes
- **ProductMetrics**: Product order counts, quantities sold, revenue
- **CustomerMetrics**: Customer lifetime value, order frequency

## API Endpoints

### Order Analytics
- `GET /analytics/orders/daily?startDate=2024-01-01&endDate=2024-01-31`
- `GET /analytics/orders/hourly?startDate=2024-01-01T00:00:00Z&endDate=2024-01-01T23:59:59Z`

### Revenue Analytics
- `GET /analytics/revenue?startDate=2024-01-01&endDate=2024-01-31`

### Payment Analytics
- `GET /analytics/payments?startDate=2024-01-01&endDate=2024-01-31`

### Product Analytics
- `GET /analytics/products/top?limit=20`
- `GET /analytics/products/:productId`

### Customer Analytics
- `GET /analytics/customers/top?limit=20`
- `GET /analytics/customers/:customerId`

### System Analytics
- `GET /analytics/stats` - Overall system statistics
- `GET /analytics/health` - Health check

### Data Management
- `DELETE /analytics/events/cleanup?daysToKeep=90` - Clean up old events

## Local Development

### Prerequisites
- Node.js 20+
- PostgreSQL with TimescaleDB extension (or use Docker Compose)
- Kafka cluster running

### Setup

1. Install dependencies:
```bash
npm install
```

2. Copy environment variables:
```bash
cp .env.example .env
```

3. Start infrastructure (PostgreSQL with TimescaleDB + Kafka):
```bash
docker-compose up -d analytics-db kafka
```

4. Run Prisma migrations:
```bash
npx prisma migrate dev --name init
```

5. Start the service:
```bash
npm run dev
```

The service will start on port 3006 (configured in .env).

### API Documentation

Once running, access Swagger documentation at:
- http://localhost:3006/api

## Database Management

### Run Migrations
```bash
npx prisma migrate dev
```

### Generate Prisma Client
```bash
npx prisma generate
```

### View Data in Prisma Studio
```bash
npx prisma studio
```

### Enable TimescaleDB Extension
The TimescaleDB extension should be enabled automatically, but if needed:
```sql
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Convert tables to hypertables for time-series optimization
SELECT create_hypertable('Event', 'occurredAt');
SELECT create_hypertable('DailyOrderMetrics', 'date');
SELECT create_hypertable('HourlyOrderMetrics', 'hour');
SELECT create_hypertable('PaymentMetrics', 'date');
```

## Event Processing

### Kafka Topics Consumed
- `OrderStatusChanged` - Order lifecycle events
- `PaymentProcessed` - Payment success/failure events
- `InventoryAdjusted` - Inventory adjustment events
- `StockLevelChanged` - Stock level change events

### Batch Processing
Events are batched for efficient database writes:
- **Batch Size**: 100 events
- **Batch Interval**: 5 seconds
- **Retry Logic**: Failed batches are retried with exponential backoff

### Metrics Aggregation
Real-time aggregation happens on event consumption:
- Order metrics updated on OrderStatusChanged
- Payment metrics updated on PaymentProcessed
- Product metrics updated on OrderStatusChanged (with items)
- Customer metrics updated on OrderStatusChanged

## Data Retention

Configure retention policies in `.env`:
- `EVENT_RETENTION_DAYS`: Days to keep raw events (default: 90)
- `METRICS_RETENTION_DAYS`: Days to keep aggregated metrics (default: 365)

Run cleanup manually:
```bash
curl -X DELETE "http://localhost:3006/analytics/events/cleanup?daysToKeep=90"
```

Or schedule with cron job in production.

## Performance Optimization

### Database Indexes
Prisma schema includes indexes on:
- Event timestamps and IDs
- Metric dates and dimensions
- Foreign key relationships

### TimescaleDB Optimizations
- Hypertables for automatic time-based partitioning
- Compression policies for older data
- Continuous aggregates for complex queries

### Batch Processing
- Reduces database round-trips
- Improves write throughput
- Handles backpressure from Kafka

## Monitoring

### Health Check
```bash
curl http://localhost:3006/analytics/health
```

### Metrics Endpoints
- System statistics: `GET /analytics/stats`
- Event processing rate: Monitored via Prometheus metrics (if configured)

### Distributed Tracing
Integrates with Jaeger for request tracing:
- Kafka consumer spans
- Database query spans
- HTTP request spans

## Testing

### Run Unit Tests
```bash
npm run test
```

### Run Integration Tests
```bash
npm run test:e2e
```

### Sample Query
```bash
# Get daily orders for last 30 days
START_DATE=$(date -d '30 days ago' -Idate)
END_DATE=$(date -Idate)
curl "http://localhost:3006/analytics/orders/daily?startDate=${START_DATE}&endDate=${END_DATE}"
```

## Troubleshooting

### Database Connection Issues
- Ensure PostgreSQL is running: `docker-compose ps analytics-db`
- Check connection string in `.env`
- Verify database exists: `psql -h localhost -p 5435 -U postgres -l`

### Kafka Consumer Not Receiving Events
- Check Kafka broker connectivity: `docker-compose logs kafka`
- Verify topics exist: Visit Kafka UI at http://localhost:8080
- Check consumer group lag: Kafka UI > Consumer Groups

### Slow Query Performance
- Enable TimescaleDB hypertables (see Database Management section)
- Add indexes on frequently queried columns
- Use time-based partitioning for large tables

## Architecture Notes

### Event Flow
1. Services publish events to Kafka topics
2. Analytics Service consumes events via Kafka consumer
3. Events are batched and stored in Events table
4. Metrics are updated in real-time via upsert operations
5. Dashboard API queries pre-aggregated metrics

### Scalability
- Horizontal scaling: Multiple consumer instances with same group ID
- Partitioned topics: Parallel processing across consumers
- Database sharding: Future enhancement for massive scale

### Data Consistency
- At-least-once delivery from Kafka
- Idempotent aggregation logic (upsert operations)
- Transaction boundaries for batch writes

## Future Enhancements

- [ ] Continuous aggregates for complex queries
- [ ] Real-time dashboard with WebSockets
- [ ] Machine learning models for predictions
- [ ] Data export to data warehouse (Snowflake, BigQuery)
- [ ] Anomaly detection and alerting
