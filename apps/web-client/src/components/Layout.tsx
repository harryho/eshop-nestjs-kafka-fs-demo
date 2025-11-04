import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Package, BarChart3, Settings, ShoppingCart } from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();

  const navigation = [
    { name: 'Home', href: '/', icon: Home },
    { name: 'Create Order', href: '/orders/create', icon: ShoppingCart },
    { name: 'Inventory', href: '/inventory', icon: Package },
    { name: 'Analytics', href: '/analytics', icon: BarChart3 },
    { name: 'Admin', href: '/admin', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 w-64 bg-white shadow-lg">
        <div className="flex h-16 items-center px-6 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900">Kafka Demo</h1>
        </div>
        <nav className="mt-6 px-3">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-1',
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        
        {/* Service Status */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200">
          <div className="text-xs text-gray-500 mb-2">Service Status</div>
          <div className="space-y-1">
            <ServiceStatus name="Orders" status="online" />
            <ServiceStatus name="Payments" status="online" />
            <ServiceStatus name="Inventory" status="online" />
            <ServiceStatus name="Catalog" status="online" />
            <ServiceStatus name="Analytics" status="online" />
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="pl-64">
        <main className="py-6 px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function ServiceStatus({ name, status }: { name: string; status: 'online' | 'offline' }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-gray-600">{name}</span>
      <span
        className={clsx(
          'flex items-center gap-1',
          status === 'online' ? 'text-green-600' : 'text-red-600'
        )}
      >
        <span className="w-2 h-2 rounded-full bg-current" />
        {status}
      </span>
    </div>
  );
}

function clsx(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
