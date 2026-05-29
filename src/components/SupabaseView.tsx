import React, { useState, useEffect, useRef, FormEvent } from 'react';
import { 
  Database, 
  Zap, 
  RefreshCw, 
  Search, 
  Trash2, 
  TrendingUp, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ShoppingCart, 
  DollarSign, 
  PlusCircle, 
  Layers,
  Sparkles,
  ArrowUpDown,
  Flame,
  Globe,
  Wifi,
  WifiOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../supabaseClient';
import { Order, OrderStatus } from '../types';

interface SupabaseViewProps {
  language: 'ar' | 'en';
  playNotificationChime: () => void;
  onImportToSystem: (order: Order) => void;
  onOrdersChange?: (orders: Order[]) => void;
}

export default function SupabaseView({ 
  language, 
  playNotificationChime, 
  onImportToSystem,
  onOrdersChange
}: SupabaseViewProps) {
  // Data State
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  
  // Simulation / Add Form state
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    product: 'iPhone 16 Pro',
    price: '3500',
    province: 'القاهرة',
    status: 'new' as OrderStatus,
    marketingSegment: 'New',
    customerSource: 'WhatsApp'
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'date' | 'price' | 'customerName'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const ordersRef = useRef<Order[]>([]);
  ordersRef.current = orders;

  const isRTL = language === 'ar';

  // Normalize incoming Supabase columns defensively to fit system types
  const mapSupabaseRow = (row: any): Order => {
    return {
      id: row.id ? String(row.id) : `SB-${Math.floor(Math.random() * 10000)}`,
      customerName: row.customer_name || row.customerName || row.name || 'عميل Supabase',
      phone: row.phone || row.phone_number || 'غير متوفر',
      product: row.product_name || row.product || 'iPhone 16',
      price: Number(row.price) || 0,
      province: row.address || row.province || row.city || 'القاهرة',
      status: (row.status || 'new') as OrderStatus,
      marketingSegment: row.customer_type || row.marketing_segment || row.marketingSegment || 'New',
      customerSource: row.visit_source || row.customer_source || row.customerSource || row.source || 'WhatsApp',
      date: row.created_at || row.created_at === null ? (row.created_at ? new Date(row.created_at).toLocaleString() : new Date().toLocaleString()) : (row.date ? new Date(row.date).toLocaleString() : new Date().toLocaleString())
    };
  };

  // Fetch initial orders
  const fetchSupabaseOrders = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data, error: sbError } = await supabase
        .from('orders')
        .select('*')
        .order('id', { ascending: false });

      if (sbError) throw sbError;

      if (data) {
        const mapped = data.map(mapSupabaseRow);
        setOrders(mapped);
      }
    } catch (err: any) {
      console.error('Supabase fetch error:', err);
      // Fallback helpful tip guide if table is missing or RLS blocking
      setError(
        language === 'ar'
          ? `فشل جلب البيانات: ${err.message || 'تأكد من إنشاء جدول "orders" في لوحة Supabase وتفعيل صلاحيات الوصول.'}`
          : `Failed loading rows: ${err.message || 'Ensure that the "orders" table is created and public in Supabase.'}`
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Setup Event triggers
  useEffect(() => {
    fetchSupabaseOrders();
  }, [language]);

  // Sync Supabase orders change back to parent App.tsx state
  useEffect(() => {
    if (onOrdersChange) {
      onOrdersChange(orders);
    }
  }, [orders, onOrdersChange]);

  const handleSeedDemoData = async () => {
    setIsSeeding(true);
    try {
      const demoOrders = [
        { customer_name: 'أحمد محمود سليمان', phone: '01012345678', product_name: 'iPhone 16 Pro Max', price: 65000, address: 'القاهرة', status: 'new', customer_type: 'VIP', visit_source: 'WhatsApp', created_at: new Date().toISOString() },
        { customer_name: 'سارة عبد الرحمن', phone: '01234455667', product_name: 'iPad Pro M4', price: 42000, address: 'الإسكندرية', status: 'confirmed', customer_type: 'Loyal', visit_source: 'Messenger', created_at: new Date().toISOString() },
        { customer_name: 'محمد علي الشريف', phone: '01198765432', product_name: 'MacBook Air M3', price: 58000, address: 'الجيزة', status: 'shipped', customer_type: 'Wholesaler', visit_source: 'Instagram', created_at: new Date().toISOString() },
        { customer_name: 'أمنية فاروق', phone: '01511223344', product_name: 'Samsung Ultra 24', price: 3500, address: 'القليوبية', status: 'delivered', customer_type: 'Interested', visit_source: 'TikTok', created_at: new Date().toISOString() },
      ];
      
      const { error: seedError } = await supabase
        .from('orders')
        .insert(demoOrders);
        
      if (seedError) throw seedError;
      
      showCustomToast(language === 'ar' ? '✅ تم زرع 4 طلبات تجريبية بنجاح مع التصنيفات التسويقية ومصادر العملاء في Supabase!' : '✅ 4 demo orders inserted with segments and sources!');
      fetchSupabaseOrders();
    } catch (err: any) {
      console.error(err);
      alert(
          language === 'ar' 
            ? `قم بتشغيل كود SQL أولاً لإنشاء الجدول، ثم اضغط زرع البيانات. الخطأ الحالي: ${err.message}`
            : `Run the SQL block first to generate the table, then run Seeding. Error: ${err.message}`
      );
    } finally {
      setIsSeeding(false);
    }
  };

  // Toast builder helper
  const showCustomToast = (msg: string) => {
    const notification = document.createElement('div');
    notification.className = `fixed bottom-6 z-50 p-4 rounded-xl text-white font-bold text-xs bg-indigo-600 shadow-2xl transition duration-300 flex items-center gap-2 ${isRTL ? 'left-6' : 'right-6'}`;
    notification.innerHTML = `<span>${msg}</span>`;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 4000);
  };

  // Handle local simulation insert
  const handleSimulateInsert = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim() || !formData.phone.trim()) return;

    setIsAdding(true);
    try {
      // Build database-compliant payload structures using standard snake_case column names
      const finalPayload = {
        customer_name: formData.customerName,
        phone: formData.phone,
        product_name: formData.product,
        price: Number(formData.price) || 0,
        address: formData.province || 'القاهرة',
        status: formData.status,
        customer_type: formData.marketingSegment,
        visit_source: formData.customerSource,
        created_at: new Date().toISOString()
      };

      const { data, error: insertError } = await supabase
        .from('orders')
        .insert([finalPayload])
        .select();

      if (insertError) throw insertError;

      // Toast feedback
      showCustomToast(
        language === 'ar'
          ? '✅ تم إرسال الطلب، التصنيف، ومصدر العميل بنجاح إلى جدول Supabase!'
          : '✅ Row with segment and source posted successfully into Supabase!'
      );

      fetchSupabaseOrders();

      // Reset Form fields
      setFormData({
        customerName: '',
        phone: '',
        product: 'iPhone 16 Pro',
        price: '3500',
        province: 'القاهرة',
        status: 'new',
        marketingSegment: 'New',
        customerSource: 'WhatsApp'
      });
      setIsAdding(false);
    } catch (err: any) {
      console.error('Insert error:', err);
      alert(
        language === 'ar'
          ? `عذرًا، حدث خطأ أثناء إدخال الصف في Supabase: ${err.message || 'يرجى مراجعة إعدادات الجدول.'}`
          : `Post failed: ${err.message}`
      );
      setIsAdding(false);
    }
  };

  const sqlCode = `-- 1. إنشاء جدول الطلبات في قاعدة بيانات Supabase بناءً على هيكلة الجداول الخاصة بك
CREATE TABLE public.orders (
  id BIGSERIAL PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price NUMERIC NOT NULL DEFAULT 0,
  visit_source TEXT,
  customer_type TEXT,
  payment_method TEXT,
  notes TEXT,
  status TEXT DEFAULT 'new',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. تفعيل صلاحيات الوصول العام RLS لضمان الاتصال وقراءة وتحديث البيانات بنجاح في التطبيق
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read" ON orders FOR SELECT USING (true);
CREATE POLICY "Allow public insert" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update" ON orders FOR UPDATE USING (true);
CREATE POLICY "Allow public delete" ON orders FOR DELETE USING (true);`;

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  // Sorting, query and mapping controls
  const statusLabels: Record<OrderStatus, { ar: string; en: string; color: string; bgColor: string; dot: string }> = {
    new: { ar: 'جديد', en: 'New', color: 'text-blue-500 border-blue-500/20', bgColor: 'bg-blue-500/10', dot: 'bg-blue-500' },
    confirmed: { ar: 'مؤكد', en: 'Confirmed', color: 'text-amber-500 border-amber-500/20', bgColor: 'bg-amber-500/10', dot: 'bg-amber-500' },
    shipped: { ar: 'جاري الشحن', en: 'Shipped', color: 'text-indigo-500 border-indigo-500/20', bgColor: 'bg-indigo-500/10', dot: 'bg-indigo-500' },
    delivered: { ar: 'تم التسليم', en: 'Delivered', color: 'text-emerald-500 border-emerald-500/20', bgColor: 'bg-emerald-500/10', dot: 'bg-emerald-500' },
    cancelled: { ar: 'ملغي', en: 'Cancelled', color: 'text-rose-500 border-rose-500/20', bgColor: 'bg-rose-500/10', dot: 'bg-rose-500' },
  };

  const filteredOrders = orders.filter(order => {
    const rawQuery = searchQuery.trim().toLowerCase();
    const matchesSearch = 
      order.id.toLowerCase().includes(rawQuery) ||
      order.customerName.toLowerCase().includes(rawQuery) ||
      order.phone.includes(rawQuery) ||
      order.product.toLowerCase().includes(rawQuery) ||
      order.province.toLowerCase().includes(rawQuery);
    
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const sortedOrders = [...filteredOrders].sort((a, b) => {
    let compA: any = a[sortField];
    let compB: any = b[sortField];
    
    if (sortField === 'price') {
      return sortOrder === 'asc' ? compA - compB : compB - compA;
    }
    
    compA = String(compA).toLowerCase();
    compB = String(compB).toLowerCase();
    
    if (compA < compB) return sortOrder === 'asc' ? -1 : 1;
    if (compA > compB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (field: 'date' | 'price' | 'customerName') => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Delete directly from Supabase
  const handleDeleteSupabaseRow = async (id: string) => {
    try {
      const { error: delError } = await supabase
        .from('orders')
        .delete()
        .eq('id', id);

      if (delError) throw delError;

      setOrders(prev => prev.filter(o => o.id !== id));
      showCustomToast(
        language === 'ar'
          ? `🗑️ تم مسح السجل المالي ${id} من Supabase`
          : `🗑️ Deleted record ${id} out of Supabase`
      );
      fetchSupabaseOrders();
    } catch (err: any) {
      console.error(err);
      alert(language === 'ar' ? 'حدث خطأ أثناء محاولة حذف السجل ومزامنة التغييرات' : 'System error during record removal');
    }
  };

  // Update status directly in Supabase
  const handleUpdateSupabaseStatus = async (id: string, nextStatus: OrderStatus) => {
    try {
      const { error: updError } = await supabase
        .from('orders')
        .update({ status: nextStatus })
        .eq('id', id);

      if (updError) throw updError;
      
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status: nextStatus } : o));
      showCustomToast(
        language === 'ar'
          ? `✓ تم تحديث حالة الطلب إلى "${statusLabels[nextStatus]?.ar || nextStatus}" بنجاح!`
          : `✓ Order status updated to "${nextStatus}" successfully!`
      );
      fetchSupabaseOrders();
    } catch (err: any) {
      console.error('Status edit error:', err);
    }
  };

  // Update marketing classification directly in Supabase
  const handleUpdateSupabaseMarketingSegment = async (id: string, nextSegment: string) => {
    try {
      const { error: updError } = await supabase
        .from('orders')
        .update({ customer_type: nextSegment })
        .eq('id', id);

      if (updError) throw updError;

      setOrders(prev => prev.map(o => o.id === id ? { ...o, marketingSegment: nextSegment } : o));
      showCustomToast(
        language === 'ar'
          ? `✓ تم تحديث تصنيف العميل التسويقي إلى "${marketingSegmentLabels[nextSegment]?.ar || nextSegment}" بنجاح!`
          : `✓ Marketing classification updated to "${nextSegment}" successfully!`
      );
      fetchSupabaseOrders();
    } catch (err: any) {
      console.error('Marketing segment edit error:', err);
    }
  };

  // Update customer source directly in Supabase
  const handleUpdateSupabaseCustomerSource = async (id: string, nextSource: string) => {
    try {
      const { error: updError } = await supabase
        .from('orders')
        .update({ visit_source: nextSource })
        .eq('id', id);

      if (updError) throw updError;

      setOrders(prev => prev.map(o => o.id === id ? { ...o, customerSource: nextSource } : o));
      showCustomToast(
        language === 'ar'
          ? `✓ تم تحديث مصدر العميل إلى "${customerSourceLabels[nextSource]?.ar || nextSource}" بنجاح!`
          : `✓ Customer source updated to "${nextSource}" successfully!`
      );
      fetchSupabaseOrders();
    } catch (err: any) {
      console.error('Customer source edit error:', err);
    }
  };

  // Marketing segment configuration
  const marketingSegmentLabels: Record<string, { ar: string; en: string; color: string; bgColor: string; dot: string }> = {
    VIP: { ar: 'عميل مميز (VIP)', en: 'VIP Client', color: 'text-rose-500 border-rose-500/20', bgColor: 'bg-rose-500/10', dot: 'bg-rose-500' },
    Loyal: { ar: 'عميل دائم', en: 'Loyal Customer', color: 'text-amber-500 border-amber-500/20', bgColor: 'bg-amber-500/10', dot: 'bg-amber-500' },
    New: { ar: 'عميل جديد', en: 'New Customer', color: 'text-blue-500 border-blue-500/20', bgColor: 'bg-blue-500/10', dot: 'bg-blue-500' },
    Interested: { ar: 'عميل مهتم', en: 'Interested Lead', color: 'text-indigo-500 border-indigo-500/20', bgColor: 'bg-indigo-500/10', dot: 'bg-indigo-500' },
    Wholesaler: { ar: 'تاجر جملة', en: 'Wholesaler', color: 'text-purple-500 border-purple-500/20', bgColor: 'bg-purple-500/10', dot: 'bg-purple-500' },
  };

  // Customer source configuration
  const customerSourceLabels: Record<string, { ar: string; en: string; color: string; bgColor: string; icon: string }> = {
    WhatsApp: { ar: 'واتساب', en: 'WhatsApp', color: 'text-emerald-500 border-emerald-500/20 font-black', bgColor: 'bg-emerald-500/10', icon: '💬' },
    Messenger: { ar: 'ماسينجر', en: 'Messenger', color: 'text-blue-500 border-blue-500/20 font-black', bgColor: 'bg-blue-500/10', icon: '✉️' },
    Instagram: { ar: 'انستقرام', en: 'Instagram', color: 'text-pink-500 border-pink-500/20 font-black', bgColor: 'bg-pink-500/10', icon: '📸' },
    TikTok: { ar: 'تيك توك', en: 'TikTok', color: 'text-gray-900 dark:text-gray-100 border-gray-400/20 font-black', bgColor: 'bg-gray-500/5', icon: '🎵' },
    Google: { ar: 'جوجل', en: 'Google Search', color: 'text-indigo-500 border-indigo-500/20 font-black', bgColor: 'bg-indigo-500/10', icon: '🔍' },
    Other: { ar: 'آخر', en: 'Other', color: 'text-gray-500 border-gray-500/20 font-black', bgColor: 'bg-gray-500/10', icon: '🌐' }
  };

  // Stats Counters
  const totalCount = orders.length;
  const totalPrice = orders.reduce((sum, o) => sum + (o.price || 0), 0);
  const completedCount = orders.filter(o => o.status === 'delivered').length;
  const pendingCount = orders.filter(o => ['new', 'confirmed'].includes(o.status)).length;
  const avgPrice = totalCount > 0 ? Math.round(totalPrice / totalCount) : 0;

  return (
    <div className="space-y-6 text-start">
      
      {/* 1. Database Status Banner */}
      <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/50 md:flex-row md:items-center md:justify-between">
        
        {/* Title and Active indicator signal */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500">
            <Database className="h-6 w-6 text-indigo-500" />
          </div>
          <div className="text-start">
            <div className="flex items-center gap-2">
              <h2 className="font-sans text-lg font-bold text-gray-900 dark:text-white">
                {language === 'ar' ? 'منظومة إدارة طلبات Supabase' : 'Supabase Database Manager'}
              </h2>
            </div>
            <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500">
              {language === 'ar' 
                ? 'عرض وإدارة الطلبات والعملاء وتصنيفاتها التسويقية المسجلة على سيرفر Supabase مباشرة.' 
                : 'View and synchronize orders, customer acquisition channels, and marketing segments registered directly on Supabase.'}
            </p>
          </div>
        </div>

        {/* Top Control Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          
          <button
            onClick={() => handleSeedDemoData()}
            disabled={isSeeding}
            className="rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 border border-indigo-500/20 px-4 py-2 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className={`h-3.5 w-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
            <span>{language === 'ar' ? 'زرع بيانات تجريبية' : 'Seed Data'}</span>
          </button>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer border whitespace-nowrap
              ${isAdding 
                ? 'bg-emerald-600 border-transparent text-white shadow-md font-black' 
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border-emerald-500/20'}`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'حقن طلب جديد' : 'Inject Order'}</span>
          </button>

          <button
            onClick={() => fetchSupabaseOrders()}
            disabled={isLoading}
            className="rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800 border border-gray-200/10 text-gray-700 dark:text-gray-300 px-4 py-2 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{language === 'ar' ? 'تحديث يدوي' : 'Manual Pull'}</span>
          </button>
        </div>
      </div>

      {/* Simulation / Add Form state block */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={handleSimulateInsert} className="rounded-3xl bg-white p-6 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/50 space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800/40 pb-3">
                <PlusCircle className="h-5 w-5 text-emerald-500" />
                <h3 className="font-sans text-sm font-black text-gray-900 dark:text-white">
                  {language === 'ar' ? 'حقن طلب وتصنيف عميل جديد في Supabase' : 'Inject New Order into Live Supabase Database'}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Customer name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'اسم العميل' : 'Customer Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder={language === 'ar' ? 'البراء بن عبد الله' : 'e.g. Abdullah bin Fahd'}
                  />
                </div>

                {/* Telephone */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="+966555123456"
                  />
                </div>

                {/* Product key */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'اسم المنتج أو العرض' : 'Product / Target Offer'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.product}
                    onChange={(e) => setFormData({ ...formData, product: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="iPhone 16 Pro"
                  />
                </div>

                {/* Value / price */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'قيمة الطلب مبيعات' : 'Order Sales Value'}
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="3500"
                  />
                </div>

                {/* Province destination */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'المحافظة / المدينة' : 'Province / Area'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.province}
                    onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder={language === 'ar' ? 'الرياض' : 'e.g. Riyadh'}
                  />
                </div>

                {/* Order Status selector */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'حالة الطلب الأولى' : 'Initial Order Status'}
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as OrderStatus })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(statusLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {language === 'ar' ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Marketing Segment classification */}
                <div className="space-y-1 md:col-span-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'تصنيف العميل التسويقي' : 'Customer Marketing Classification'}
                  </label>
                  <select
                    value={formData.marketingSegment}
                    onChange={(e) => setFormData({ ...formData, marketingSegment: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(marketingSegmentLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {language === 'ar' ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Customer Source classification */}
                <div className="space-y-1 md:col-span-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {language === 'ar' ? 'مصدر العميل' : 'Customer Acquisition Source'}
                  </label>
                  <select
                    value={formData.customerSource}
                    onChange={(e) => setFormData({ ...formData, customerSource: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(customerSourceLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {value.icon} {language === 'ar' ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800/40">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 dark:bg-gray-900 dark:hover:bg-gray-800 dark:text-gray-400 px-4 py-2.5 text-xs font-bold transition duration-200 cursor-pointer"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-xs font-bold transition duration-200 shadow-lg shadow-indigo-500/10 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{language === 'ar' ? 'موافق وحقن الطلب ⚡' : 'Confirm & Inject ⚡'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Live Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Price */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs md:text-sm font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'إجمالي قيمة طلبات الربط اللحظي' : 'Direct Live Volume'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3ecf8e]/10 text-[#3ecf8e] shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-3xl md:text-4xl font-black text-gray-900 dark:text-white leading-none">
              {totalPrice.toLocaleString()} <span className="text-xs text-emerald-500 font-bold">{language === 'ar' ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              <span>{language === 'ar' ? 'مسترجع تلقائياً من السيرفر' : 'Total pricing mapped dynamically'}</span>
            </div>
          </div>
        </div>

        {/* Total Orders counter */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs md:text-sm font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'الطلبات المباشرة اللحظية' : 'Direct Live Requests'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500 shrink-0">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-3xl md:text-4xl font-black text-gray-900 dark:text-white leading-none">
              {totalCount} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'سجل' : 'rows'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Wifi className="h-3.5 w-3.5 text-indigo-400" />
              <span>{language === 'ar' ? 'تحديث لحظي نشط' : 'Real-time sync streaming active'}</span>
            </div>
          </div>
        </div>

        {/* Delivered order rows */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs md:text-sm font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'المكتملة والمسلّمة' : 'Completed (Delivered)'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3ecf8e]/10 text-[#3ecf8e] shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-3xl md:text-4xl font-black text-gray-900 dark:text-white leading-none">
              {completedCount} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'طلب' : 'Items'}</span>
            </div>
            <div className="mt-2 text-[10px] text-[#3ecf8e] flex items-center gap-1 font-sans font-bold">
              <span>{totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0}%</span>
              <span className="text-gray-400 font-normal">{language === 'ar' ? 'معدل التوصيل الكلي' : 'Total success delivery'}</span>
            </div>
          </div>
        </div>

        {/* Average transaction pricing basket */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs md:text-sm font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'متوسط السلة الشرائية' : 'Average Basket Value'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 shrink-0">
               <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-3xl md:text-4xl font-black text-gray-900 dark:text-white leading-none">
              {avgPrice.toLocaleString()} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              <span>{language === 'ar' ? 'مستوى تسعير متوازن' : 'Reflects live postgres rows'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Main Filter table grid */}
      <div className="rounded-3xl bg-white p-6 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 space-y-5 text-start">
        
        {/* Search controls */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          
          <div className="relative flex-1 max-w-sm">
            <span className="absolute inset-y-0 right-3.5 flex items-center pr-1.5 text-gray-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 pl-4 pr-11 text-xs text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
              placeholder={language === 'ar' ? 'ابحث بالاسم، الهاتف، العنوان...' : 'Search direct live requests by keywords...'}
            />
          </div>

          {/* Quick filter checkboxes / badge tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'new', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((status) => {
              const active = statusFilter === status;
              let label = language === 'ar' ? 'الكل' : 'All';
              if (status !== 'all') {
                label = language === 'ar' ? statusLabels[status as OrderStatus].ar : statusLabels[status as OrderStatus].en;
              }
              
              return (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition duration-200 cursor-pointer
                    ${active 
                      ? 'bg-indigo-600 text-white' 
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 border border-gray-200/5'}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Display areas with different states */}
        {isLoading && orders.length === 0 ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex animate-pulse items-center gap-4 rounded-2xl bg-gray-50 p-4 dark:bg-gray-950/20">
                <div className="h-6 w-12 bg-gray-200 dark:bg-gray-850 rounded" />
                <div className="h-6 w-40 bg-gray-200 dark:bg-gray-850 rounded" />
                <div className="h-6 w-24 bg-gray-200 dark:bg-gray-850 rounded" />
                <div className="ml-auto h-6 w-16 bg-gray-200 dark:bg-gray-850 rounded" />
              </div>
            ))}
            <p className="text-center font-sans text-xs text-indigo-500 font-bold animate-pulse">
              {language === 'ar' ? '⚡ جاري الاتصال والتحقق من الطلبات المباشرة...' : '⚡ Re-indexing direct live ledger values...'}
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/15 bg-rose-500/5 p-6 text-start space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-rose-500" />
              <h4 className="font-sans text-sm font-bold text-rose-600 dark:text-rose-400">
                {language === 'ar' ? 'منظومة الربط السحابي بحاجة للتهيئة المبدئية والتحقق' : 'Database Setup Configuration Check Necessary'}
              </h4>
            </div>
            
            <p className="font-sans text-xs text-gray-500 leading-relaxed max-w-2xl">
              {language === 'ar'
                ? `سبب الاستثناء الحالي: "${error}". إذا أردت تفعيل هيكلة الجدول وإعدادات الأمان وبث التحديثات من لوحة تحكم SQL في خادمك السحابي، يرجى نسخ وتشغيل المقطع أدناه.`
                : `System error details: "${error}". Please execute the database schema builder SQL script below inside your database editor console to build the respective layout and permissions.`}
            </p>

            {/* SQL Copy Container */}
            <div className="rounded-xl bg-gray-950 p-4 border border-gray-800 text-left font-mono text-[10.5px] text-gray-400 relative overflow-hidden">
              <div className="absolute top-2 right-2 z-10">
                <button
                  onClick={handleCopySql}
                  type="button"
                  className="rounded-lg bg-gray-800 hover:bg-gray-750 px-3 py-1.5 text-[10px] text-white font-bold transition duration-250 cursor-pointer"
                >
                  {copiedSql ? (language === 'ar' ? 'تم النسخ! ✓' : 'Copied! ✓') : (language === 'ar' ? 'نسخ كود SQL' : 'Copy SQL')}
                </button>
              </div>
              <pre className="overflow-x-auto whitespace-pre pr-20">{sqlCode}</pre>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button 
                onClick={() => fetchSupabaseOrders()}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold transition duration-200 cursor-pointer"
              >
                {language === 'ar' ? 'إعادة المحاولة الآن' : 'Retry Connection'}
              </button>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-8 text-start dark:bg-[#0e121e]/45 dark:border-gray-800 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-indigo-500" />
              <h4 className="font-sans text-sm font-bold text-gray-700 dark:text-gray-300">
                {language === 'ar' ? 'قائمة الطلبات المباشرة فارغة حالياً' : 'No Direct Requests Logged Yet'}
              </h4>
            </div>
            
            <p className="font-sans text-xs text-gray-500 leading-relaxed max-w-2xl">
              {language === 'ar'
                ? 'تم الاتصال بقاعدة البيانات المباشرة اللحظية بنجاح ولكنها لا تحتوي على صفوف حالياً، أو أن الجدول فارغ في السيرفر.'
                : 'Connected successfully to the live database, but no direct requests have been registered yet.'}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleCopySql}
                className="rounded-xl bg-gray-200 hover:bg-gray-300 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-white px-4 py-2 text-xs font-bold transition duration-200 cursor-pointer"
              >
                {copiedSql ? (language === 'ar' ? 'تم نسخ SQL! ✓' : 'SQL Copied!') : (language === 'ar' ? 'نسخ كود تهيئة الجدول السحابي' : 'Copy Database configuration SQL')}
              </button>
            </div>
          </div>
        ) : sortedOrders.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-10 text-center dark:bg-[#0e121e]/40 dark:border-gray-800 space-y-3">
            <Database className="mx-auto h-9 w-9 text-gray-300" />
            <h4 className="font-sans text-sm font-bold text-gray-700 dark:text-gray-350">
              {language === 'ar' ? 'لا توجد نتائج متطابقة لفلترك الحالي' : 'No Matching Rows Found'}
            </h4>
            <p className="mx-auto max-w-xs font-sans text-xs text-gray-400">
              {language === 'ar' 
                ? 'لا توجد بيانات مطابقة لمعايير البحث الحالية.' 
                : 'Double check filter keywords or search parameters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-gray-800/30">
            <table className="w-full min-w-[700px] border-collapse text-right select-none">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100/80 text-[11px] font-bold text-gray-400 dark:bg-gray-950/45 dark:border-gray-800/80">
                  <th className="py-3 px-4 text-center w-12">{language === 'ar' ? 'مسح' : 'Delete'}</th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('customerName')}>
                    <div className="flex items-center gap-1">
                      <span>{language === 'ar' ? 'اسم العميل' : 'Customer Name'}</span>
                      <ArrowUpDown className="h-3 w-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-4">{language === 'ar' ? 'رقم الهاتف' : 'Phone'}</th>
                  <th className="py-3 px-4">{language === 'ar' ? 'المنتج' : 'Product'}</th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('price')}>
                    <div className="flex items-center gap-1">
                      <span>{language === 'ar' ? 'السعر' : 'Price'}</span>
                      <ArrowUpDown className="h-3 w-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-4">{language === 'ar' ? 'المحافظة' : 'Province'}</th>
                  <th className="py-3 px-4">{language === 'ar' ? 'تصنيف العميل التسويقي' : 'Marketing Segment'}</th>
                  <th className="py-3 px-4">{language === 'ar' ? 'مصدر العميل' : 'Customer Source'}</th>
                  <th className="py-3 px-4">{language === 'ar' ? 'حالة الطلب' : 'Order Status'}</th>
                  <th className="py-3 px-4 text-center">{language === 'ar' ? 'المصدر' : 'Origin'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/50 dark:divide-gray-800/20 text-xs">
                {sortedOrders.map((order) => {
                  const info = statusLabels[order.status] || statusLabels.new;
                  const segmentInfo = marketingSegmentLabels[order.marketingSegment || 'New'] || marketingSegmentLabels.New;
                  const sourceInfo = customerSourceLabels[order.customerSource || 'WhatsApp'] || customerSourceLabels.WhatsApp;
                  return (
                    <tr 
                      key={order.id} 
                      className="hover:bg-gray-50/65 dark:hover:bg-gray-950/25 transition duration-150"
                    >
                      {/* Delete item directly */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => {
                            if (confirm(language === 'ar' ? 'هل تريد مسح هذا الطلب المباشر نهائياً؟' : 'Are you sure you want to delete this direct request permanently?')) {
                              handleDeleteSupabaseRow(order.id);
                            }
                          }}
                          className="rounded-xl hover:bg-rose-500/10 text-rose-500 p-1.5 transition duration-150 cursor-pointer mx-auto flex items-center justify-center border border-transparent hover:border-rose-500/20"
                          title={language === 'ar' ? 'مسح الطلب المباشر' : 'Delete Direct Request'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                      
                      {/* Client info name */}
                      <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                        {order.customerName}
                      </td>

                      {/* Phone values */}
                      <td className="py-3.5 px-4 font-mono text-gray-500">
                        {order.phone}
                      </td>

                      {/* Item/product key */}
                      <td className="py-3.5 px-4 font-medium text-gray-500 dark:text-gray-400">
                        {order.product}
                      </td>

                      {/* Row pricing mapped value */}
                      <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-400">
                        {order.price.toLocaleString()} {language === 'ar' ? 'ج.م' : 'EGP'}
                      </td>

                      {/* Destination province */}
                      <td className="py-3.5 px-4 font-sans text-gray-400">
                        {order.province}
                      </td>

                      {/* Marketing segment badge dropdown picker */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.marketingSegment || 'New'}
                          onChange={(e) => handleUpdateSupabaseMarketingSegment(order.id, e.target.value)}
                          className={`rounded-xl px-2 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${segmentInfo.color} ${segmentInfo.bgColor}
                          `}
                        >
                          {Object.entries(marketingSegmentLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {language === 'ar' ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Customer source badge dropdown picker */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.customerSource || 'WhatsApp'}
                          onChange={(e) => handleUpdateSupabaseCustomerSource(order.id, e.target.value)}
                          className={`rounded-xl px-2 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${sourceInfo.color} ${sourceInfo.bgColor}
                          `}
                        >
                          {Object.entries(customerSourceLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {val.icon} {language === 'ar' ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Direct status changer dropdown instead of read-only badge */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.status}
                          onChange={(e) => handleUpdateSupabaseStatus(order.id, e.target.value as OrderStatus)}
                          className={`rounded-xl px-2.5 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${info.color} ${info.bgColor}
                          `}
                        >
                          {Object.entries(statusLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {language === 'ar' ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Live direct system tag label */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-black text-indigo-400 border border-indigo-500/20 select-none">
                          <Zap className="h-2.5 w-2.5 fill-current shrink-0" />
                          <span>{language === 'ar' ? 'مباشر' : 'DIRECT'}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Sync telemetry footer */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-gray-100 dark:border-gray-800/40 pt-4 text-[11px] text-gray-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {language === 'ar' ? `المعروض: ${filteredOrders.length} صف من أصل ${totalCount}` : `Displaying ${filteredOrders.length} of ${totalCount} database rows`}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 font-mono">
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {language === 'ar' ? 'قناة الاستقبال مستعدة ومفتوحة' : 'PostgreSQL websocket listening ...'}
            </span>
          </div>
          
          <a
            href="https://supabase.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-gray-500 hover:text-indigo-400 transition"
          >
            <span>{language === 'ar' ? 'الانتقال إلى لوحة التحكم السحابية' : 'Open Cloud Console'}</span>
            <Zap className="h-3 w-3 text-indigo-500" />
          </a>
        </div>
      </div>
      
    </div>
  );
}
