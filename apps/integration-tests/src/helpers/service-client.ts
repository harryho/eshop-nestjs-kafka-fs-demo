import axios, { AxiosInstance } from 'axios';

export interface ServiceConfig {
  baseURL: string;
  timeout?: number;
}

export class ServiceClient {
  private client: AxiosInstance;

  constructor(config: ServiceConfig) {
    this.client = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 5000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async get<T>(path: string): Promise<T> {
    const response = await this.client.get<T>(path);
    return response.data;
  }

  async post<T>(path: string, data: any): Promise<T> {
    const response = await this.client.post<T>(path, data);
    return response.data;
  }

  async put<T>(path: string, data: any): Promise<T> {
    const response = await this.client.put<T>(path, data);
    return response.data;
  }

  async delete<T>(path: string): Promise<T> {
    const response = await this.client.delete<T>(path);
    return response.data;
  }
}

// Service clients
export const orderServiceClient = new ServiceClient({
  baseURL: 'http://localhost:3001',
  timeout: 10000,
});

export const paymentServiceClient = new ServiceClient({
  baseURL: 'http://localhost:3002',
  timeout: 10000,
});

export const inventoryServiceClient = new ServiceClient({
  baseURL: 'http://localhost:3004',
  timeout: 10000,
});

// Health check utility
export async function waitForService(
  client: ServiceClient,
  maxRetries = 10,
  delayMs = 1000
): Promise<boolean> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await client.get('/health');
      return true;
    } catch (error) {
      if (i < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  return false;
}

// Sleep utility
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
