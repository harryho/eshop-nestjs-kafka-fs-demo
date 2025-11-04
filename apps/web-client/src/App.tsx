import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CreateOrderPage from './pages/CreateOrderPage';
import OrderStatusPage from './pages/OrderStatusPage';
import InventoryDashboardPage from './pages/InventoryDashboardPage';
import AnalyticsDashboardPage from './pages/AnalyticsDashboardPage';
import AdminPanelPage from './pages/AdminPanelPage';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/orders/create" element={<CreateOrderPage />} />
        <Route path="/orders/:orderId" element={<OrderStatusPage />} />
        <Route path="/inventory" element={<InventoryDashboardPage />} />
        <Route path="/analytics" element={<AnalyticsDashboardPage />} />
        <Route path="/admin" element={<AdminPanelPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
