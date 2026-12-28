export type CategorySlug =
  | 'phones'
  | 'laptops'
  | 'accessories'
  | 'power'
  | 'audio'
  | 'wearables';

export type ProductCondition = 'brand_new' | 'uk_used';

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: CategorySlug;
  categoryLabel: string;
  condition: ProductCondition;
  conditionLabel: string;
  price: number;
  compareAtPrice: number | null;
  hasMultipleVariants: boolean;
  image: string;
  imageLarge: string;
  inStock: boolean;
  stock: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  sourceUrl: string;
  shortDescription: string;
  deleted?: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  title: string;
  price: number;
  compareAtPrice: number | null;
  availability: string;
}

export interface ProductDetails {
  slug: string;
  description: string;
  images: string[];
  variants: ProductVariant[];
  specs: { label: string; value: string }[];
  sourceUrl: string;
}

export interface CartItem {
  key: string; // slug::variantId
  productId: string;
  slug: string;
  name: string;
  brand: string;
  category: CategorySlug;
  condition: ProductCondition;
  image: string;
  variantId?: string;
  variantTitle?: string;
  sku?: string;
  unitPrice: number;
  quantity: number;
}

export interface StoreSettings {
  businessName: string;
  tagline: string;
  phoneDisplay: string;
  whatsappNumber: string;
  email: string;
  address: string;
  mapsUrl: string;
  hours: string;
  promoBannerText: string;
  heroTitle: string;
  heroSubtitle: string;
  updatedAt?: string;
}

export interface ShippingZone {
  id: string;
  label: string;
  eta: string;
  fee: number;
}

export type PaymentMethod = 'paystack' | 'bank_transfer' | 'credpal' | 'pay_small_small' | 'pay_on_pickup';
export type PaymentStatus = 'pending' | 'awaiting_verification' | 'paid' | 'failed' | 'refunded';
export type FulfillmentStatus = 'placed' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryMethod: 'delivery' | 'pickup';
  deliveryAddress?: string;
  deliveryZone?: string;
  itemsCount: number;
  items: {
    productId: string;
    name: string;
    variantTitle?: string;
    image: string;
    unitPrice: number;
    quantity: number;
  }[];
  subtotal: number;
  discountCode?: string;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paymentReceiptUrl?: string;
  paymentReceiptName?: string;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  notes?: string;
  createdAt: any;
  updatedAt: any;
}

export type InstallmentFrequency = 'daily' | 'weekly' | 'monthly';
export type InstallmentStatus =
  | 'pending_review'
  | 'approved'
  | 'active'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface InstallmentPlanRecord {
  id: string;
  planNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  employmentOrBusiness?: string;
  productId: string;
  productName: string;
  productImage?: string;
  variantTitle?: string;
  productPrice: number;
  depositPercent: number;
  depositAmount: number;
  financedPrincipal: number;
  feeRate: number;
  feeAmount: number;
  totalRepayment: number;
  frequency: InstallmentFrequency;
  installmentCount: number;
  installmentAmount: number;
  amountPaid: number;
  outstandingBalance: number;
  nextDueDate?: string;
  status: InstallmentStatus;
  adminNote?: string;
  termsAccepted: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface InstallmentPaymentRow {
  id: string;
  planId: string;
  userId: string;
  installmentNumber: number;
  label: string;
  dueDate: string;
  amount: number;
  status: 'upcoming' | 'due' | 'paid' | 'overdue';
  reference?: string;
  paidAt?: string;
  createdAt: any;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  userId: string;
  orderId?: string;
  planId?: string;
  provider: 'paystack' | 'credpal';
  purpose: 'full_order' | 'installment_deposit' | 'installment_repayment';
  amount: number;
  currency: 'NGN';
  status: 'initialized' | 'pending_config' | 'verified' | 'failed' | 'abandoned';
  channel?: string;
  createdAt: any;
  updatedAt: any;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  role: 'customer';
  createdAt: any;
  updatedAt: any;
}

export interface DiscountCodeRecord {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  description?: string;
  updatedAt?: any;
}

export interface SupportMessageRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt: any;
}

export interface PaymentGatewayConfig {
  paystackConfigured: boolean;
  paystackPublicKey: string | null;
  credpalConfigured: boolean;
  credpalMerchantId: string | null;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'shop'; category?: string; brand?: string; condition?: string; search?: string; maxPrice?: number; minPrice?: number; sort?: string }
  | { view: 'product'; slug: string }
  | { view: 'installments'; productSlug?: string }
  | { view: 'checkout' }
  | { view: 'account'; tab?: 'orders' | 'installments' | 'profile' }
  | { view: 'admin'; tab?: 'overview' | 'products' | 'orders' | 'installments' | 'transactions' | 'customers' | 'messages' | 'settings' }
  | { view: 'support' }
  | { view: 'swap' };
