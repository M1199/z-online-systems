import { useState, useEffect, useRef } from 'react';
import { 
  Database, 
  RefreshCw, 
  Search, 
  ExternalLink, 
  TrendingUp, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ShoppingCart, 
  DollarSign, 
  Settings, 
  FileSpreadsheet, 
  ArrowUpDown, 
  Bell, 
  DownloadCloud,
  Layers,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order, OrderStatus } from '../types';

interface GoogleSheetsViewProps {
  language: 'ar' | 'en';
  playNotificationChime: () => void;
  onImportToSystem: (order: Order) => void;
}

export default function GoogleSheetsView({ 
  language, 
  playNotificationChime, 
  onImportToSystem 
}: GoogleSheetsViewProps) {
  // Config state
  const [sheetId, setSheetId] = useState(() => {
    return localStorage.getItem('gs_sheet_id') || '1N1xITwwgZpyIwoiUCn5iVquzUu884bSZj9mP59uKRSM';
  });
  const [sheetName, setSheetName] = useState(() => {
    return localStorage.getItem('gs_sheet_name') || 'orders';
  });
  const [showConfig, setShowConfig] = useState(false);
  
  // Data State
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(new Date());
  
  // UI Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'date' | 'price' | 'customerName'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  
  // Reset page to 1 on filter/search parameters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);
  
  // Auto-Refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(5);
  
  // Ref to compare sheets and notify on new rows
  const prevOrdersLengthRef = useRef<number | null>(null);
  const prevOrdersHashRef = useRef<string>('');

  const isRTL = language === 'ar';

  // Save config changes
  const handleSaveConfig = () => {
    localStorage.setItem('gs_sheet_id', sheetId);
    localStorage.setItem('gs_sheet_name', sheetName);
    setShowConfig(false);
    fetchData(true);
  };

  // Fetch from our newly created REST Proxy
  const fetchData = async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/sheets-sync?sheetId=${encodeURIComponent(sheetId)}&sheetName=${encodeURIComponent(sheetName)}`);
      if (!response.ok) {
        throw new Error(
          language === 'ar' 
            ? 'فشل الاتصال بالشيت. يرجى التحقق من صلاحيات المشاركة (أي شخص لديه الرابط يمكنه العرض)' 
            : 'Connection failure. Please check the sheet settings to ensure it is shared publicly (Anyone with the link can view).'
        );
      }
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Unknown server synchronization failure');
      }

      const receivedOrders: Order[] = result.orders || [];
      
      // Calculate order comparison to trigger sound and toast alerts
      if (prevOrdersLengthRef.current !== null && receivedOrders.length > prevOrdersLengthRef.current) {
        const addedCount = receivedOrders.length - prevOrdersLengthRef.current;
        playNotificationChime();
        
        // Show audio-visual toast feedback for n8n/Google Sheets drops
        const alertMsg = language === 'ar' 
          ? `🔔 تم رصد ${addedCount} صف جديد مضاف في Google Sheets!` 
          : `🔔 Captured ${addedCount} new spreadsheet rows successfully!`;
        
        // Custom temporary toast block
        const notification = document.createElement('div');
        notification.className = `fixed bottom-6 z-50 p-4 rounded-xl text-white font-bold text-xs bg-indigo-600 shadow-2xl transition duration-300 flex items-center gap-2 ${isRTL ? 'left-6 animate-bounce' : 'right-6 animate-bounce'}`;
        notification.innerHTML = `<span>${alertMsg}</span>`;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 4000);
      }

      // Update refs
      prevOrdersLengthRef.current = receivedOrders.length;
      setOrders(receivedOrders);
      setLastSyncedAt(new Date());
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'API connection timeout during background polling cycles.');
    } finally {
      setIsLoading(false);
    }
  };

  // Run initial fetch
  useEffect(() => {
    fetchData(true);
  }, [sheetId, sheetName]);

  // Handle active countdown and loops
  useEffect(() => {
    if (!autoRefresh) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchData(false);
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoRefresh, sheetId, sheetName]);

  // Status mapping
  const statusLabels: Record<OrderStatus, { ar: string; en: string; color: string; bgColor: string; dot: string }> = {
    new: { ar: 'جديد', en: 'New', color: 'text-blue-500 border-blue-500/20', bgColor: 'bg-blue-500/10', dot: 'bg-blue-500' },
    confirmed: { ar: 'مؤكد', en: 'Confirmed', color: 'text-amber-500 border-amber-500/20', bgColor: 'bg-amber-500/10', dot: 'bg-amber-500' },
    shipped: { ar: 'جاري الشحن', en: 'Shipped', color: 'text-indigo-500 border-indigo-500/20', bgColor: 'bg-indigo-500/10', dot: 'bg-indigo-500' },
    delivered: { ar: 'تم التسليم', en: 'Delivered', color: 'text-emerald-500 border-emerald-500/20', bgColor: 'bg-emerald-500/10', dot: 'bg-emerald-500' },
    cancelled: { ar: 'ملغي', en: 'Cancelled', color: 'text-rose-500 border-rose-500/20', bgColor: 'bg-rose-500/10', dot: 'bg-rose-500' },
    returned: { ar: 'مرتجع', en: 'Returned', color: 'text-violet-500 border-violet-500/20', bgColor: 'bg-violet-500/10', dot: 'bg-violet-500' },
  };

  // Search, Status, and Sort evaluation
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

  // Paginated calculations
  const itemsPerPage = 10;
  const totalPages = Math.ceil(sortedOrders.length / itemsPerPage);
  const safeCurrentPage = Math.max(1, Math.min(currentPage, totalPages || 1));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, sortedOrders.length);

  const paginatedOrders = sortedOrders.slice(startIndex, endIndex);

  const handleSort = (field: 'date' | 'price' | 'customerName') => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Stats Counters
  const totalCount = orders.length;
  const totalPrice = orders.reduce((sum, o) => sum + (o.price || 0), 0);
  const completedCount = orders.filter(o => o.status === 'delivered').length;
  const pendingCount = orders.filter(o => ['new', 'confirmed'].includes(o.status)).length;
  const avgPrice = totalCount > 0 ? Math.round(totalPrice / totalCount) : 0;

  return (
    <div className="space-y-6">
      
      {/* 1. Header Integration Controller Bar */}
      <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/50 md:flex-row md:items-center md:justify-between">
        
        {/* Title Group */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <div className="text-start">
            <div className="flex items-center gap-2">
              <h2 className="font-sans text-lg font-bold text-gray-900 dark:text-white">
                {language === 'ar' ? 'ربط جوجل شيت المباشر' : 'Live Google Sheets Channel'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-black text-emerald-500 animate-pulse">
                {language === 'ar' ? 'مزامنة نشطة' : 'ACTIVE'}
              </span>
            </div>
            <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500">
              {language === 'ar' 
                ? 'استقبال وجلب فوري لكل صف يضاف في الشيت تلقائياً كل 5 ثوانٍ ' 
                : 'Instantly syncing incoming orders from your Google Sheets spreadsheets.'}
            </p>
          </div>
        </div>

        {/* Sync Controls State Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Countdown indicator */}
          {autoRefresh && (
            <div className="flex items-center gap-1.5 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-gray-900/60 dark:text-gray-400 border border-gray-200/20">
              <Clock className="h-3.5 w-3.5 text-indigo-500 animate-spin" />
              <span className="font-mono font-bold text-indigo-500">{countdown}s</span>
              <span>{language === 'ar' ? 'للتحديث' : 'until sync'}</span>
            </div>
          )}

          {/* Toggle Switch */}
          <button
            onClick={() => {
              setAutoRefresh(!autoRefresh);
              if (!autoRefresh) setCountdown(5);
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer border
              ${autoRefresh 
                ? 'bg-emerald-50 text-emerald-600 border-emerald-200/40 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-800/30' 
                : 'bg-gray-100 text-gray-500 border-transparent dark:bg-gray-900 dark:text-gray-400'}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${autoRefresh ? 'animate-pulse' : ''}`} />
            <span>{autoRefresh ? (language === 'ar' ? 'تحديث تلقائي نشط' : 'Auto Fetch On') : (language === 'ar' ? 'تحديث تلقائي متوقف' : 'Auto Fetch Off')}</span>
          </button>

          {/* Manual pull trigger */}
          <button
            onClick={() => fetchData(true)}
            disabled={isLoading}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-4 py-2 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{language === 'ar' ? 'تحديث الآن' : 'Sync Now'}</span>
          </button>

          {/* Set Sheet Trigger details info popup toggle */}
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="rounded-xl border border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900 text-gray-600 dark:text-gray-300 p-2 text-xs font-bold transition duration-200 cursor-pointer"
            title="إعدادات المصدر"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2. Interactive configuration parameters modal */}
      <AnimatePresence>
        {showConfig && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-3xl bg-gray-50 dark:bg-gray-900/40 border border-dashed border-gray-200 dark:border-gray-800 p-6 space-y-4 text-start overflow-hidden"
          >
            <div className="flex items-center gap-2">
              <Settings className="h-4.5 w-4.5 text-indigo-500" />
              <h3 className="font-sans text-sm font-black text-gray-900 dark:text-white">
                {language === 'ar' ? 'تعديل رابط ومعلمات Google Sheets' : 'Configure Google Sheet Feed'}
              </h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 text-start">
                <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                  {language === 'ar' ? 'معرّف جدول البيانات (Spreadsheet ID)' : 'Google Sheet Unique ID'}
                </label>
                <input
                  type="text"
                  value={sheetId}
                  onChange={(e) => setSheetId(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 font-mono text-xs text-gray-700 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                  placeholder="e.g. 1N1xITwwgZpyIwoiU..."
                />
              </div>

              <div className="space-y-1.5 text-start">
                <label className="text-[11px] font-bold text-gray-400 dark:text-gray-500">
                  {language === 'ar' ? 'اسم ورقة العمل (Sheet name)' : 'Target Page Name'}
                </label>
                <input
                  type="text"
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 font-mono text-xs text-gray-700 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
                  placeholder="orders"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowConfig(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-gray-400"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={handleSaveConfig}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4.5 py-2 text-xs font-bold transition duration-200"
              >
                {language === 'ar' ? 'حفظ ورصد التغييرات' : 'Apply & Verify Settings'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Cards Statistic Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total revenue */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'إجمالي قيمة الشيت المالي' : 'Sheet Total Volume'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-2xl font-black text-gray-900 dark:text-white leading-none">
              {totalPrice.toLocaleString()} <span className="text-xs text-emerald-500 font-bold">{language === 'ar' ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              <span>{language === 'ar' ? 'حساب تراكمي مباشر' : 'Live spreadsheet aggregation'}</span>
            </div>
          </div>
        </div>

        {/* Total rows counter */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'إجمالي الطلبات المستوردة' : 'Spreadsheet Orders'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500 shrink-0">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-2xl font-black text-gray-900 dark:text-white leading-none">
              {totalCount} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'طلب' : 'Orders'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" />
              <span>{language === 'ar' ? 'عدد الصفوف الصالحة للفرز' : 'Valid structural rows'}</span>
            </div>
          </div>
        </div>

        {/* Delivered / Completed row status count */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'الطلبات المسلّمة الفعالة' : 'Delivered Status'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-2xl font-black text-gray-900 dark:text-white leading-none">
              {completedCount} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'صف' : 'Rows'}</span>
            </div>
            <div className="mt-2 text-[10px] text-emerald-500 flex items-center gap-1 font-sans font-bold">
              <span>{totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0}%</span>
              <span className="text-gray-400 font-normal">{language === 'ar' ? 'مكتمل بنجاح' : 'Success rate'}</span>
            </div>
          </div>
        </div>

        {/* Average transaction pricing basket */}
        <div className="rounded-3xl bg-white p-5 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-black text-gray-400 dark:text-gray-500">
              {language === 'ar' ? 'متوسط أسعار الشحنات' : 'Average Basket Value'}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-sans text-2xl font-black text-gray-900 dark:text-white leading-none">
              {avgPrice.toLocaleString()} <span className="text-xs text-gray-400 font-bold">{language === 'ar' ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Clock className="h-3.5 w-3.5 text-amber-500" />
              <span>{language === 'ar' ? 'متغير ديناميكياً' : 'Fluctuates dynamically'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Latest Orders Section */}
      <div className="rounded-3xl bg-white p-6 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/20 text-start space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="font-sans text-sm font-black text-gray-900 dark:text-white">
              {language === 'ar' ? 'آخر الطلبات المضافة حديثاً في الشيت' : 'Latest Spreadsheet Entries'}
            </h3>
          </div>
          <span className="text-[10px] font-mono text-gray-400">
            {language === 'ar' ? 'تحديث لحظي' : 'Real-time sync stream'}
          </span>
        </div>

        {orders.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">
            {isLoading ? (language === 'ar' ? 'جاري جلب آخر المدخلات...' : 'Polling latest rows...') : (language === 'ar' ? 'لا توجد طلبات لعرضها' : 'No entries available')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {orders.slice(0, 3).map((order) => {
              const info = statusLabels[order.status] || statusLabels.new;
              return (
                <div 
                  key={order.id}
                  className="rounded-2xl bg-gray-50 dark:bg-gray-900/30 p-4 border border-gray-100 dark:border-gray-800/30 space-y-2 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-black text-indigo-500">
                      {order.id}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${info.color} ${info.bgColor}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
                      <span>{language === 'ar' ? info.ar : info.en}</span>
                    </span>
                  </div>
                  
                  <div className="space-y-1">
                    <div className="font-sans text-xs font-bold text-gray-950 dark:text-white truncate">
                      {order.customerName}
                    </div>
                    <div className="font-mono text-[10.5px] text-gray-500 truncate">
                      {order.product}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800/30 text-[11px]">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {order.price} {language === 'ar' ? 'ج.م' : 'EGP'}
                    </span>
                    <span className="text-gray-400 font-mono text-[10px]">
                      {order.date}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Filters, Search & Core Order Grid Table */}
      <div className="rounded-3xl bg-white p-6 shadow-sm dark:bg-[#111625] border border-gray-100 dark:border-gray-800/10 space-y-5 text-start">
        
        {/* Filter actions menu */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          
          {/* Search box */}
          <div className="relative flex-1 max-w-md">
            <span className="absolute inset-y-0 right-3.5 flex items-center pr-1.5 text-gray-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 pl-4 pr-11 text-xs text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300"
              placeholder={language === 'ar' ? 'ابحث في الشيت باسم العميل، الهاتف، المنتج...' : 'Search sheets by name, phone, item...'}
            />
          </div>

          {/* Quick status filter links */}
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
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 border border-gray-200/5 dark:border-gray-800/10'}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Main Data Area: Feed status */}
        {isLoading && orders.length === 0 ? (
          /* Loading Skeletal Shimmers */
          <div className="space-y-3.5 py-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="flex animate-pulse items-center gap-4 rounded-2xl bg-gray-50 p-4 dark:bg-gray-950/20">
                <div className="h-6 w-16 rounded-lg bg-gray-200 dark:bg-gray-800" />
                <div className="h-6 w-32 rounded-lg bg-gray-200 dark:bg-gray-800" />
                <div className="h-6 w-40 rounded-lg bg-gray-200 dark:bg-gray-800" />
                <div className="ml-auto h-6 w-24 rounded-lg bg-gray-200 dark:bg-gray-800" />
              </div>
            ))}
            <p className="text-center font-sans text-xs text-indigo-500 font-bold py-2 animate-bounce">
              {language === 'ar' ? '📡 جاري جلب ومزامنة خلايا جوجل شيت...' : '📡 Re-indexing Google Sheets workspace values...'}
            </p>
          </div>
        ) : error ? (
          /* Error display states */
          <div className="rounded-2xl border border-red-500/15 bg-rose-500/5 p-6 text-center space-y-3">
            <AlertTriangle className="mx-auto h-9 w-9 text-rose-500" />
            <h4 className="font-sans text-sm font-bold text-rose-600 dark:text-rose-400">
              {language === 'ar' ? 'فشل الاتصال بجدول البيانات' : 'Spreadsheet Connection Failure'}
            </h4>
            <p className="mx-auto max-w-md font-sans text-xs text-gray-500">
              {error}
            </p>
            <div className="pt-2">
              <button 
                onClick={() => fetchData(true)}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold transition duration-200"
              >
                {language === 'ar' ? 'إعادة المحاولة الآن' : 'Retry Connection'}
              </button>
            </div>
          </div>
        ) : sortedOrders.length === 0 ? (
          /* Empty Search results or sheets */
          <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-10 text-center dark:bg-gray-950/10 dark:border-gray-800 space-y-3">
            <Database className="mx-auto h-9 w-9 text-gray-300" />
            <h4 className="font-sans text-sm font-bold text-gray-700 dark:text-gray-300">
              {language === 'ar' ? 'لا توجد طلبات متطابقة' : 'No Synchronized Orders Found'}
            </h4>
            <p className="mx-auto max-w-sm font-sans text-xs text-gray-400">
              {language === 'ar' 
                ? 'لا توجد صفوف تطابق معايير البحث أو الشيت لا يحتوي على طلبات بالاسم المعني.' 
                : 'Double-check spelling indexes or configuration rules to fetch spreadsheet items.'}
            </p>
          </div>
        ) : (
          /* Dynamic Orders Spreadsheet Table */
          <>
            <div className="overflow-x-auto rounded-2xl border border-gray-100 dark:border-gray-800/30">
            <table className="w-full min-w-[700px] border-collapse text-right select-none">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100/80 text-[11px] font-bold text-gray-400 dark:bg-gray-950/45 dark:border-gray-800/80">
                  <th className="py-3 px-4 text-center w-12">{language === 'ar' ? 'دمج' : 'Import'}</th>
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
                  <th className="py-3 px-4">{language === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                  <th className="py-3 px-4">{language === 'ar' ? 'حالة الشيت' : 'Sheet Status'}</th>
                  <th className="py-3 px-4 text-center">{language === 'ar' ? 'الرصد' : 'Trace'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/50 dark:divide-gray-800/20 text-xs">
                {paginatedOrders.map((order) => {
                  const info = statusLabels[order.status] || statusLabels.new;
                  return (
                    <tr 
                      key={order.id} 
                      className="hover:bg-gray-50/65 dark:hover:bg-gray-950/25 transition duration-150"
                    >
                      {/* Integrated Sync Button column */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => {
                            onImportToSystem(order);
                            const notification = document.createElement('div');
                            notification.className = `fixed bottom-6 z-50 p-4 rounded-xl text-white font-bold text-xs bg-emerald-600 shadow-2xl transition duration-300 ${isRTL ? 'left-6 animate-bounce' : 'right-6 animate-bounce'}`;
                            notification.innerHTML = `<span>📥 تم استيراد الطلب ${order.id} بنجاح إلى قاعدة البيانات المحلية!</span>`;
                            document.body.appendChild(notification);
                            setTimeout(() => notification.remove(), 3500);
                          }}
                          className="rounded-xl hover:bg-emerald-500/10 text-emerald-500 p-1.5 transition duration-150 cursor-pointer text-center flex items-center justify-center mx-auto border border-emerald-500/20"
                          title="استيراد إلى قاعدة بيانات النظام"
                        >
                          <DownloadCloud className="h-4 w-4" />
                        </button>
                      </td>
                      
                      {/* Customer Info */}
                      <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                        {order.customerName}
                      </td>

                      {/* Phone */}
                      <td className="py-3.5 px-4 font-mono text-gray-500">
                        {order.phone}
                      </td>

                      {/* Product */}
                      <td className="py-3.5 px-4 font-medium text-gray-500 dark:text-gray-400">
                        {order.product}
                      </td>

                      {/* Pricing */}
                      <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-400">
                        {order.price.toLocaleString()} {language === 'ar' ? 'ج.م' : 'EGP'}
                      </td>

                      {/* Province */}
                      <td className="py-3.5 px-4 font-sans text-gray-400">
                        {order.province}
                      </td>

                      {/* Status row badge */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${info.color} ${info.bgColor}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
                          <span>{language === 'ar' ? info.ar : info.en}</span>
                        </span>
                      </td>

                      {/* Source Indicator */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 rounded bg-[#01c784]/15 px-1.5 py-0.5 text-[9px] font-black text-[#00bc79] border border-[#01c784]/20 select-none">
                          <FileSpreadsheet className="h-2.5 w-2.5 shrink-0" />
                          <span>SHEETS</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-slate-50/50 dark:bg-zinc-950/25 border-t border-gray-100 dark:border-zinc-800/60 mt-4 rounded-b-2xl">
              {/* Page Info text */}
              <div className="text-xs font-bold text-gray-500 dark:text-zinc-400 text-right w-full sm:w-auto">
                {language === 'ar' ? (
                  <span>
                    عرض <strong className="text-indigo-660 dark:text-indigo-400 font-bold">{startIndex + 1}</strong> إلى <strong className="text-indigo-660 dark:text-indigo-400 font-bold">{endIndex}</strong> من أصل <strong className="font-extrabold text-[#0c0f17] dark:text-white">{sortedOrders.length}</strong> طلب
                  </span>
                ) : (
                  <span>
                    Showing <strong className="text-indigo-660 dark:text-indigo-400 font-bold">{startIndex + 1}</strong> to <strong className="text-indigo-660 dark:text-indigo-400 font-bold">{endIndex}</strong> of <strong className="font-extrabold text-[#0c0f17] dark:text-white">{sortedOrders.length}</strong> orders
                  </span>
                )}
              </div>

              {/* Pagination buttons */}
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {/* Prev Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={safeCurrentPage === 1}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-850 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={language === 'ar' ? "الصفحة السابقة" : "Previous Page"}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {/* Page Numbers Block */}
                {(() => {
                  const pages: (number | string)[] = [];
                  if (totalPages <= 5) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    const start = Math.max(2, safeCurrentPage - 1);
                    const end = Math.min(totalPages - 1, safeCurrentPage + 1);
                    
                    if (start > 2) {
                      pages.push('...');
                    }
                    for (let i = start; i <= end; i++) {
                      pages.push(i);
                    }
                    if (end < totalPages - 1) {
                      pages.push('...');
                    }
                    pages.push(totalPages);
                  }

                  return pages.map((page, idx) => {
                    if (typeof page === 'string') {
                      return (
                        <span key={`ell-${idx}`} className="px-1 text-xs text-gray-400 select-none">
                          ...
                        </span>
                      );
                    }
                    const isCurrent = page === safeCurrentPage;
                    return (
                      <button
                        key={`page-${page}`}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold transition-all cursor-pointer border
                          ${isCurrent 
                            ? 'bg-gradient-to-tr from-indigo-600 to-indigo-700 text-white border-transparent shadow-xs font-bold font-sans' 
                            : 'border-indigo-100 dark:border-zinc-850 bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:border-indigo-200'
                          }`}
                      >
                        {page}
                      </button>
                    );
                  });
                })()}

                {/* Next Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-850 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={language === 'ar' ? "الصفحة التالية" : "Next Page"}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
          </>
        )}

        {/* 7. Footer information & External Link */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-gray-100 dark:border-gray-800/40 pt-4 text-[11px] text-gray-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {language === 'ar' ? `المستورد الإجمالي: ${filteredOrders.length} من أصل ${totalCount}` : `Showing ${filteredOrders.length} of ${totalCount} records`}
            </span>
            <span>•</span>
            <span>
              {language === 'ar' ? `آخر مزامنة ناجحة: ${lastSyncedAt.toLocaleTimeString()}` : `Last checked: ${lastSyncedAt.toLocaleTimeString()}`}
            </span>
          </div>
          
          <a
            href={`https://docs.google.com/spreadsheets/d/${sheetId}/edit`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 hover:text-indigo-600 text-gray-500 dark:bg-gray-900/40 dark:hover:bg-gray-900 border border-gray-200/10 dark:border-gray-800/10 rounded-xl px-3 py-1.5 transition duration-150 self-start sm:self-auto cursor-pointer"
          >
            <span>{language === 'ar' ? 'فتح جدول البيانات Google Sheets' : 'Open Google Sheets Spreadsheet'}</span>
            <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
          </a>
        </div>
      </div>
      
    </div>
  );
}
