import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { ShoppingCart, Plus, Trash2, AlertCircle } from 'lucide-react';
import { catalogService } from '../services/catalog.service';
import { orderService, OrderItem } from '../services/order.service';

// Form validation schema
const createOrderSchema = z.object({
  customerId: z.string().min(1, 'Customer ID is required'),
  customerEmail: z.string().email('Invalid email address'),
  items: z.array(z.object({
    productId: z.string(),
    productName: z.string(),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
    unitPrice: z.number().min(0, 'Price must be positive'),
  })).min(1, 'At least one product is required'),
});

type CreateOrderForm = z.infer<typeof createOrderSchema>;

export default function CreateOrderPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<CreateOrderForm>({
    customerId: '',
    customerEmail: '',
    items: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  // Fetch products
  const { data: productsResponse, isLoading: loadingProducts } = useQuery({
    queryKey: ['products'],
    queryFn: () => catalogService.getProducts({ active: true, limit: 100 }),
  });

  const products = productsResponse?.data || [];

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: (data: CreateOrderForm) => orderService.createOrder(data),
    onSuccess: (order) => {
      navigate(`/orders/${order.id}`);
    },
    onError: (error: any) => {
      setErrors({ submit: error.message || 'Failed to create order' });
    },
  });

  const handleAddProduct = () => {
    if (!selectedProduct) {
      setErrors({ ...errors, product: 'Please select a product' });
      return;
    }

    const selectedProd = products.find(p => p.id === selectedProduct);
    if (!selectedProd) return;

    // Check if product already in cart
    const existingIndex = formData.items.findIndex(
      item => item.productId === selectedProduct
    );

    if (existingIndex >= 0) {
      // Update quantity
      const newItems = [...formData.items];
      newItems[existingIndex].quantity += quantity;
      setFormData({ ...formData, items: newItems });
    } else {
      // Add new item
      const newItem: OrderItem = {
        productId: selectedProd.id,
        productName: selectedProd.name,
        quantity,
        unitPrice: selectedProd.price,
      };
      setFormData({
        ...formData,
        items: [...formData.items, newItem],
      });
    }

    // Reset selection
    setSelectedProduct('');
    setQuantity(1);
    const { product, ...restErrors } = errors;
    setErrors(restErrors);
  };

  const handleRemoveProduct = (index: number) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validate form
    const result = createOrderSchema.safeParse(formData);
    if (!result.success) {
      const newErrors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        const path = err.path.join('.');
        newErrors[path] = err.message;
      });
      setErrors(newErrors);
      return;
    }

    createOrderMutation.mutate(formData);
  };

  const totalAmount = formData.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ShoppingCart className="w-6 h-6" />
          Create New Order
        </h1>
        <p className="text-gray-600 mt-1">
          Select products and enter customer information
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Customer Information */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Customer Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer ID
              </label>
              <input
                type="text"
                className={`input ${errors.customerId ? 'border-red-500' : ''}`}
                value={formData.customerId}
                onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                placeholder="cust-123"
              />
              {errors.customerId && (
                <p className="text-sm text-red-600 mt-1">{errors.customerId}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                className={`input ${errors.customerEmail ? 'border-red-500' : ''}`}
                value={formData.customerEmail}
                onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                placeholder="customer@example.com"
              />
              {errors.customerEmail && (
                <p className="text-sm text-red-600 mt-1">{errors.customerEmail}</p>
              )}
            </div>
          </div>
        </div>

        {/* Product Selection */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Add Products
          </h2>
          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Product
              </label>
              <select
                className={`input ${errors.product ? 'border-red-500' : ''}`}
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                disabled={loadingProducts}
              >
                <option value="">-- Select a product --</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} - ${product.price.toFixed(2)}
                    {product.stock && ` (${product.stock.available} available)`}
                  </option>
                ))}
              </select>
              {errors.product && (
                <p className="text-sm text-red-600 mt-1">{errors.product}</p>
              )}
            </div>
            <div className="w-32">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quantity
              </label>
              <input
                type="number"
                className="input"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                className="btn btn-secondary flex items-center gap-2"
                onClick={handleAddProduct}
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </div>

          {/* Cart Items */}
          {formData.items.length > 0 ? (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                      Product
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">
                      Price
                    </th>
                    <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">
                      Quantity
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-700">
                      Subtotal
                    </th>
                    <th className="px-4 py-3 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {formData.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {item.productName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">
                        ${item.unitPrice.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-center">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">
                        ${(item.quantity * item.unitPrice).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                      Total:
                    </td>
                    <td className="px-4 py-3 text-right text-lg font-bold text-gray-900">
                      ${totalAmount.toFixed(2)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No products added. Select a product above to get started.
            </div>
          )}
          {errors.items && (
            <p className="text-sm text-red-600 mt-2">{errors.items}</p>
          )}
        </div>

        {/* Submit */}
        {errors.submit && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-800">Error creating order</p>
              <p className="text-sm text-red-700 mt-1">{errors.submit}</p>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            className="btn btn-primary flex-1"
            disabled={createOrderMutation.isPending || formData.items.length === 0}
          >
            {createOrderMutation.isPending ? 'Creating Order...' : 'Create Order'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/')}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
