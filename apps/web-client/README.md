# Web Client

React web client for the Eshop Kafka NestJS React Demo. Provides a user interface for order management, inventory tracking, analytics visualization, and system administration.

**For complete development documentation, see [../../docs/DEVELOPER-GUIDE.md](../../docs/DEVELOPER-GUIDE.md)**

## Features

- **Order Management**: Create orders, track status, view order history
- **Inventory Dashboard**: Real-time stock levels, product management
- **Analytics Dashboard**: Revenue charts, order metrics, top products/customers
- **Admin Panel**: Product catalog management, notifications, system health

## Tech Stack

- React 18 + TypeScript 5.5
- Vite 5.4 (build tool)
- TanStack Query 5.56 (data fetching)
- React Router 6.26 (routing)
- Tailwind CSS 3.4 (styling)
- Axios 1.7 (HTTP client)
- Zod 3.23 (validation)
- Recharts 2.12 (charts)
- Lucide Icons

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env to set VITE_API_BASE_URL, etc.

# 3. Start dev server
npm run dev  # http://localhost:5173

# 4. Build for production
npm run build  # Output: dist/
```

## Pages

- **Home** (`/`) - System overview and quick actions
- **Create Order** (`/orders/create`) - Order form with product selection
- **Order Status** (`/orders/:orderId`) - Real-time order tracking with 3s polling
- **Inventory** (`/inventory`) - Stock levels and management
- **Analytics** (`/analytics`) - Business metrics and charts
- **Admin** (`/admin`) - Product/category management

## Project Structure

```
src/
├── components/        # Layout and reusable components
├── pages/            # Page components (6 pages)
├── services/         # API service layer (4 services)
├── App.tsx           # Root with routing
├── main.tsx          # Entry point
└── index.css         # Tailwind styles
```

## Configuration

### Environment Variables

```env
VITE_API_BASE_URL=http://localhost:3001              # Order Service
VITE_CATALOG_SERVICE_URL=http://localhost:3005       # Catalog Service
VITE_ANALYTICS_SERVICE_URL=http://localhost:3006     # Analytics Service
```

### API Client

Centralized Axios client with:
- Auth token injection
- Correlation ID generation
- Error handling
- 30s timeout

## Production Build

**Build Statistics:**
- JavaScript: 348KB (105KB gzipped)
- CSS: 16KB (3.7KB gzipped)
- Total: 364KB (108.7KB gzipped)

**Build Command:**
```bash
npm run build
```

**Deployment:**
- Output: `dist/` folder
- Ready for S3/CloudFront or any static host
- Includes index.html with asset hashes

## Development

```bash
npm run dev         # Start dev server (port 5173)
npm run build       # Production build
npm run preview     # Preview production build
npm run lint        # Run ESLint
npm run type-check  # TypeScript validation
```

## Troubleshooting

**Services not responding:**
```bash
# Check backend services are running
curl http://localhost:3001/health
curl http://localhost:3005/health
curl http://localhost:3006/health
```

**Build issues:**
```bash
# Clear and reinstall
rm -rf node_modules package-lock.json
npm install

# Clear Vite cache
rm -rf node_modules/.vite
```

For detailed troubleshooting, see [Developer Guide](../../docs/DEVELOPER-GUIDE.md#troubleshooting).

## Additional Documentation

- [Complete Developer Guide](../../docs/DEVELOPER-GUIDE.md)
- [Service Documentation](../../docs/DEVELOPER-GUIDE.md#service-documentation)
- [Integration Tests](../integration-tests/README.md)
- [Project Status](../../docs/TODO.md)

## Available Pages

### Home Page (`/`)
- System overview
- Quick actions
- Service status

### Create Order (`/orders/create`)
- Product selection from catalog
- Quantity and customer information
- Real-time stock validation
- Form validation with Zod

### Order Status (`/orders/:orderId`)
- Order details and timeline
- Payment status
- Inventory reservation status
- Event log
- Real-time updates (polling every 3 seconds)

### Inventory Dashboard (`/inventory`)
- Product list with stock levels
- Warehouse breakdown
- Stock adjustment form (admin)
- Low stock alerts

### Analytics Dashboard (`/analytics`)
- Revenue charts (daily/hourly)
- Order metrics
- Payment success rate
- Top products and customers
- Date range selector

### Admin Panel (`/admin`)
- Product management (CRUD)
- Category management
- Notification history
- System health checks

## API Integration

### Service Endpoints

All API calls go through the centralized `apiClient` with:
- Automatic auth token injection
- Correlation ID generation
- Error handling and transformation
- Request/response interceptors

Example usage:

```typescript
import { orderService } from '@/services/order.service';

// Create order
const order = await orderService.createOrder({
  customerId: 'cust-123',
  customerEmail: 'user@example.com',
  items: [{ productId: 'prod-001', quantity: 2 }]
});

// Get order status
const order = await orderService.getOrder(orderId);
```

### Data Fetching

Using TanStack Query for:
- Automatic caching
- Background refetching
- Loading and error states
- Optimistic updates

Example:

```typescript
const { data: order, isLoading, error } = useQuery({
  queryKey: ['order', orderId],
  queryFn: () => orderService.getOrder(orderId),
  refetchInterval: 3000, // Poll every 3 seconds
});
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:3000` | Order Service base URL |
| `VITE_CATALOG_SERVICE_URL` | `http://localhost:3005` | Catalog Service URL |
| `VITE_ANALYTICS_SERVICE_URL` | `http://localhost:3006` | Analytics Service URL |

## Development

### Code Linting

```bash
npm run lint
```

### Type Checking

```bash
npm run type-check
```

### Format Code

```bash
npm run format
```

## Deployment

### AWS S3 + CloudFront

1. Build production bundle:
```bash
npm run build
```

2. Create S3 bucket with static website hosting:
```bash
aws s3 mb s3://kafka-demo-web-client
aws s3 website s3://kafka-demo-web-client --index-document index.html
```

3. Upload build files:
```bash
aws s3 sync dist/ s3://kafka-demo-web-client
```

4. Create CloudFront distribution:
```bash
aws cloudfront create-distribution \
  --origin-domain-name kafka-demo-web-client.s3.amazonaws.com \
  --default-root-object index.html
```

5. Configure CORS on backend services to allow CloudFront domain.

### Vercel

```bash
npm install -g vercel
vercel
```

### Netlify

```bash
npm install -g netlify-cli
netlify deploy
```

## Troubleshooting

### CORS Issues

If you see CORS errors, ensure backend services have proper CORS configuration:

```typescript
// NestJS example
app.enableCors({
  origin: ['http://localhost:5173', 'https://your-domain.com'],
  credentials: true,
});
```

### API Connection Issues

1. Check backend services are running:
```bash
curl http://localhost:3000/health
curl http://localhost:3005/catalog/health
curl http://localhost:3006/analytics/health
```

2. Verify environment variables in `.env`

3. Check browser console for detailed error messages

### Build Issues

1. Clear node_modules and reinstall:
```bash
rm -rf node_modules package-lock.json
npm install
```

2. Clear Vite cache:
```bash
rm -rf node_modules/.vite
```

## Features Roadmap

- [ ] User authentication (JWT)
- [ ] WebSocket support for real-time updates
- [ ] Dark mode toggle
- [ ] Export analytics data (CSV/PDF)
- [ ] Advanced filtering and sorting
- [ ] Bulk operations
- [ ] Order cancellation
- [ ] Refund processing
- [ ] Customer management
- [ ] Role-based access control

## Contributing

1. Create feature branch
2. Make changes
3. Run linter and type check
4. Submit pull request

## License

MIT
