import { Link } from 'react-router-dom';
import { ShoppingCart, Package, BarChart3, Bell } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Eshop Kafka NestJS React Demo
        </h1>
        <p className="text-gray-600">
          Event-driven order management system with transactional outbox pattern
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <QuickActionCard
          title="Create Order"
          description="Place a new order"
          icon={ShoppingCart}
          href="/orders/create"
          color="blue"
        />
        <QuickActionCard
          title="Inventory"
          description="View stock levels"
          icon={Package}
          href="/inventory"
          color="green"
        />
        <QuickActionCard
          title="Analytics"
          description="View metrics"
          icon={BarChart3}
          href="/analytics"
          color="purple"
        />
        <QuickActionCard
          title="Notifications"
          description="Email history"
          icon={Bell}
          href="/admin"
          color="orange"
        />
      </div>

      {/* System Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Architecture Overview
          </h2>
          <div className="space-y-3 text-sm">
            <ServiceInfo
              name="Order Service"
              port="3000"
              description="REST API, PostgreSQL, Transactional Outbox"
            />
            <ServiceInfo
              name="Payment Service"
              port="3001"
              description="Stripe integration, Idempotency"
            />
            <ServiceInfo
              name="Inventory Service"
              port="3002"
              description="Stock management, Optimistic locking"
            />
            <ServiceInfo
              name="Notification Service"
              port="3003"
              description="SendGrid emails, Rate limiting"
            />
            <ServiceInfo
              name="Catalog Service"
              port="3005"
              description="Product metadata, Redis caching"
            />
            <ServiceInfo
              name="Analytics Service"
              port="3006"
              description="TimescaleDB, Metrics aggregation"
            />
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Event Flow
          </h2>
          <div className="space-y-3 text-sm text-gray-600">
            <EventFlowStep
              step="1"
              title="Order Created"
              description="Customer places order via REST API"
            />
            <EventFlowStep
              step="2"
              title="OrderStatusChanged"
              description="Event published to Kafka via Outbox Relay"
            />
            <EventFlowStep
              step="3"
              title="Payment Processed"
              description="Payment Service charges customer"
            />
            <EventFlowStep
              step="4"
              title="Inventory Reserved"
              description="Stock reserved from warehouse"
            />
            <EventFlowStep
              step="5"
              title="Notification Sent"
              description="Customer receives email confirmation"
            />
            <EventFlowStep
              step="6"
              title="Analytics Updated"
              description="Metrics aggregated for dashboard"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface QuickActionCardProps {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  color: 'blue' | 'green' | 'purple' | 'orange';
}

function QuickActionCard({ title, description, icon: Icon, href, color }: QuickActionCardProps) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600',
  };

  return (
    <Link
      to={href}
      className="card hover:shadow-lg transition-shadow duration-200"
    >
      <div className={`w-12 h-12 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-4`}>
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-600">{description}</p>
    </Link>
  );
}

function ServiceInfo({ name, port, description }: { name: string; port: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-2 h-2 rounded-full bg-green-500 mt-1.5 flex-shrink-0" />
      <div>
        <div className="font-medium text-gray-900">
          {name} <span className="text-gray-500 font-normal">:{port}</span>
        </div>
        <div className="text-gray-600">{description}</div>
      </div>
    </div>
  );
}

function EventFlowStep({ step, title, description }: { step: string; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
        {step}
      </div>
      <div>
        <div className="font-medium text-gray-900">{title}</div>
        <div className="text-gray-600">{description}</div>
      </div>
    </div>
  );
}
