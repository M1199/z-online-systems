export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  province: string;
  product: string;
  price: number;
  status: OrderStatus;
  date: string;
  rawDate?: string;
  email?: string;
  marketingSegment?: string;
  customerSource?: string;
  shipping_cost?: number;
  subtotal?: number;
  total_price?: number;
  quantity?: number;
  order_items_json?: any;
  order_summary?: string;
  stock_deducted?: boolean;
  product_id?: string;
}

export interface NotificationItem {
  id: string;
  textAr: string;
  textEn: string;
  timeAr: string;
  timeEn: string;
  read: boolean;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface DashboardStats {
  totalOrders: { value: number; change: string; trend: 'up' | 'down' };
  pendingOrders: { value: number; change: string; trend: 'neutral' };
  shippedOrders: { value: number; change: string; trend: 'up' };
  completedOrders: { value: number; change: string; trend: 'up' };
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  price: number; // For compatibility / retail price fallback
  wholesalePrice: number; // السعر جملة
  retailPrice: number; // السعر قطاعي
  stock: number;
  minStock: number;
  categoryAr: string;
  categoryEn: string;
  image?: string;
  sizes?: string; // Optional comma-separated sizes
  colors?: string; // Optional comma-separated colors
  weight?: string; // Optional weight (e.g. 1 kg)
}
