import { apiClient } from './api-client';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  categoryId: string;
  category?: Category;
  brand?: string;
  imageUrl?: string;
  active: boolean;
  stock?: ProductStock;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface ProductStock {
  productId: string;
  available: number;
  reserved: number;
  warehouses: Array<{
    warehouseId: string;
    available: number;
    reserved: number;
  }>;
}

export interface CreateProductRequest {
  name: string;
  description: string;
  price: number;
  currency?: string;
  categoryId: string;
  brand?: string;
  imageUrl?: string;
}

export interface UpdateProductRequest {
  name?: string;
  description?: string;
  price?: number;
  categoryId?: string;
  brand?: string;
  imageUrl?: string;
  active?: boolean;
}

export interface GetProductsParams {
  page?: number;
  limit?: number;
  categoryId?: string;
  brand?: string;
  search?: string;
  active?: boolean;
}

export interface ProductsResponse {
  success: boolean;
  data: Product[];
  total: number;
  page: number;
  limit: number;
}

class CatalogService {
  private baseUrl = 'http://localhost:3005/catalog';

  async getProducts(params?: GetProductsParams): Promise<ProductsResponse> {
    return apiClient.get<ProductsResponse>(`${this.baseUrl}/products`, { params });
  }

  async getProduct(productId: string): Promise<Product> {
    const response = await apiClient.get<{ success: boolean; data: Product }>(
      `${this.baseUrl}/products/${productId}`
    );
    return response.data;
  }

  async createProduct(data: CreateProductRequest): Promise<Product> {
    const response = await apiClient.post<{ success: boolean; data: Product }>(
      `${this.baseUrl}/products`,
      data
    );
    return response.data;
  }

  async updateProduct(productId: string, data: UpdateProductRequest): Promise<Product> {
    const response = await apiClient.put<{ success: boolean; data: Product }>(
      `${this.baseUrl}/products/${productId}`,
      data
    );
    return response.data;
  }

  async deleteProduct(productId: string): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/products/${productId}`);
  }

  async getCategories(): Promise<Category[]> {
    const response = await apiClient.get<{ success: boolean; data: Category[] }>(
      `${this.baseUrl}/categories`
    );
    return response.data;
  }

  async getBrands(): Promise<string[]> {
    const response = await apiClient.get<{ success: boolean; data: string[] }>(
      `${this.baseUrl}/brands`
    );
    return response.data;
  }

  async healthCheck(): Promise<{ status: string }> {
    return apiClient.get<{ status: string }>(`${this.baseUrl}/health`);
  }
}

export const catalogService = new CatalogService();
