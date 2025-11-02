// Base Event Interface
export interface BaseEvent {
  id: string;
  eventType: string;
  timestamp: string;
  version: string;
  source: string;
  correlationId: string;
  causationId?: string;
  retryContext?: RetryContext;
}

// Retry Context for event handling
export interface RetryContext {
  attemptNumber: number;
  maxAttempts: number;
  firstAttemptTimestamp: string;
  lastAttemptTimestamp: string;
  backoffMultiplier: number;
  nextRetryDelay: number;
  errorHistory: ErrorInfo[];
}

export interface ErrorInfo {
  timestamp: string;
  errorType: string;
  errorMessage: string;
  stackTrace?: string;
  attemptNumber: number;
}

// Domain Events
export interface OrderStatusChangedEvent extends BaseEvent {
  eventType: 'OrderStatusChanged';
  orderId: string;
  status: OrderStatus;
  customerId: string;
  orderDetails?: OrderDetails;
  previousStatus?: OrderStatus;
  reason?: string;
}

export interface PaymentProcessedEvent extends BaseEvent {
  eventType: 'PaymentProcessed';
  orderId: string;
  paymentId: string;
  customerId: string;
  amount: Money;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  pspTransactionId?: string;
  failureReason?: string;
}

export interface NotificationDispatchedEvent extends BaseEvent {
  eventType: 'NotificationDispatched';
  notificationId: string;
  customerId: string;
  channel: NotificationChannel;
  type: NotificationType;
  status: NotificationStatus;
  content: NotificationContent;
  attemptCount: number;
  lastAttemptTimestamp: string;
  failureReason?: string;
}

export interface InventoryAdjustedEvent extends BaseEvent {
  eventType: 'InventoryAdjusted';
  productId: string;
  adjustmentType: InventoryAdjustmentType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  orderId?: string;
  warehouseId?: string;
}

export interface StockLevelChangedEvent extends BaseEvent {
  eventType: 'StockLevelChanged';
  productId: string;
  warehouseId: string;
  previousLevel: number;
  newLevel: number;
  threshold: StockThreshold;
  alertLevel?: AlertLevel;
}

// Domain Value Objects
export interface Money {
  amount: number;
  currency: string;
}

export interface OrderDetails {
  items: OrderItem[];
  totalAmount: Money;
  shippingAddress: Address;
  billingAddress?: Address;
  notes?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: Money;
  totalPrice: Money;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface PaymentMethod {
  type: PaymentMethodType;
  cardLast4?: string;
  cardBrand?: string;
  expiryMonth?: number;
  expiryYear?: number;
}

export interface NotificationContent {
  subject?: string;
  body: string;
  templateId?: string;
  variables?: Record<string, unknown>;
}

export interface StockThreshold {
  low: number;
  critical: number;
  reorderPoint: number;
}

// Enums
export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PAYMENT_PROCESSING = 'PAYMENT_PROCESSING',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAID = 'PAID',
  INVENTORY_RESERVED = 'INVENTORY_RESERVED',
  INVENTORY_UNAVAILABLE = 'INVENTORY_UNAVAILABLE',
  FULFILLMENT_PROCESSING = 'FULFILLMENT_PROCESSING',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

export enum PaymentMethodType {
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  BANK_TRANSFER = 'BANK_TRANSFER',
  DIGITAL_WALLET = 'DIGITAL_WALLET'
}

export enum NotificationChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
  WEBHOOK = 'WEBHOOK'
}

export enum NotificationType {
  ORDER_CONFIRMATION = 'ORDER_CONFIRMATION',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  ORDER_SHIPPED = 'ORDER_SHIPPED',
  ORDER_DELIVERED = 'ORDER_DELIVERED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
  STOCK_ALERT = 'STOCK_ALERT'
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  BOUNCED = 'BOUNCED'
}

export enum InventoryAdjustmentType {
  RESERVATION = 'RESERVATION',
  RELEASE = 'RELEASE',
  SALE = 'SALE',
  RESTOCK = 'RESTOCK',
  ADJUSTMENT = 'ADJUSTMENT',
  DAMAGE = 'DAMAGE',
  LOSS = 'LOSS'
}

export enum AlertLevel {
  LOW = 'LOW',
  CRITICAL = 'CRITICAL',
  OUT_OF_STOCK = 'OUT_OF_STOCK'
}