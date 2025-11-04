import { apiClient } from './api-client';

export interface StockLevel {
  productId: string;
  warehouseId: string;
  available: number;
  reserved: number;
  version: number;
}

export interface Reservation {
  id: string;
  orderId: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: 'ACTIVE' | 'RELEASED';
  createdAt: string;
  expiresAt: string;
}

export interface AdjustStockRequest {
  productId: string;
  warehouseId: string;
  quantityChange: number;
  reason: string;
}

export interface StockInfo {
  productId: string;
  totalAvailable: number;
  totalReserved: number;
  warehouses: Array<{
    warehouseId: string;
    available: number;
    reserved: number;
  }>;
}

class InventoryService {
  private baseUrl = 'http://localhost:3002/inventory';

  async getStock(productId: string, warehouseId?: string): Promise<StockInfo | StockLevel> {
    const params = warehouseId ? { warehouseId } : {};
    return apiClient.get<StockInfo | StockLevel>(`${this.baseUrl}/stock/${productId}`, { params });
  }

  async adjustStock(data: AdjustStockRequest): Promise<StockLevel> {
    return apiClient.post<StockLevel>(`${this.baseUrl}/adjust`, data);
  }

  async getReservation(orderId: string): Promise<Reservation[]> {
    return apiClient.get<Reservation[]>(`${this.baseUrl}/reservations/${orderId}`);
  }

  async healthCheck(): Promise<{ status: string }> {
    return apiClient.get<{ status: string }>(`${this.baseUrl}/health`);
  }
}

export const inventoryService = new InventoryService();
