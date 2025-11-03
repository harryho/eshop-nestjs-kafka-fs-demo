import { v4 as uuidv4 } from 'uuid';

export interface OrderData {
  customerId: string;
  customerEmail: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    price: number;
  }>;
  totals: {
    subtotal: number;
    tax: number;
    shipping: number;
    grandTotal: number;
  };
}

export interface ProductData {
  id: string;
  sku: string;
  name: string;
  warehouseId: string;
  quantity: number;
}

export class TestDataFactory {
  static createOrder(overrides?: Partial<OrderData>): OrderData {
    const items = overrides?.items || [
      {
        productId: 'prod-001',
        productName: 'Test Product 1',
        quantity: 2,
        price: 50.0,
      },
      {
        productId: 'prod-002',
        productName: 'Test Product 2',
        quantity: 1,
        price: 30.0,
      },
    ];

    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
    const tax = subtotal * 0.1;
    const shipping = 10.0;
    const grandTotal = subtotal + tax + shipping;

    return {
      customerId: overrides?.customerId || `customer-${uuidv4()}`,
      customerEmail: overrides?.customerEmail || `test-${uuidv4()}@example.com`,
      items,
      totals: overrides?.totals || {
        subtotal,
        tax,
        shipping,
        grandTotal,
      },
    };
  }

  static createProduct(overrides?: Partial<ProductData>): ProductData {
    return {
      id: overrides?.id || `prod-${uuidv4()}`,
      sku: overrides?.sku || `SKU-${uuidv4().substring(0, 8).toUpperCase()}`,
      name: overrides?.name || `Test Product ${Math.random().toString(36).substring(7)}`,
      warehouseId: overrides?.warehouseId || 'wh_MEL',
      quantity: overrides?.quantity !== undefined ? overrides.quantity : 100,
    };
  }

  static createOrderWithProducts(productCount: number = 2): {
    order: OrderData;
    products: ProductData[];
  } {
    const products: ProductData[] = [];
    const items = [];

    for (let i = 0; i < productCount; i++) {
      const product = this.createProduct({
        id: `prod-test-${i + 1}`,
        name: `Test Product ${i + 1}`,
      });
      products.push(product);

      items.push({
        productId: product.id,
        productName: product.name,
        quantity: Math.floor(Math.random() * 5) + 1,
        price: Math.floor(Math.random() * 100) + 10,
      });
    }

    const order = this.createOrder({ items });
    return { order, products };
  }
}
