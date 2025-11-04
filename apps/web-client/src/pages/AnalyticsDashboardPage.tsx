import { BarChart3 } from 'lucide-react';

export default function AnalyticsDashboardPage() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6" />
          Analytics Dashboard
        </h1>
        <p className="text-gray-600 mt-1">
          Revenue metrics, order analytics, and business insights
        </p>
      </div>

      <div className="card text-center py-12">
        <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-gray-900 mb-2">
          Analytics Dashboard Coming Soon
        </h2>
        <p className="text-gray-600 max-w-md mx-auto">
          This page will display revenue charts, order metrics, payment success rates,
          top products, and customer analytics with date range selectors.
        </p>
      </div>
    </div>
  );
}
