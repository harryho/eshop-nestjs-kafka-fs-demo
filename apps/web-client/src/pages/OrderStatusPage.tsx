import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { 
  Package, 
  CreditCard, 
  CheckCircle, 
  XCircle, 
  Clock,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import { orderService, Order, OrderEvent } from '../services/order.service';
import { format } from 'date-fns';

export default function OrderStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();

  // Fetch order with polling
  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => orderService.getOrder(orderId!),
    refetchInterval: 3000, // Poll every 3 seconds
    enabled: !!orderId,
  });

  // Fetch order events
  const { data: events } = useQuery({
    queryKey: ['order-events', orderId],
    queryFn: () => orderService.getOrderEvents(orderId!),
    refetchInterval: 3000,
    enabled: !!orderId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-600">
          <RefreshCw className="w-5 h-5 animate-spin" />
          Loading order...
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex items-center gap-3 mb-2">
            <XCircle className="w-6 h-6 text-red-600" />
            <h2 className="text-lg font-semibold text-red-900">Order Not Found</h2>
          </div>
          <p className="text-red-700">
            {(error as any)?.message || 'The order you are looking for does not exist.'}
          </p>
          <Link to="/" className="btn btn-secondary mt-4 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <Link to="/" className="text-primary-600 hover:text-primary-700 flex items-center gap-1 mb-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">
          Order #{order.id.substring(0, 8)}
        </h1>
        <p className="text-gray-600 mt-1">
          Created {format(new Date(order.createdAt), 'PPpp')}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Status */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Status</h2>
            <OrderStatusBadge status={order.status} />
            <OrderTimeline status={order.status} />
          </div>

          {/* Order Items */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Items</h2>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Product
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">
                      Price
                    </th>
                    <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">
                      Qty
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {order.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {item.productName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">
                        ${item.unitPrice.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-center">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">
                        ${(item.quantity * item.unitPrice).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      Total ({order.currency}):
                    </td>
                    <td className="px-4 py-3 text-right text-lg font-bold text-gray-900">
                      ${order.totalAmount.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Event Log */}
          {events && events.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Event Log</h2>
              <div className="space-y-3">
                {events.map((event) => (
                  <EventLogItem key={event.id} event={event} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Customer Info */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Customer</h3>
            <div className="space-y-2 text-sm">
              <div>
                <div className="text-gray-600">Customer ID</div>
                <div className="font-medium text-gray-900">{order.customerId}</div>
              </div>
              <div>
                <div className="text-gray-600">Email</div>
                <div className="font-medium text-gray-900">{order.customerEmail}</div>
              </div>
            </div>
          </div>

          {/* Payment Status */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Payment
            </h3>
            <PaymentStatusIndicator status={order.status} />
          </div>

          {/* Inventory Status */}
          <div className="card">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Package className="w-4 h-4" />
              Inventory
            </h3>
            <InventoryStatusIndicator status={order.status} />
          </div>

          {/* Actions */}
          <button
            onClick={() => refetch()}
            className="btn btn-secondary w-full flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh Status
          </button>
        </div>
      </div>
    </div>
  );
}

function OrderStatusBadge({ status }: { status: Order['status'] }) {
  const config = {
    PENDING: { color: 'bg-gray-100 text-gray-800', icon: Clock },
    PLACED: { color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
    RESERVED: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
    COMPLETED: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
    CANCELLED: { color: 'bg-red-100 text-red-800', icon: XCircle },
  };

  const { color, icon: Icon } = config[status] || config.PENDING;

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${color}`}>
      <Icon className="w-4 h-4" />
      {status}
    </div>
  );
}

function OrderTimeline({ status }: { status: Order['status'] }) {
  const steps = [
    { name: 'Order Placed', status: 'PLACED', completed: ['PLACED', 'RESERVED', 'COMPLETED'].includes(status) },
    { name: 'Payment Processed', status: 'PLACED', completed: ['RESERVED', 'COMPLETED'].includes(status) },
    { name: 'Inventory Reserved', status: 'RESERVED', completed: ['RESERVED', 'COMPLETED'].includes(status) },
    { name: 'Completed', status: 'COMPLETED', completed: status === 'COMPLETED' },
  ];

  if (status === 'CANCELLED') {
    return (
      <div className="mt-4 p-4 bg-red-50 rounded-lg text-sm text-red-800">
        This order has been cancelled.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      {steps.map((step, index) => (
        <div key={index} className="flex items-start gap-3">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
            step.completed ? 'bg-green-100' : 'bg-gray-100'
          }`}>
            {step.completed ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : (
              <Clock className="w-5 h-5 text-gray-400" />
            )}
          </div>
          <div>
            <div className={`font-medium ${step.completed ? 'text-gray-900' : 'text-gray-500'}`}>
              {step.name}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PaymentStatusIndicator({ status }: { status: Order['status'] }) {
  const isProcessed = ['RESERVED', 'COMPLETED'].includes(status);
  
  return (
    <div className="text-sm">
      {isProcessed ? (
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle className="w-4 h-4" />
          <span>Payment successful</span>
        </div>
      ) : status === 'CANCELLED' ? (
        <div className="flex items-center gap-2 text-red-600">
          <XCircle className="w-4 h-4" />
          <span>Payment failed or cancelled</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-gray-600">
          <Clock className="w-4 h-4" />
          <span>Processing payment...</span>
        </div>
      )}
    </div>
  );
}

function InventoryStatusIndicator({ status }: { status: Order['status'] }) {
  const isReserved = ['RESERVED', 'COMPLETED'].includes(status);
  
  return (
    <div className="text-sm">
      {isReserved ? (
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle className="w-4 h-4" />
          <span>Stock reserved</span>
        </div>
      ) : status === 'CANCELLED' ? (
        <div className="flex items-center gap-2 text-gray-600">
          <XCircle className="w-4 h-4" />
          <span>Stock released</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-gray-600">
          <Clock className="w-4 h-4" />
          <span>Awaiting reservation...</span>
        </div>
      )}
    </div>
  );
}

function EventLogItem({ event }: { event: OrderEvent }) {
  return (
    <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
      <div className="w-2 h-2 rounded-full bg-primary-500 mt-2 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-gray-900">{event.eventType}</span>
          <span className="text-xs text-gray-500">
            {format(new Date(event.occurredAt), 'HH:mm:ss')}
          </span>
        </div>
        <div className="text-xs text-gray-600 mt-1 font-mono">
          {JSON.stringify(event.eventData, null, 2)}
        </div>
      </div>
    </div>
  );
}
