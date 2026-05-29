export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  customerName: string;
  phone: string;
  province: string;
  product: string;
  price: number;
  status: OrderStatus;
  date: string;
  email?: string;
  marketingSegment?: string;
  customerSource?: string;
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
