import { Settings } from 'lucide-react';

export default function AdminPanelPage() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="w-6 h-6" />
          Admin Panel
        </h1>
        <p className="text-gray-600 mt-1">
          Product management, notifications, and system health monitoring
        </p>
      </div>

      <div className="card text-center py-12">
        <Settings className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">
          Admin Panel Coming Soon
        </h2>
        <p className="text-gray-600 max-w-md mx-auto">
          This page will provide product CRUD operations, category management,
          notification history, and system health checks for all services.
        </p>
      </div>
    </div>
  );
}
