import { Injectable } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { pino } from 'pino';

const logger = pino({ name: 'InventoryClientService' });

interface StockLevel {
  productId: string;
  warehouseId: string;
  availableQuantity: number;
  reservedQuantity: number;
  totalQuantity: number;
}

@Injectable()
export class InventoryClientService {
  private client: AxiosInstance;

  constructor() {
    const baseURL = process.env.INVENTORY_SERVICE_URL || 'http://localhost:3002';
    this.client = axios.create({
      baseURL,
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    logger.info(`Inventory client configured with baseURL: ${baseURL}`);
  }

  /**
   * Get stock level for a product
   */
  async getStockLevel(productId: string, warehouseId = 'wh_MEL'): Promise<StockLevel | null> {
    try {
      const response = await this.client.get<StockLevel>(
        `/inventory/stock/${productId}`,
        {
          params: { warehouseId },
        }
      );
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        logger.warn(`Product ${productId} not found in inventory`);
        return null;
      }
      logger.error({ err: error, productId }, 'Failed to fetch stock level');
      return null;
    }
  }

  /**
   * Get stock levels for multiple products
   */
  async getBulkStockLevels(productIds: string[], warehouseId = 'wh_MEL'): Promise<Map<string, StockLevel>> {
    const stockLevels = new Map<string, StockLevel>();

    // Fetch in parallel for better performance
    const promises = productIds.map(async (productId) => {
      const stock = await this.getStockLevel(productId, warehouseId);
      if (stock) {
        stockLevels.set(productId, stock);
      }
    });

    await Promise.all(promises);
    return stockLevels;
  }

  /**
   * Check if product is in stock
   */
  async isInStock(productId: string, quantity = 1, warehouseId = 'wh_MEL'): Promise<boolean> {
    const stock = await this.getStockLevel(productId, warehouseId);
    if (!stock) return false;
    return stock.availableQuantity >= quantity;
  }
}
