import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { RedisService } from './redis.service.js';
import { InventoryClientService } from './inventory-client.service.js';
import { CreateProductDto, UpdateProductDto, ProductQueryDto } from './catalog.dto.js';
import { pino } from 'pino';

const logger = pino({ name: 'CatalogService' });

interface ProductWithStock {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  price: string;
  currency: string;
  category: string;
  brand: string | null;
  imageUrl: string | null;
  metadata: any;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  version: number;
  stock?: {
    availableQuantity: number;
    inStock: boolean;
  };
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly inventoryClient: InventoryClientService,
  ) {}

  /**
   * Create a new product
   */
  async createProduct(dto: CreateProductDto): Promise<ProductWithStock> {
    // Check if SKU already exists
    const existing = await this.prisma.product.findUnique({
      where: { sku: dto.sku },
    });

    if (existing) {
      throw new ConflictException(`Product with SKU ${dto.sku} already exists`);
    }

    const product = await this.prisma.product.create({
      data: {
        sku: dto.sku,
        name: dto.name,
        description: dto.description,
        price: dto.price,
        currency: dto.currency || 'USD',
        category: dto.category,
        brand: dto.brand,
        imageUrl: dto.imageUrl,
        metadata: dto.metadata || {},
        active: dto.active !== undefined ? dto.active : true,
      },
    });

    logger.info(`Product created: ${product.id} (${product.sku})`);

    // Invalidate product list cache
    await this.redis.delPattern('products:list:*');

    return this.enrichWithStock(product);
  }

  /**
   * Get product by ID
   */
  async getProduct(id: string): Promise<ProductWithStock> {
    // Try cache first
    const cacheKey = `product:${id}`;
    const cached = await this.redis.get<ProductWithStock>(cacheKey);
    if (cached) {
      logger.debug(`Cache hit for product ${id}`);
      return cached;
    }

    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    const enriched = await this.enrichWithStock(product);

    // Cache for 1 hour
    await this.redis.set(cacheKey, enriched, this.redis.getProductTTL());

    return enriched;
  }

  /**
   * Get product by SKU
   */
  async getProductBySku(sku: string): Promise<ProductWithStock> {
    const cacheKey = `product:sku:${sku}`;
    const cached = await this.redis.get<ProductWithStock>(cacheKey);
    if (cached) {
      return cached;
    }

    const product = await this.prisma.product.findUnique({
      where: { sku },
    });

    if (!product) {
      throw new NotFoundException(`Product with SKU ${sku} not found`);
    }

    const enriched = await this.enrichWithStock(product);
    await this.redis.set(cacheKey, enriched, this.redis.getProductTTL());

    return enriched;
  }

  /**
   * List products with filtering and pagination
   */
  async listProducts(query: ProductQueryDto): Promise<{
    products: ProductWithStock[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    // Build cache key
    const cacheKey = `products:list:${JSON.stringify(query)}`;
    const cached = await this.redis.get<any>(cacheKey);
    if (cached) {
      logger.debug('Cache hit for product list');
      return cached;
    }

    // Build where clause
    const where: any = {};
    if (query.category) {
      where.category = query.category;
    }
    if (query.brand) {
      where.brand = query.brand;
    }
    if (query.active !== undefined) {
      where.active = query.active;
    } else {
      where.active = true; // Default to active products only
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    // Enrich with stock information
    const enrichedProducts = await Promise.all(
      products.map((p) => this.enrichWithStock(p))
    );

    const result = {
      products: enrichedProducts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };

    // Cache for 5 minutes
    await this.redis.set(cacheKey, result, this.redis.getDefaultTTL());

    return result;
  }

  /**
   * Update product
   */
  async updateProduct(id: string, dto: UpdateProductDto): Promise<ProductWithStock> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        version: { increment: 1 },
      },
    });

    logger.info(`Product updated: ${product.id} (${product.sku})`);

    // Invalidate caches
    await this.redis.del(`product:${id}`);
    await this.redis.del(`product:sku:${product.sku}`);
    await this.redis.delPattern('products:list:*');

    return this.enrichWithStock(product);
  }

  /**
   * Delete product (soft delete by setting active=false)
   */
  async deleteProduct(id: string): Promise<void> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    await this.prisma.product.update({
      where: { id },
      data: { active: false },
    });

    logger.info(`Product soft deleted: ${id}`);

    // Invalidate caches
    await this.redis.del(`product:${id}`);
    await this.redis.del(`product:sku:${existing.sku}`);
    await this.redis.delPattern('products:list:*');
  }

  /**
   * Enrich product with stock information from inventory service
   */
  private async enrichWithStock(product: any): Promise<ProductWithStock> {
    const stockLevel = await this.inventoryClient.getStockLevel(product.id);

    return {
      ...product,
      price: product.price.toString(),
      stock: stockLevel
        ? {
            availableQuantity: stockLevel.availableQuantity,
            inStock: stockLevel.availableQuantity > 0,
          }
        : undefined,
    };
  }

  /**
   * Get product categories
   */
  async getCategories(): Promise<string[]> {
    const cacheKey = 'categories:list';
    const cached = await this.redis.get<string[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const products = await this.prisma.product.findMany({
      where: { active: true },
      select: { category: true },
      distinct: ['category'],
    });

    const categories = products.map((p) => p.category);
    await this.redis.set(cacheKey, categories, this.redis.getDefaultTTL());

    return categories;
  }

  /**
   * Get product brands
   */
  async getBrands(): Promise<string[]> {
    const cacheKey = 'brands:list';
    const cached = await this.redis.get<string[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const products = await this.prisma.product.findMany({
      where: { active: true, brand: { not: null } },
      select: { brand: true },
      distinct: ['brand'],
    });

    const brands = products.map((p) => p.brand).filter((b): b is string => b !== null);
    await this.redis.set(cacheKey, brands, this.redis.getDefaultTTL());

    return brands;
  }
}
