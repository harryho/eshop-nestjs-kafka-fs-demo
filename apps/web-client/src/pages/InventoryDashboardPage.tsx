import { Package } from 'lucide-react';

export default function InventoryDashboardPage() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Package className="w-6 h-6" />
          Inventory Dashboard
        </h1>
        <p className="text-gray-600 mt-1">
          View and manage product stock levels
        </p>
      </div>

      <div className="card text-center py-12">
        <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">
          Inventory Dashboard Coming Soon
        </h2>
        <p className="text-gray-600 max-w-md mx-auto">
          This page will display product stock levels across warehouses,
          low stock alerts, and stock adjustment tools.
        </p>
      </div>
    </div>
  );
}
