import React, { useState, useEffect, useRef, FormEvent, useMemo } from 'react';
import { 
  Database, 
  Zap, 
  Users, 
  RefreshCw, 
  Search, 
  Trash2, 
  TrendingUp, 
  TrendingDown, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ShoppingCart, 
  DollarSign, 
  PlusCircle, 
  ArrowUpDown,
  Globe,
  Wifi,
  Calendar,
  Filter,
  Edit3,
  Check,
  Download,
  Printer,
  SlidersHorizontal,
  MapPin,
  Package,
  MessageCircle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { dbClient as database } from '../dbClient';
import { Order, OrderStatus, Product } from '../types';
import ShippingInvoiceModal from './ShippingInvoiceModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';

interface CloudDatabaseViewProps {
  language: 'ar' | 'en';
  playNotificationChime: () => void;
  onImportToSystem: (order: Order) => void;
  onOrdersChange?: (orders: Order[]) => void;
  parentOrders?: Order[];
  products: Product[];
  appName?: string;
}

const CloudDatabaseView = React.memo(function CloudDatabaseView({ 
  language, 
  playNotificationChime, 
  onImportToSystem,
  onOrdersChange,
  parentOrders,
  products,
  appName = 'ستار فون'
}: CloudDatabaseViewProps) {
  // Data State
  const [orders, setOrders] = useState<Order[]>([]);
  const [deleteConfirmationState, setDeleteConfirmationState] = useState<{
    isOpen: boolean;
    orderId: string;
    customerName?: string;
    orderDate?: string;
    totalPrice?: number | string;
  } | null>(null);
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  
  // Custom Form state for manual order insertion
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState(() => {
    const firstP = products && products.length > 0 ? products[0] : null;
    const defaultProduct = firstP ? firstP.name : 'iPhone 16 Pro';
    const defaultPrice = firstP ? String(firstP.retailPrice || firstP.price) : '35000';
    return {
      customerName: '',
      phone: '',
      product: defaultProduct,
      price: defaultPrice,
      province: 'القاهرة',
      status: 'new' as OrderStatus,
      marketingSegment: 'New',
      customerSource: 'WhatsApp',
      shippingCost: '0',
      subtotal: defaultPrice,
      totalPrice: defaultPrice,
      quantity: '1',
      orderSummary: '',
      orderItemsJson: '[]'
    };
  });

  // Dynamic status syncer to update default product when products list initially loads or changes
  useEffect(() => {
    if (products && products.length > 0 && (formData.product === 'iPhone 16 Pro' || !formData.product)) {
      const firstP = products[0];
      const defaultPrice = String(firstP.retailPrice || firstP.price || 0);
      setFormData(prev => ({
        ...prev,
        product: firstP.name,
        price: defaultPrice,
        subtotal: defaultPrice,
        totalPrice: defaultPrice
      }));
    }
  }, [products]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [customDateValue, setCustomDateValue] = useState<string>('');
  const [sortField, setSortField] = useState<'date' | 'price' | 'customerName'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Rules 2 & 4: New governorate/province and product column-exact match filters
  const [governorateFilter, setGovernorateFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [availableGovernorates, setAvailableGovernorates] = useState<string[]>([
    'القاهرة',
    'الجيزة',
    'الأسكندرية',
    'القليوبية',
    'الشرقية',
    'الغربية',
    'الدقهلية',
    'المنوفية',
    'البحيرة',
    'كفر الشيخ',
    'دمياط',
    'بورسعيد',
    'الإسماعيلية',
    'السويس',
    'الفيوم',
    'بني سويف',
    'المنيا',
    'أسيوط',
    'سوهاج',
    'قنا',
    'الأقصر',
    'أسوان',
    'البحر الأحمر'
  ]);
  const [availableProducts, setAvailableProducts] = useState<string[]>([
    'iPhone 16 Pro',
    'iPhone 16',
    'iPhone 15',
    'Samsung S24 Ultra',
    'AirPods Pro 2',
    'Apple Watch 10'
  ]);

  // Bulk Selection and Update states
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('confirmed');
  const [isBulkUpdating, setIsBulkUpdating] = useState<boolean>(false);
  const [activeSegmentFilter, setActiveSegmentFilter] = useState<'all' | 'VIP' | 'recovery'>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset page to 1 when any filter configurations change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFilter, customDateValue, governorateFilter, productFilter, activeSegmentFilter]);

  // Custom Card Titles state (dynamic renaming)
  const [cardNames, setCardNames] = useState<{ [key: string]: string }>(() => {
    try {
      const saved = localStorage.getItem('cloud_card_names');
      let parsed = saved ? JSON.parse(saved) : {};
      
      let changed = false;
      
      // Upgrade volume if it's any of the old titles
      if (!parsed.volume || parsed.volume === 'إجمالي قيمة الطلبات السحابية' || parsed.volume === 'اجمالى قيمة الطلبات اليومية' || parsed.volume === 'اجمالى الطلبات') {
        parsed.volume = 'اجمالى المبيعات';
        changed = true;
      }
      // Upgrade active if it's any of the old titles
      if (!parsed.active || parsed.active === 'إجمالي الطلبات الفعالة' || parsed.active === 'اجمالى قيم الطلبات الجديدة') {
        parsed.active = 'اجمالى الطلبات الجديدة';
        changed = true;
      }
      // Upgrade completed if it's any of the old titles
      if (!parsed.completed || parsed.completed === 'المكتملة والمسلّمة' || parsed.completed === 'المكتملة والمسلة') {
        parsed.completed = 'طلبات مكتملة';
        changed = true;
      }
      // Upgrade avg_basket if it's any of the old titles
      if (!parsed.avg_basket || parsed.avg_basket === 'متوسط السلة الشرائية' || parsed.avg_basket === 'متوسط المبيعات') {
        parsed.avg_basket = 'عدد العملاء';
        changed = true;
      }
      // Initialize daily orders if not present
      if (!parsed.daily_orders) {
        parsed.daily_orders = 'الطلبات اليومية';
        changed = true;
      }
      
      if (changed) {
        localStorage.setItem('cloud_card_names', JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      return {};
    }
  });
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [tempTitle, setTempTitle] = useState<string>('');

  const handleRenameCard = (cardId: string, newTitle: string) => {
    const updated = { ...cardNames, [cardId]: newTitle };
    setCardNames(updated);
    localStorage.setItem('cloud_card_names', JSON.stringify(updated));
    setEditingCardId(null);
  };

  const renderCardTitle = (cardId: string, defaultArabic: string, defaultEnglish: string, textStyleClass: string) => {
    const isEditing = editingCardId === cardId;
    const currentTitle = cardNames[cardId] || (isRTL ? defaultArabic : defaultEnglish);

    if (isEditing) {
      return (
        <div className="flex items-center gap-1 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            value={tempTitle}
            onChange={(e) => setTempTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleRenameCard(cardId, tempTitle);
              } else if (e.key === 'Escape') {
                setEditingCardId(null);
              }
            }}
            className="rounded-lg border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs text-slate-800 dark:text-zinc-100 font-bold w-full outline-none focus:ring-1 focus:ring-indigo-500"
            autoFocus
          />
          <button
            onClick={() => handleRenameCard(cardId, tempTitle)}
            className="p-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer shrink-0"
            title={isRTL ? 'حفظ' : 'Save'}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1.5 group select-none flex-1 min-w-0">
        <span className={`font-sans text-[11px] md:text-xs font-black truncate ${textStyleClass}`}>
          {currentTitle}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setEditingCardId(cardId);
            setTempTitle(currentTitle);
          }}
          className="opacity-60 hover:opacity-100 p-1 text-gray-400 hover:text-indigo-500 dark:hover:text-amber-400 transition-opacity cursor-pointer duration-200 shrink-0"
          title={isRTL ? 'تعديل اسم الكارت' : 'Rename Card'}
        >
          <Edit3 className="h-3 w-3" />
        </button>
      </div>
    );
  };

  const ordersRef = useRef<Order[]>([]);
  ordersRef.current = orders;

  const isRTL = language === 'ar';

  const escapeCsvCell = (value: any): string => {
    let str = value === undefined || value === null ? '' : String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      str = '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  };

  const handleExportToCSV = () => {
    try {
      const exportedCount = sortedOrders.length;
      const exportedTotal = sortedOrders.reduce((sum, o) => sum + (o.price || 0), 0);
      const exportedAvg = exportedCount > 0 ? Math.round(exportedTotal / exportedCount) : 0;
      const exportedDelivered = sortedOrders.filter(o => o.status === 'delivered').length;

      const timestamp = new Date().toLocaleString(isRTL ? 'ar-EG' : 'en-US');

      const titleLine = isRTL 
        ? 'تقرير إحصائيات الطلبات والبيانات الحالية (نسخة احتياطية)' 
        : 'Order Statistics & Current Data Report (Backup)';
      
      const metaDate = isRTL ? 'تاريخ التصدير' : 'Export Date';
      const metaCount = isRTL ? 'عدد الطلبات المصدرة' : 'Exported Orders Count';
      const metaTotal = isRTL ? 'إجمالي قيمة المبيعات (ج.م)' : 'Total Sales Value (EGP)';
      const metaAvg = isRTL ? 'متوسط المبيعات (ج.م)' : 'Average Sales Value (EGP)';
      const metaDelivered = isRTL ? 'الطلبات المكتملة والمسلّمة' : 'Completed & Delivered Orders';
      const metaSearch = isRTL ? 'عبارة البحث المستخدمة' : 'Active Search Filter';
      const metaStatusFilter = isRTL ? 'فلترة حالة الطلب' : 'Active Status Filter';
      const metaDateFilter = isRTL ? 'فلترة نطاق التاريخ' : 'Active Date Filter';

      const colId = isRTL ? 'كود الطلب' : 'Order ID';
      const colName = isRTL ? 'اسم العميل' : 'Customer Name';
      const colPhone = isRTL ? 'رقم الهاتف' : 'Phone Number';
      const colProvince = isRTL ? 'المحافظة' : 'Province';
      const colProduct = isRTL ? 'المنتج' : 'Product';
      const colPrice = isRTL ? 'القيمة (ج.م)' : 'Value (EGP)';
      const colStatus = isRTL ? 'حالة الطلب' : 'Order Status';
      const colDate = isRTL ? 'تاريخ ووقت الطلب' : 'Order Date & Time';
      const colEmail = isRTL ? 'البريد الإلكتروني' : 'Email Address';
      const colSegment = isRTL ? 'الفئة التسويقية' : 'Marketing Segment';
      const colSource = isRTL ? 'مصدر العميل' : 'Customer Source';

      const csvRows: string[][] = [];
      csvRows.push([titleLine]);
      csvRows.push([metaDate, timestamp]);
      csvRows.push([metaCount, String(exportedCount)]);
      csvRows.push([metaTotal, String(exportedTotal)]);
      csvRows.push([metaAvg, String(exportedAvg)]);
      csvRows.push([metaDelivered, String(exportedDelivered)]);
      csvRows.push([metaSearch, searchQuery || (isRTL ? 'لا يوجد' : 'None')]);
      csvRows.push([metaStatusFilter, statusFilter === 'all' ? (isRTL ? 'الكل' : 'All') : (isRTL ? statusLabels[statusFilter as OrderStatus]?.ar || statusFilter : statusFilter)]);
      csvRows.push([metaDateFilter, dateFilter === 'all' ? (isRTL ? 'كل الأوقات' : 'All Time') : dateFilter]);
      csvRows.push([]); // blank separator

      csvRows.push([
        colId,
        colName,
        colPhone,
        colProvince,
        colProduct,
        colPrice,
        colStatus,
        colDate,
        colEmail,
        colSegment,
        colSource
      ]);

      sortedOrders.forEach((order) => {
        const orderStatusLabel = isRTL 
          ? statusLabels[order.status]?.ar || order.status
          : statusLabels[order.status]?.en || order.status;
        
        const orderSegmentLabel = isRTL
          ? marketingSegmentLabels[order.marketingSegment || 'New']?.ar || order.marketingSegment || 'جديد'
          : marketingSegmentLabels[order.marketingSegment || 'New']?.en || order.marketingSegment || 'New';

        const orderSourceLabel = isRTL
          ? customerSourceLabels[order.customerSource || 'Other']?.ar || order.customerSource || 'آخر'
          : customerSourceLabels[order.customerSource || 'Other']?.en || order.customerSource || 'Other';

        csvRows.push([
          order.id,
          order.customerName,
          order.phone,
          order.province,
          order.product,
          String(order.price || 0),
          orderStatusLabel,
          order.date,
          order.email || '',
          orderSegmentLabel,
          orderSourceLabel
        ]);
      });

      const csvString = csvRows
        .map(row => row.map(escapeCsvCell).join(','))
        .join('\n');

      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csvString], { type: 'text/csv;charset=utf-8;' });
      
      const link = document.createElement('a');
      if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        
        const fileDate = new Date().toISOString().split('T')[0];
        const filename = isRTL 
          ? `تقرير_إحصائيات_الطلب_نسخة_احتياطية_${fileDate}.csv`
          : `orders_backup_report_${fileDate}.csv`;
          
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showCustomToast(
          isRTL 
            ? '✓ تم تصدير إحصائيات الطلبات بنجاح إلى ملف CSV وحفظه محلياً!' 
            : '✓ Statistics and report successfully exported to CSV backup file!'
        );
      }
    } catch (err: any) {
      console.error('CSV export error:', err);
      showCustomToast(
        isRTL 
          ? '❌ فشل تصدير البيانات إلى ملف CSV' 
          : '❌ Failed to export CSV backup file'
      );
    }
  };

  // Normalize incoming database rows cleanly to fit the local Order type
  const mapDatabaseRow = (row: any): Order => {
    return {
      id: row.id ? String(row.id) : `DB-${Math.floor(Math.random() * 10000)}`,
      customerName: row.customer_name || row.customerName || row.name || (isRTL ? 'عميل نشط' : 'Active Client'),
      phone: row.phone || row.phone_number || 'غير متوفر',
      product: row.product_name || row.product || 'iPhone 16',
      price: Number(row.price) || 0,
      province: row.address || row.province || row.city || (isRTL ? 'القاهرة' : 'Cairo'),
      status: (row.status || 'new') as OrderStatus,
      marketingSegment: row.customer_type || row.marketing_segment || row.marketingSegment || 'New',
      customerSource: row.visit_source || row.customer_source || row.customerSource || row.source || 'WhatsApp',
      date: row.created_at || row.created_at === null ? (row.created_at ? new Date(row.created_at).toLocaleString() : new Date().toLocaleString()) : (row.date ? new Date(row.date).toLocaleString() : new Date().toLocaleString()),
      rawDate: row.created_at || row.date || new Date().toISOString(),
      shipping_cost: Number(row.shipping_cost) !== undefined && row.shipping_cost !== null ? Number(row.shipping_cost) : 0,
      subtotal: Number(row.subtotal) !== undefined && row.subtotal !== null ? Number(row.subtotal) : 0,
      total_price: Number(row.total_price) !== undefined && row.total_price !== null ? Number(row.total_price) : Number(row.price) || 0,
      quantity: row.quantity !== undefined && row.quantity !== null ? Number(row.quantity) : 1,
      order_items_json: row.order_items_json || null,
      order_summary: row.order_summary || ''
    };
  };

  // Helper to normalize Arabic letters to make matching 100% accurate despite hamza variations, spacing or typos
  const normalizeArabic = (str: string): string => {
    return str
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه');
  };

  // Helper to detect and ignore general options (both English and Arabic, trimmed and lowercased)
  const isGeneralOption = (val: string, type: 'gov' | 'status' | 'product'): boolean => {
    const clean = val.trim().toLowerCase();
    if (clean === 'all' || clean === '') return true;
    
    if (type === 'gov') {
      const isGov = clean.includes('جميع المحافظات') || clean.includes('all governorates') || clean.includes('all provinces');
      return isGov;
    }
    if (type === 'status') {
      const isStatus = clean.includes('كافة حالات الشحنة') || clean.includes('all statuses') || clean.includes('all order statuses');
      return isStatus;
    }
    if (type === 'product') {
      const isProduct = clean.includes('كافة المنتجات') || clean.includes('all products');
      return isProduct;
    }
    return false;
  };

  // Fetch initial/filtered database orders using Supabase Query Chaining (AND logic)
  const fetchDatabaseOrders = async () => {
    setIsLoading(true);
    setError(null);
    try {
      let query = database
        .from('orders')
        .select('*');

      // 1. Server-side Search Query implementation:
      // Multi-column partial text search (Case-insensitive via ILIKE inside .or)
      const rawQuery = searchQuery.trim();
      if (rawQuery) {
        const orConditions = [
          `customer_name.ilike.%${rawQuery}%`,
          `phone.ilike.%${rawQuery}%`,
          `product_name.ilike.%${rawQuery}%`,
          `address.ilike.%${rawQuery}%`,
          `status.ilike.%${rawQuery}%`
        ];
        
        // Match exact numeric ID if search is numeric, otherwise try matching ID as string
        if (!isNaN(Number(rawQuery))) {
          orConditions.push(`id.eq.${Number(rawQuery)}`);
        } else {
          orConditions.push(`id.ilike.%${rawQuery}%`);
        }
        
        query = query.or(orConditions.join(','));
      }

      // 2. Server-side Status Filter implementation:
      if (!isGeneralOption(statusFilter, 'status')) {
        if (statusFilter === 'pending') {
          query = query.in('status', ['new', 'confirmed', 'shipped']);
        } else {
          query = query.eq('status', statusFilter);
        }
      }

      // 3. Server-side Governorate/Province/Address Filter implementation:
      if (!isGeneralOption(governorateFilter, 'gov')) {
        query = query.ilike('address', `%${governorateFilter}%`);
      }

      // 4. Server-side Product Filter implementation:
      if (!isGeneralOption(productFilter, 'product')) {
        query = query.ilike('product_name', `%${productFilter}%`);
      }

      // 5. Server-side Date Filter implementation:
      if (dateFilter !== 'all') {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
        
        const startOfYesterdayDate = new Date();
        startOfYesterdayDate.setDate(now.getDate() - 1);
        const startOfYesterday = new Date(startOfYesterdayDate.getFullYear(), startOfYesterdayDate.getMonth(), startOfYesterdayDate.getDate()).toISOString();
        
        const startOf7DaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

        if (dateFilter === 'today') {
          query = query.gte('created_at', startOfToday);
        } else if (dateFilter === 'yesterday') {
          query = query.gte('created_at', startOfYesterday).lt('created_at', startOfToday);
        } else if (dateFilter === 'week') {
          query = query.gte('created_at', startOf7DaysAgo);
        } else if (dateFilter === 'month') {
          query = query.gte('created_at', startOfMonth);
        } else if (dateFilter === 'custom' && customDateValue) {
          const customStart = `${customDateValue}T00:00:00Z`;
          const customEnd = `${customDateValue}T23:59:59Z`;
          query = query.gte('created_at', customStart).lte('created_at', customEnd);
        }
      }

      // Apply Ordering/Sorting directly on Database level
      let dbSortField = 'id';
      if (sortField === 'date') dbSortField = 'created_at';
      else if (sortField === 'price') dbSortField = 'total_price';
      else if (sortField === 'customerName') dbSortField = 'customer_name';
      
      query = query.order(dbSortField, { ascending: sortOrder === 'asc' });

      const { data, error: dbError } = await query;

      if (dbError) throw dbError;

      if (data) {
        const mapped = data.map(mapDatabaseRow);
        setOrders(mapped);
        if (onOrdersChange) {
          onOrdersChange(mapped);
        }
      }
    } catch (err: any) {
      console.error('Database fetch error with filters and search query:', err);
      
      // Dynamic fallback retry for schema variations
      try {
        let query = database.from('orders').select('*').order('id', { ascending: false });
        const { data, error: fbError } = await query;
        if (fbError) throw fbError;
        if (data) {
          const mapped = data.map(mapDatabaseRow);
          setOrders(mapped);
          if (onOrdersChange) {
            onOrdersChange(mapped);
          }
          setError(null);
          return;
        }
      } catch (fbErr: any) {
        console.error('Fallback select query also failed:', fbErr);
      }

      setError(
        isRTL
          ? `فشل جلب البيانات السحابية: ${err.message || 'تأكد من مطابقة بنية الجدول.'}`
          : `Failed loading cloud rows: ${err.message || 'Please check schema.'}`
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Setup initial hooks & augment products/governorates dynamic lists once from mount
  useEffect(() => {
    const augmentOptions = async () => {
      try {
        const { data, error } = await database
          .from('orders')
          .select('address, governorate, product_name, product');
        if (!error && data) {
          const govs = new Set(availableGovernorates);
          const prods = new Set(availableProducts);
          
          data.forEach((row: any) => {
            const govVal = row.governorate || row.address || row.province || row.city;
            if (govVal) govs.add(String(govVal).trim());
            const prodVal = row.product_name || row.product;
            if (prodVal) prods.add(String(prodVal).trim());
          });
          
          setAvailableGovernorates(Array.from(govs));
          setAvailableProducts(Array.from(prods));
        }
      } catch (err) {
        console.warn("Could not load/augment select lists: ", err);
      }
    };
    augmentOptions();
  }, []);

  // Sync / Debounce the triggers for general search and immediate triggers for filters
  useEffect(() => {
    const delay = searchQuery.trim() ? 400 : 0;
    const timer = setTimeout(() => {
      fetchDatabaseOrders();
    }, delay);

    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, governorateFilter, productFilter, dateFilter, customDateValue, sortField, sortOrder, language]);

  // Sync database orders change back to parent state
  // Disabled continuous segment syncing to prevent parent master state corruption and infinite loops.
  // Mutations are kept robustly in sync via Supabase realtime channels.
  useEffect(() => {
    // onOrdersChange is bypassed here to keep parent's master orders complete for other tabs' metrics.
  }, [orders, onOrdersChange]);

  // Sync changes safely from parent when an order is updated or refreshed (maintains active filters and prevents loop crashes!)
  useEffect(() => {
    if (parentOrders && parentOrders.length > 0 && orders.length > 0) {
      let changed = false;
      const updatedOrders = orders.map(localOrder => {
        const parentOrder = parentOrders.find(p => p.id === localOrder.id);
        if (parentOrder && (
          parentOrder.status !== localOrder.status ||
          parentOrder.price !== localOrder.price ||
          parentOrder.total_price !== localOrder.total_price ||
          parentOrder.customerName !== localOrder.customerName ||
          parentOrder.phone !== localOrder.phone
        )) {
          changed = true;
          return { ...localOrder, ...parentOrder };
        }
        return localOrder;
      });
      
      if (changed) {
        setOrders(updatedOrders);
      }
    }
  }, [parentOrders]);

  // Toast builder helper
  const showCustomToast = (msg: string) => {
    const notification = document.createElement('div');
    notification.className = `fixed bottom-6 z-50 p-4 rounded-xl text-white font-bold text-xs bg-emerald-600 shadow-2xl transition duration-300 flex items-center gap-2 ${isRTL ? 'left-6' : 'right-6'}`;
    notification.innerHTML = `<span>${msg}</span>`;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 4000);
  };

  // Handle manual order insertion
  const handleInsertOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim() || !formData.phone.trim()) return;

    setIsAdding(false);
    try {
      let parsedItems = null;
      try {
        if (formData.orderItemsJson && formData.orderItemsJson.trim()) {
          parsedItems = JSON.parse(formData.orderItemsJson);
        }
      } catch (err) {
        console.warn('Could not parse orderItemsJson, falling back to null:', err);
      }

      const finalPayload = {
        customer_name: formData.customerName,
        phone: formData.phone,
        product_name: formData.product,
        price: Number(formData.price) || 0,
        address: formData.province || (isRTL ? 'القاهرة' : 'Cairo'),
        status: formData.status,
        customer_type: formData.marketingSegment,
        visit_source: formData.customerSource,
        created_at: new Date().toISOString(),
        shipping_cost: Number(formData.shippingCost) || 0,
        subtotal: Number(formData.subtotal) || 0,
        total_price: Number(formData.totalPrice) || Number(formData.price) || 0,
        quantity: Number(formData.quantity) || 1,
        order_items_json: parsedItems,
        order_summary: formData.orderSummary || ''
      };

      const { error: insertError } = await database
        .from('orders')
        .insert([finalPayload]);

      if (insertError) throw insertError;

      showCustomToast(
        isRTL
          ? '✅ تم إرسال الطلب والتصنيف بنجاح وتحديث قاعدة البيانات السحابية!'
          : '✅ Order record with classification updated successfully in the cloud ledger!'
      );

      // Reset form fields
      const firstP = products && products.length > 0 ? products[0] : null;
      const defaultProduct = firstP ? firstP.name : 'iPhone 16 Pro';
      const defaultPrice = firstP ? String(firstP.retailPrice || firstP.price) : '35000';
      setFormData({
        customerName: '',
        phone: '',
        product: defaultProduct,
        price: defaultPrice,
        province: 'القاهرة',
        status: 'new',
        marketingSegment: 'New',
        customerSource: 'WhatsApp',
        shippingCost: '0',
        subtotal: defaultPrice,
        totalPrice: defaultPrice,
        quantity: '1',
        orderSummary: '',
        orderItemsJson: '[]'
      });

      // Reload
      fetchDatabaseOrders();
      playNotificationChime();
    } catch (err: any) {
      console.error('Insert error:', err);
      alert(
        isRTL
          ? `عذرًا، حدث خطأ أثناء إدخال الطلب: ${err.message || 'يرجى مراجعة إعدادات الجدول.'}`
          : `Post failed: ${err.message}`
      );
    }
  };

  const sqlCode = `-- 1. إنشاء جدول الطلبات في قاعدة البيانات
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
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- حقول الفواتير وتفاصيل السلة الإضافية لمساعدة التقارير والتحليلات
  shipping_cost NUMERIC DEFAULT 0,
  subtotal NUMERIC DEFAULT 0,
  total_price NUMERIC DEFAULT 0,
  order_items_json JSONB,
  order_summary TEXT
);

-- 2. تفعيل صلاحيات الوصول العام لضمان الاتصال وقراءة وتحديث البيانات بنجاح في التطبيق
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read" ON orders FOR SELECT USING (true);
CREATE POLICY "Allow public insert" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update" ON orders FOR UPDATE USING (true);
CREATE POLICY "Allow public delete" ON orders FOR DELETE USING (true);

-- 3. تفعيل البث المباشر الفوري (Realtime / Replication) لتحديث التطبيق فوراً عند أي تعديل بالخلفية
-- يمكنك تفعلها أيضاً بوضع علامة صح أمام "Enable Realtime" لجدول orders في لوحة تحكم Supabase -> Database -> Replication
ALTER publication supabase_realtime ADD TABLE orders;

-- 4. إنشاء فهارس (Indexes) مخصصة لتسريع الفرز والبحث المركب والتقارير عند وجود آلاف السجلات
CREATE INDEX IF NOT EXISTS idx_orders_customer_name ON public.orders (customer_name);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders (phone);
CREATE INDEX IF NOT EXISTS idx_orders_address ON public.orders (address);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_product_name ON public.orders (product_name);`;

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  // Sorting and labels config
  const statusLabels: Record<OrderStatus, { ar: string; en: string; color: string; bgColor: string; dot: string }> = {
    new: { ar: 'جديد', en: 'New', color: 'text-blue-500 border-blue-500/20', bgColor: 'bg-blue-500/10', dot: 'bg-blue-500' },
    confirmed: { ar: 'مؤكد', en: 'Confirmed', color: 'text-amber-500 border-amber-500/20', bgColor: 'bg-amber-500/10', dot: 'bg-amber-500' },
    shipped: { ar: 'جاري الشحن', en: 'Shipped', color: 'text-indigo-500 border-indigo-500/20', bgColor: 'bg-indigo-500/10', dot: 'bg-indigo-500' },
    delivered: { ar: 'تم التسليم', en: 'Delivered', color: 'text-emerald-500 border-emerald-500/20', bgColor: 'bg-emerald-500/10', dot: 'bg-emerald-500' },
    cancelled: { ar: 'ملغي', en: 'Cancelled', color: 'text-rose-500 border-rose-500/20', bgColor: 'bg-rose-500/10', dot: 'bg-rose-500' },
    returned: { ar: 'مرتجع', en: 'Returned', color: 'text-violet-500 border-violet-500/20', bgColor: 'bg-violet-500/10', dot: 'bg-violet-500' },
  };

  const marketingSegmentLabels: Record<string, { ar: string; en: string; color: string; bgColor: string; dot: string }> = {
    VIP: { ar: 'عميل مميز (VIP)', en: 'VIP Client', color: 'text-rose-500 border-rose-500/20', bgColor: 'bg-rose-500/10', dot: 'bg-rose-500' },
    Loyal: { ar: 'عميل دائم', en: 'Loyal Customer', color: 'text-amber-500 border-amber-500/20', bgColor: 'bg-amber-500/10', dot: 'bg-amber-500' },
    New: { ar: 'عميل جديد', en: 'New Customer', color: 'text-blue-500 border-blue-500/20', bgColor: 'bg-blue-500/10', dot: 'bg-blue-500' },
    Interested: { ar: 'عميل مهتم', en: 'Interested Lead', color: 'text-indigo-500 border-indigo-500/20', bgColor: 'bg-indigo-500/10', dot: 'bg-indigo-500' },
    Wholesaler: { ar: 'تاجر جملة', en: 'Wholesaler', color: 'text-purple-500 border-purple-500/20', bgColor: 'bg-purple-500/10', dot: 'bg-purple-500' },
  };

  const customerSourceLabels: Record<string, { ar: string; en: string; color: string; bgColor: string; icon: string }> = {
    WhatsApp: { ar: 'واتساب', en: 'WhatsApp', color: 'text-emerald-500 border-emerald-500/20 font-black', bgColor: 'bg-emerald-500/10', icon: '💬' },
    Messenger: { ar: 'ماسينجر', en: 'Messenger', color: 'text-blue-500 border-blue-500/20 font-black', bgColor: 'bg-blue-500/10', icon: '✉️' },
    Instagram: { ar: 'انستقرام', en: 'Instagram', color: 'text-pink-500 border-pink-500/20 font-black', bgColor: 'bg-pink-500/10', icon: '📸' },
    TikTok: { ar: 'تيك توك', en: 'TikTok', color: 'text-gray-900 dark:text-gray-100 border-gray-400/20 font-black', bgColor: 'bg-gray-500/5', icon: '🎵' },
    Google: { ar: 'جوجل', en: 'Google Search', color: 'text-indigo-500 border-indigo-500/20 font-black', bgColor: 'bg-indigo-500/10', icon: '🔍' },
    Other: { ar: 'آخر', en: 'Other', color: 'text-gray-500 border-gray-500/20 font-black', bgColor: 'bg-gray-500/10', icon: '🌐' }
  };

  // Unified client/customer analytics memo built from orders
  const customerAnalytics = useMemo(() => {
    const clientsMap: Record<string, { oIds: string[]; name: string; phone: string; orderCount: number; totalSpent: number; lastOrderTime: number }> = {};
    
    orders.forEach(order => {
      const key = (order.phone || '').trim();
      if (!key) return;
      
      const priceVal = Number(order.total_price || order.price) || 0;
      
      let orderTime = NaN;
      if (order.rawDate) {
        orderTime = new Date(order.rawDate).getTime();
      }
      if (isNaN(orderTime)) {
        orderTime = new Date(order.date).getTime();
      }
      if (isNaN(orderTime)) {
        orderTime = Date.now();
      }
      
      if (!clientsMap[key]) {
        clientsMap[key] = {
          oIds: [],
          name: order.customerName,
          phone: order.phone,
          orderCount: 0,
          totalSpent: 0,
          lastOrderTime: orderTime
        };
      }
      
      const client = clientsMap[key];
      client.oIds.push(order.id);
      client.orderCount += 1;
      
      if (order.status !== 'cancelled' && order.status !== 'returned') {
        client.totalSpent += priceVal;
      }
      
      if (orderTime > client.lastOrderTime) {
        client.lastOrderTime = orderTime;
      }
    });
    
    return clientsMap;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const rawQuery = searchQuery.trim().toLowerCase();
    const normalizedGovFilter = normalizeArabic(governorateFilter);
    const normalizedProdFilter = normalizeArabic(productFilter);

    // Compute date boundaries once to avoid thousands of allocations in the filter loop
    let boundaries: any = null;
    if (dateFilter !== 'all') {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      boundaries = {
        startOfToday,
        startOfYesterday: startOfToday - 24 * 60 * 60 * 1000,
        startOf7DaysAgo: startOfToday - 7 * 24 * 60 * 60 * 1000,
        startOfMonth: new Date(now.getFullYear(), now.getMonth(), 1).getTime()
      };
    }

    return orders.filter(order => {
      // 1. Search Query client-side alignment
      let matchesSearch = true;
      if (rawQuery) {
        matchesSearch = 
          order.customerName.toLowerCase().includes(rawQuery) ||
          order.phone.toLowerCase().includes(rawQuery);
      }
      
      // 2. Governorate client-side alignment (using normalized Arabic strings)
      let matchesProvince = true;
      if (!isGeneralOption(governorateFilter, 'gov')) {
        matchesProvince = normalizeArabic(order.province || '') === normalizedGovFilter;
      }

      // 3. Status client-side alignment
      let matchesStatus = true;
      if (!isGeneralOption(statusFilter, 'status')) {
        if (statusFilter === 'pending') {
          matchesStatus = order.status === 'new' || order.status === 'confirmed' || order.status === 'shipped';
        } else {
          matchesStatus = order.status === statusFilter;
        }
      }

      // 4. Product client-side alignment (using normalized Arabic strings)
      let matchesProduct = true;
      if (!isGeneralOption(productFilter, 'product')) {
        matchesProduct = normalizeArabic(order.product || '') === normalizedProdFilter;
      }

      // 5. Date client-side alignment
      let matchesDate = true;
      if (dateFilter !== 'all' && boundaries) {
        try {
          const orderDate = new Date(order.rawDate || order.date);
          if (!isNaN(orderDate.getTime())) {
            const orderTime = orderDate.getTime();
            
            if (dateFilter === 'today') {
              matchesDate = orderTime >= boundaries.startOfToday;
            } else if (dateFilter === 'yesterday') {
              matchesDate = orderTime >= boundaries.startOfYesterday && orderTime < boundaries.startOfToday;
            } else if (dateFilter === 'week') {
              matchesDate = orderTime >= boundaries.startOf7DaysAgo;
            } else if (dateFilter === 'month') {
              matchesDate = orderTime >= boundaries.startOfMonth;
            } else if (dateFilter === 'custom' && customDateValue) {
              const orderLocalDateString = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}-${String(orderDate.getDate()).padStart(2, '0')}`;
              matchesDate = orderLocalDateString === customDateValue;
            }
          }
        } catch (err) {
          console.error("Error filtering dynamically by Date:", err);
        }
      }
      
      // 6. Segment client-side filter
      let matchesSegment = true;
      if (activeSegmentFilter === 'VIP') {
        const key = (order.phone || '').trim();
        const client = customerAnalytics[key];
        matchesSegment = client ? (client.orderCount > 2 || client.totalSpent > 1000) : false;
      } else if (activeSegmentFilter === 'recovery') {
        const key = (order.phone || '').trim();
        const client = customerAnalytics[key];
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
        matchesSegment = client ? (Date.now() - client.lastOrderTime) > thirtyDaysMs : false;
      }
      
      return matchesSearch && matchesProvince && matchesStatus && matchesProduct && matchesDate && matchesSegment;
    });
  }, [orders, searchQuery, governorateFilter, statusFilter, productFilter, dateFilter, customDateValue, activeSegmentFilter, customerAnalytics]);

  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      let compA: any = a[sortField];
      let compB: any = b[sortField];
      
      if (sortField === 'price') {
        return sortOrder === 'asc' ? compA - compB : compB - compA;
      }
      
      compA = String(compA || '').toLowerCase();
      compB = String(compB || '').toLowerCase();
      
      if (compA < compB) return sortOrder === 'asc' ? -1 : 1;
      if (compA > compB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredOrders, sortField, sortOrder]);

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

  // Delete directly from database
  const handleDeleteRow = async (id: string) => {
    try {
      const { error: delError } = await database
        .from('orders')
        .delete()
        .eq('id', id);

      if (delError) throw delError;

      setOrders(prev => prev.filter(o => o.id !== id));
      showCustomToast(
        isRTL
          ? `🗑️ تم مسح السجل المالي ${id} من خادم قاعدة البيانات`
          : `🗑️ Deleted record ${id} successfully from database`
      );
      fetchDatabaseOrders();
    } catch (err: any) {
      console.error(err);
      alert(isRTL ? 'حدث خطأ أثناء محاولة حذف السجل ومزامنة التغييرات' : 'System error during record removal');
    }
  };

  const handleInitiateDeleteRow = (orderId: string) => {
    const targetOrder = orders.find(o => o.id === orderId);
    setDeleteConfirmationState({
      isOpen: true,
      orderId,
      customerName: targetOrder?.customerName || '',
      orderDate: targetOrder?.date || '',
      totalPrice: targetOrder?.total_price || targetOrder?.price || ''
    });
  };

  // Update status directly in database
  const handleUpdateStatus = async (id: string, nextStatus: OrderStatus) => {
    try {
      const { error: updError } = await database
        .from('orders')
        .update({ status: nextStatus })
        .eq('id', id);

      if (updError) throw updError;
      
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status: nextStatus } : o));
      showCustomToast(
        isRTL
          ? `✓ تم تحديث حالة الطلب إلى "${statusLabels[nextStatus]?.ar || nextStatus}" بنجاح!`
          : `✓ Order status updated to "${nextStatus}" successfully!`
      );
      fetchDatabaseOrders();
    } catch (err: any) {
      console.error('Status edit error:', err);
    }
  };

  // WhatsApp quick-link formatter with Egyptian country code formatting (starts with 01 -> prepends 2)
  const getWhatsAppLink = (phone: string) => {
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('01')) {
      cleaned = '2' + cleaned;
    } else if (cleaned.startsWith('1') && cleaned.length === 10) {
      cleaned = '20' + cleaned;
    }
    const msg = `أهلاً يا فندم مع حضرتك متجر ${appName} 🌹 بنأكد على حضرتك شحن طلبك وهيتم التواصل معاك من خلال المندوب للاستلام.`;
    return `https://wa.me/${cleaned}?text=${encodeURIComponent(msg)}`;
  };

  // Bulk Status Update using Supabase .in() query filter
  const handleBulkStatusUpdate = async () => {
    if (selectedOrderIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const { error: updError } = await database
        .from('orders')
        .update({ status: bulkStatus })
        .in('id', selectedOrderIds);

      if (updError) throw updError;

      setOrders(prev => prev.map(o => selectedOrderIds.includes(o.id) ? { ...o, status: bulkStatus } : o));
      
      showCustomToast(
        isRTL
          ? `✓ تم تحديث حالة ${selectedOrderIds.length} طلبات إلى "${statusLabels[bulkStatus]?.ar || bulkStatus}" بنجاح!`
          : `✓ Updated status of ${selectedOrderIds.length} orders to "${bulkStatus}" successfully!`
      );
      
      setSelectedOrderIds([]); // Clean selection check
      fetchDatabaseOrders();
    } catch (err: any) {
      console.error('Bulk update error:', err);
      showCustomToast(
        isRTL
          ? `❌ فشل التحديث الجماعي: ${err.message}`
          : `❌ Bulk update failed: ${err.message}`
      );
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Update marketing classification directly in database
  const handleUpdateMarketingSegment = async (id: string, nextSegment: string) => {
    try {
      const { error: updError } = await database
        .from('orders')
        .update({ customer_type: nextSegment })
        .eq('id', id);

      if (updError) throw updError;

      setOrders(prev => prev.map(o => o.id === id ? { ...o, marketingSegment: nextSegment } : o));
      showCustomToast(
        isRTL
          ? `✓ تم تحديث تصنيف العميل التسويقي إلى "${marketingSegmentLabels[nextSegment]?.ar || nextSegment}" بنجاح!`
          : `✓ Marketing classification updated to "${nextSegment}" successfully!`
      );
      fetchDatabaseOrders();
    } catch (err: any) {
      console.error('Marketing segment edit error:', err);
    }
  };

  // Update customer source directly in database
  const handleUpdateCustomerSource = async (id: string, nextSource: string) => {
    try {
      const { error: updError } = await database
        .from('orders')
        .update({ visit_source: nextSource })
        .eq('id', id);

      if (updError) throw updError;

      setOrders(prev => prev.map(o => o.id === id ? { ...o, customerSource: nextSource } : o));
      showCustomToast(
        isRTL
          ? `✓ تم تحديث مصدر العميل إلى "${customerSourceLabels[nextSource]?.ar || nextSource}" بنجاح!`
          : `✓ Customer source updated to "${nextSource}" successfully!`
      );
      fetchDatabaseOrders();
    } catch (err: any) {
      console.error('Customer source edit error:', err);
    }
  };

  // Stats Counters from the real database orders list
  const totalCount = orders.length;
  const completedCount = orders.filter(o => o.status === 'delivered').length;
  const newCount = orders.filter(o => o.status === 'new').length;
  
  // Total sales: sum total_price of all orders whose status is 'delivered' (تم التسليم)
  const totalPrice = orders
    .filter(o => o.status === 'delivered')
    .reduce((sum, o) => sum + (o.total_price || o.price || 0), 0);
    
  const avgPrice = completedCount > 0 ? Math.round(totalPrice / completedCount) : 0;

  // Real-time unique customer count based on robust grouping/deduplication logic (no duplication)
  const uniqueCustomerKeys = new Set(
    orders.map(order => {
      const trimmedPhone = order.phone ? order.phone.trim() : '';
      const isPlaceholderPhone = !trimmedPhone || 
                                 trimmedPhone.length < 7 ||
                                 /^[^\d\+\u0660-\u0669]+$/.test(trimmedPhone) ||
                                 trimmedPhone === 'غير متوفر' || 
                                 trimmedPhone === 'غير مسجل' || 
                                 trimmedPhone === '-' ||
                                 trimmedPhone === '.' ||
                                 trimmedPhone === '0' ||
                                 trimmedPhone.toLowerCase() === 'n/a' ||
                                 trimmedPhone.toLowerCase() === 'unknown' ||
                                 trimmedPhone.toLowerCase() === 'null' ||
                                 trimmedPhone.includes('لا يوجد') ||
                                 trimmedPhone.includes('بدون');
      
      const trimmedName = order.customerName ? order.customerName.trim() : '';
      const isPlaceholderName = !trimmedName ||
                                trimmedName.length < 2 ||
                                trimmedName === 'عميل السحابة' ||
                                trimmedName === 'Active Client' ||
                                trimmedName === 'عميل نشط' ||
                                trimmedName === 'غير متوفر' ||
                                trimmedName === 'غير مسجل' ||
                                trimmedName === 'لا يوجد' ||
                                trimmedName === 'بدون اسم' ||
                                trimmedName === '-' ||
                                trimmedName === '.' ||
                                trimmedName.toLowerCase() === 'unknown' ||
                                trimmedName.toLowerCase() === 'null' ||
                                trimmedName.includes('عميل') ||
                                trimmedName.includes('زائر') ||
                                trimmedName.includes('مجهول');

      if (!isPlaceholderName) {
        return `name-${trimmedName.toLowerCase()}`;
      } else if (!isPlaceholderPhone) {
        return `phone-${trimmedPhone}`;
      } else {
        return `order-${order.id}`;
      }
    })
  );
  const totalCustomersCount = uniqueCustomerKeys.size;

  // Real-time daily orders placed today based on the entire database
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const startOfToday = todayMidnight.getTime();
  const dailyOrdersCount = orders.filter(o => {
    const orderDate = new Date(o.rawDate || o.date);
    return !isNaN(orderDate.getTime()) && orderDate.getTime() >= startOfToday;
  }).length;

  // Task 1: Analyze Supabase orders to compute the custom Audience Segments (الكروت العلوية) using customerAnalytics
  const audienceSegmentStats = useMemo(() => {
    const clientsList = Object.values(customerAnalytics);
    
    // VIP: Order Count > 2 OR Total Spent > 1000 EGP
    const vipCount = clientsList.filter(c => c.orderCount > 2 || c.totalSpent > 1000).length;
    
    // Needs Recovery (بحاجة للاستعادة): Last order > 30 days ago
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const nowTime = Date.now();
    const restoreCount = clientsList.filter(c => (nowTime - c.lastOrderTime) > thirtyDaysMs).length;
    
    // Return Rate: percentage of returned status orders from total orders
    const returnedOrdersCount = orders.filter(o => o.status === 'returned').length;
    const returnRate = orders.length > 0 ? ((returnedOrdersCount / orders.length) * 100).toFixed(1) : '0';
    
    return {
      vipCount,
      restoreCount,
      returnRate
    };
  }, [customerAnalytics, orders]);

  return (
    <div className="space-y-6 text-start">
      
      {/* 1. Database Status Banner */}
      <div className="flex flex-col gap-4 rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 md:flex-row md:items-center md:justify-between">
        
        {/* Title and Active indicator signal */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <Database className="h-6 w-6 text-emerald-500" />
          </div>
          <div className="text-start">
            <div className="flex items-center gap-2">
              <h2 className="font-sans text-lg font-bold text-gray-900 dark:text-white">
                {isRTL ? 'إدارة الطلبات والعملاء' : 'Live Cloud Database Manager'}
              </h2>
            </div>
            <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500">
              {isRTL 
                ? 'عرض وإدارة الطلبات والعملاء وتصنيفها التسويقي' 
                : 'View and manage orders, acquisition channels, and marketing segments registered on the cloud database.'}
            </p>
          </div>
        </div>

        {/* Top Control Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportToCSV}
            className="rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border border-indigo-200/20 dark:border-indigo-800/10 px-4 py-2.5 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
            title={isRTL ? 'تصدير البيانات والنسخة الاحتياطية كملف CSV' : 'Export current statistics and database reports to CSV'}
          >
            <Download className="h-3.5 w-3.5 text-indigo-650 dark:text-indigo-400" />
            <span>{isRTL ? 'تصدير التقارير (CSV)' : 'Export CSV Backup'}</span>
          </button>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className={`rounded-xl px-4 py-2.5 text-xs font-bold transition duration-200 flex items-center gap-1.5 cursor-pointer border whitespace-nowrap shadow-sm
              ${isAdding 
                ? 'bg-rose-600 hover:bg-rose-700 border-transparent text-white' 
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent hover:scale-[1.02] active:scale-95'}`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>{isRTL ? 'إضافة طلب جديد' : 'Add New Order'}</span>
          </button>
        </div>
      </div>

      {/* Manual Add Order Form */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={handleInsertOrder} className="rounded-3xl bg-white dark:bg-[#111625] p-6 sm:p-8 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
              <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800/40 pb-3">
                <PlusCircle className="h-5 w-5 text-emerald-500" />
                <h3 className="font-sans text-sm font-black text-gray-900 dark:text-white">
                  {isRTL ? 'إدراج طلب حقيقي في قاعدة البيانات تلقائياً' : 'Add New Active Order in Cloud Connection'}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Customer name */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'اسم العميل' : 'Customer Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder={isRTL ? 'محمد سليمان' : 'e.g. Mohammed Soliman'}
                  />
                </div>

                {/* Telephone */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'رقم الهاتف' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="01012345678"
                  />
                </div>

                {/* Product key */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'اختر المنتج من المخزن' : 'Select Product from Stock'}
                  </label>
                  <select
                    value={formData.product}
                    onChange={(e) => {
                      const selectedProdName = e.target.value;
                      const selectedProd = products.find(p => p.name === selectedProdName);
                      if (selectedProd) {
                        const priceVal = selectedProd.retailPrice || selectedProd.price || 0;
                        const qty = Number(formData.quantity) || 1;
                        const ship = Number(formData.shippingCost) || 0;
                        const subtot = priceVal * qty;
                        const tot = subtot + ship;
                        
                        setFormData({
                          ...formData,
                          product: selectedProdName,
                          price: String(priceVal),
                          subtotal: String(subtot),
                          totalPrice: String(tot)
                        });
                      } else {
                        setFormData({
                          ...formData,
                          product: selectedProdName
                        });
                      }
                    }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-250 bg-white"
                  >
                    {products && products.length > 0 ? (
                      products.map(p => (
                        <option key={p.id} value={p.name}>
                          {p.name} ({isRTL ? 'المخزون:' : 'Stock:'} {p.stock} | {p.retailPrice || p.price} {isRTL ? 'ج.م' : 'EGP'})
                        </option>
                      ))
                    ) : (
                      <option value="">{isRTL ? 'لا توجد منتجات بالمخزن' : 'No products in stock'}</option>
                    )}
                  </select>
                </div>

                {/* Value / price */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'قيمة الطلب مبيعات' : 'Order Sales Value'}
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.price}
                    onChange={(e) => {
                      const priceVal = Number(e.target.value) || 0;
                      const qtyVal = Number(formData.quantity) || 1;
                      const ship = Number(formData.shippingCost) || 0;
                      const subtot = priceVal * qtyVal;
                      const tot = subtot + ship;
                      setFormData({ 
                        ...formData, 
                        price: e.target.value,
                        subtotal: String(subtot),
                        totalPrice: String(tot)
                      });
                    }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="35000"
                  />
                </div>

                {/* Quantity */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'الكمية (quantity)' : 'Quantity'}
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.quantity}
                    onChange={(e) => {
                      const qtyVal = Number(e.target.value) || 1;
                      const priceVal = Number(formData.price) || 0;
                      const ship = Number(formData.shippingCost) || 0;
                      const subtot = priceVal * qtyVal;
                      const tot = subtot + ship;
                      setFormData({ 
                        ...formData, 
                        quantity: e.target.value,
                        subtotal: String(subtot),
                        totalPrice: String(tot)
                      });
                    }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="1"
                    min="1"
                  />
                </div>

                {/* Province destination */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'المحافظة / المدينة' : 'Province / Area'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.province}
                    onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder={isRTL ? 'القاهرة' : 'e.g. Cairo'}
                  />
                </div>

                {/* Order Status selector */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'حالة الطلب الأولى' : 'Initial Order Status'}
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as OrderStatus })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(statusLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {isRTL ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Marketing Segment classification */}
                <div className="space-y-1 md:col-span-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'تصنيف العميل التسويقي' : 'Customer Marketing Classification'}
                  </label>
                  <select
                    value={formData.marketingSegment}
                    onChange={(e) => setFormData({ ...formData, marketingSegment: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(marketingSegmentLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {isRTL ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Customer Acquisition Source */}
                <div className="space-y-1 md:col-span-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'مصدر العميل' : 'Customer Acquisition Source'}
                  </label>
                  <select
                    value={formData.customerSource}
                    onChange={(e) => setFormData({ ...formData, customerSource: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-750 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200 bg-white"
                  >
                    {Object.entries(customerSourceLabels).map(([key, value]) => (
                      <option key={key} value={key}>
                        {value.icon} {isRTL ? value.ar : value.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Shipping cost */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'تكلفة الشحن (shipping_cost)' : 'Shipping Cost'}
                  </label>
                  <input
                    type="number"
                    value={formData.shippingCost}
                    onChange={(e) => {
                      const shipVal = Number(e.target.value) || 0;
                      const subtotVal = Number(formData.subtotal) || 0;
                      const tot = subtotVal + shipVal;
                      setFormData({ 
                        ...formData, 
                        shippingCost: e.target.value,
                        totalPrice: String(tot)
                      });
                    }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="0"
                  />
                </div>

                {/* Subtotal */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'المجموع الفرعي (subtotal)' : 'Subtotal'}
                  </label>
                  <input
                    type="number"
                    value={formData.subtotal}
                    onChange={(e) => {
                      const subtotVal = Number(e.target.value) || 0;
                      const shipVal = Number(formData.shippingCost) || 0;
                      const tot = subtotVal + shipVal;
                      setFormData({ 
                        ...formData, 
                        subtotal: e.target.value,
                        totalPrice: String(tot)
                      });
                    }}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="0"
                  />
                </div>

                {/* Total Price */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'السعر الكلي (total_price)' : 'Total Price'}
                  </label>
                  <input
                    type="number"
                    value={formData.totalPrice}
                    onChange={(e) => setFormData({ ...formData, totalPrice: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder="0"
                  />
                </div>

                {/* Order Summary */}
                <div className="space-y-1 md:col-span-2">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'ملخص الطلب (order_summary)' : 'Order Summary'}
                  </label>
                  <input
                    type="text"
                    value={formData.orderSummary}
                    onChange={(e) => setFormData({ ...formData, orderSummary: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder={isRTL ? 'مثال: عرض مخصص مع شحن مجاني للموبايل' : 'e.g. Customized order bundle details'}
                  />
                </div>

                {/* Items JSON */}
                <div className="space-y-1 md:col-span-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    {isRTL ? 'المنتجات والكميات بالتفصيل (order_items_json)' : 'Order Items Array JSON'}
                  </label>
                  <textarea
                    rows={1}
                    value={formData.orderItemsJson}
                    onChange={(e) => setFormData({ ...formData, orderItemsJson: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 font-mono text-[10px] text-gray-700 focus:border-emerald-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    placeholder='[{"name":"iPhone 16","qty":1,"price":35000}]'
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800/40">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 dark:bg-gray-900 dark:hover:bg-gray-800 dark:text-gray-400 px-4 py-2.5 text-xs font-bold transition duration-200 cursor-pointer"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs font-bold transition duration-200 shadow-lg shadow-emerald-500/10 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{isRTL ? 'تأكيد الحفظ وإضافة الطلب' : 'Confirm & Save'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Live Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Sales (Delivered orders prices sum) */}
        <div className="rounded-3xl bg-emerald-50 dark:bg-emerald-950/25 p-4 shadow-sm border border-emerald-300 dark:border-emerald-800/60 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            {renderCardTitle('volume', 'اجمالى المبيعات', 'Total Sales', 'text-emerald-800 dark:text-emerald-400')}
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="font-sans text-xl md:text-2xl font-black text-gray-955 dark:text-white leading-none">
              {totalPrice.toLocaleString()} <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">{isRTL ? 'ج.م' : 'EGP'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              <span>{isRTL ? 'قيمة الطلبات المسلّمة الحية' : 'Delivered sales values'}</span>
            </div>
          </div>
        </div>

        {/* Total Orders counter */}
        <div className="rounded-3xl bg-blue-50 dark:bg-blue-950/25 p-4 shadow-sm border border-blue-300 dark:border-blue-800/60 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            {renderCardTitle('active', 'اجمالى الطلبات الجديدة', 'Total New Orders', 'text-blue-800 dark:text-blue-450')}
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-450 shrink-0">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="font-sans text-xl md:text-2xl font-black text-gray-955 dark:text-white leading-none">
              {newCount} <span className="text-xs text-gray-500 dark:text-gray-400 font-bold">{isRTL ? 'طلب' : 'orders'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Wifi className="h-3.5 w-3.5 text-blue-500" />
              <span>{isRTL ? 'طلبات قيد المعالجة السريعة' : 'Orders pending dispatch'}</span>
            </div>
          </div>
        </div>

        {/* Delivered order rows */}
        <div className="rounded-3xl bg-teal-50 dark:bg-teal-950/25 p-4 shadow-sm border border-teal-300 dark:border-teal-800/60 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            {renderCardTitle('completed', 'طلبات مكتملة', 'Completed (Delivered)', 'text-teal-800 dark:text-teal-400')}
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="font-sans text-xl md:text-2xl font-black text-gray-955 dark:text-white leading-none">
              {completedCount} <span className="text-xs text-gray-500 dark:text-gray-400 font-bold">{isRTL ? 'طلب' : 'orders'}</span>
            </div>
            <div className="mt-2 text-[10px] text-teal-600 dark:text-teal-400 flex items-center gap-1 font-sans font-bold">
              <span>{totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0}%</span>
              <span className="text-gray-500 dark:text-gray-400 font-normal">{isRTL ? 'معدل التوصيل الفعلي' : 'Success delivery rate'}</span>
            </div>
          </div>
        </div>

        {/* Number of active clients (Total Customers in any state) */}
        <div className="rounded-3xl bg-amber-50 dark:bg-amber-950/20 p-4 shadow-sm border border-amber-300 dark:border-amber-800/65 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            {renderCardTitle('avg_basket', 'عدد العملاء', 'Total Customers', 'text-amber-800 dark:text-amber-450')}
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-450 shrink-0">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="font-sans text-xl md:text-2xl font-black text-gray-955 dark:text-white leading-none">
              {totalCustomersCount.toLocaleString()} <span className="text-xs text-gray-500 dark:text-gray-400 font-bold">{isRTL ? 'عميل' : 'clients'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Database className="h-3.5 w-3.5 text-amber-500" />
              <span>{isRTL ? 'إجمالي العملاء بالقاعدة' : 'Total customer ledger'}</span>
            </div>
          </div>
        </div>

        {/* Daily orders placed today */}
        <div className="rounded-3xl bg-purple-50 dark:bg-purple-950/20 p-4 shadow-sm border border-purple-300 dark:border-purple-800/65 text-start flex flex-col justify-between">
          <div className="flex items-center justify-between">
            {renderCardTitle('daily_orders', 'اجمالى الطلبات اليومية', 'Daily Orders', 'text-purple-800 dark:text-purple-400')}
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-450 shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="font-sans text-xl md:text-2xl font-black text-gray-955 dark:text-white leading-none">
              {dailyOrdersCount.toLocaleString()} <span className="text-xs text-purple-600 dark:text-purple-400 font-bold">{isRTL ? 'طلب اليوم' : 'today'}</span>
            </div>
            <div className="mt-2 text-[10px] text-gray-400 flex items-center gap-1 font-sans">
              <Clock className="h-3.5 w-3.5 text-purple-500" />
              <span>{isRTL ? 'مسجلة خلال آخر 24 ساعة' : 'Registered past 24h'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Target Audience Segment Cards */}
      <div className="space-y-3 mt-4">
        <h3 className="font-sans text-xs font-bold text-gray-550 dark:text-gray-400 uppercase tracking-widest flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
          <span>{isRTL ? `شرائح الجمهور المستهدفة لـ "${appName}" (اضغط للفلترة) 🎯` : `"${appName}" Target Audience Analytics (Click to filter) 🎯`}</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* VIP Segment Card */}
          <button
            type="button"
            onClick={() => setActiveSegmentFilter(prev => prev === 'VIP' ? 'all' : 'VIP')}
            className={`rounded-3xl p-4.5 shadow-sm text-start flex flex-col justify-between hover:scale-[1.015] transition-all duration-200 cursor-pointer w-full focus:outline-none ${
              activeSegmentFilter === 'VIP'
                ? 'bg-rose-100/90 dark:bg-rose-950/30 border-2 border-rose-500 text-rose-950 dark:text-rose-100 ring-4 ring-rose-500/20 shadow-md'
                : 'bg-rose-50/70 dark:bg-rose-950/15 border border-rose-200/80 dark:border-rose-900/40'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div>
                <span className="font-sans text-[11px] font-bold text-rose-800 dark:text-rose-450 uppercase tracking-wider block">
                  {isRTL ? 'العملاء VIP 👑' : 'VIP Customers 👑'}
                </span>
                <span className="text-[10px] text-gray-400 mt-1 block">
                  {isRTL ? 'اشتروا > مرتين أو المجموع > 1000 ج.م' : 'Orders > 2 or spent > 1,000 EGP'}
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-450 shrink-0">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-sans text-2xl md:text-3xl font-black text-rose-900 dark:text-rose-400 leading-none">
                {audienceSegmentStats.vipCount} <span className="text-xs text-rose-600 dark:text-rose-500 font-bold">{isRTL ? 'عميل' : 'clients'}</span>
              </div>
              {activeSegmentFilter === 'VIP' && (
                <span className="text-[9px] text-rose-600 dark:text-rose-450 font-bold mt-1 block">
                  {isRTL ? '💡 تم تطبيق الفلتر (اضغط للإلغاء)' : '💡 Filter Active (Click to cancel)'}
                </span>
              )}
            </div>
          </button>

          {/* Needs Recovery Card */}
          <button
            type="button"
            onClick={() => setActiveSegmentFilter(prev => prev === 'recovery' ? 'all' : 'recovery')}
            className={`rounded-3xl p-4.5 shadow-sm text-start flex flex-col justify-between hover:scale-[1.015] transition-all duration-200 cursor-pointer w-full focus:outline-none ${
              activeSegmentFilter === 'recovery'
                ? 'bg-amber-100/95 dark:bg-amber-950/25 border-2 border-amber-500 text-amber-950 dark:text-amber-100 ring-4 ring-amber-500/20 shadow-md'
                : 'bg-amber-50/60 dark:bg-amber-950/15 border border-amber-200/80 dark:border-amber-900/40'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div>
                <span className="font-sans text-[11px] font-bold text-amber-800 dark:text-amber-450 uppercase tracking-wider block">
                  {isRTL ? 'عملاء بحاجة للاستعادة 💤' : 'Customers Needing Recovery 💤'}
                </span>
                <span className="text-[10px] text-gray-400 mt-1 block">
                  {isRTL ? 'مضى أكثر من 30 يوم دون طلب جديد' : 'No order placed in past 30 days'}
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-450 shrink-0">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-sans text-2xl md:text-3xl font-black text-amber-900 dark:text-amber-400 leading-none">
                {audienceSegmentStats.restoreCount} <span className="text-xs text-amber-600 dark:text-amber-500 font-bold">{isRTL ? 'عميل' : 'clients'}</span>
              </div>
              {activeSegmentFilter === 'recovery' && (
                <span className="text-[9px] text-amber-600 dark:text-amber-455 font-bold mt-1 block">
                  {isRTL ? '💡 تم تطبيق الفلتر (اضغط للإلغاء)' : '💡 Filter Active (Click to cancel)'}
                </span>
              )}
            </div>
          </button>

          {/* Return Rate Card */}
          <button
            type="button"
            onClick={() => setStatusFilter(prev => prev === 'returned' ? 'all' : 'returned')}
            className={`rounded-3xl p-4.5 shadow-sm text-start flex flex-col justify-between hover:scale-[1.015] transition-all duration-200 cursor-pointer w-full focus:outline-none ${
              statusFilter === 'returned'
                ? 'bg-violet-100/90 dark:bg-violet-950/30 border-2 border-violet-500 text-violet-950 dark:text-violet-100 ring-4 ring-violet-500/20 shadow-md'
                : 'bg-violet-50/70 dark:bg-violet-950/15 border border-violet-200/80 dark:border-violet-900/40'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div>
                <span className="font-sans text-[11px] font-bold text-violet-800 dark:text-violet-450 uppercase tracking-wider block">
                  {isRTL ? 'معدل الارتجاع (Return Rate) 📉' : 'Return Rate 📉'}
                </span>
                <span className="text-[10px] text-gray-400 mt-1 block">
                  {isRTL ? 'نسبة الشحنات المرتجعة للكل' : 'Returned orders out of total (%)'}
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-450 shrink-0">
                <TrendingDown className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-sans text-2xl md:text-3xl font-black text-violet-900 dark:text-violet-455 leading-none">
                {audienceSegmentStats.returnRate}%
              </div>
              {statusFilter === 'returned' && (
                <span className="text-[9px] text-violet-600 dark:text-violet-450 font-bold mt-1 block">
                  {isRTL ? '💡 تم تطبيق فلتر المرتجعات (اضغط للإلغاء)' : '💡 Return Filter Active (Click to cancel)'}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* 5. Main Filter table grid */}
      <div className="rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-indigo-100/60 dark:border-[#1e293b]/50 space-y-5 text-start">
        
        {/* Search controls */}
        <div className="space-y-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1 w-full">
              {/* Search Input */}
              <div className="relative flex-1">
                <span className={`absolute inset-y-0 ${isRTL ? 'right-3.5 pr-1.5' : 'left-3.5 pl-1.5'} flex items-center text-gray-400`}>
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 text-xs text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 ${isRTL ? 'pl-4 pr-11 text-right' : 'pr-4 pl-11 text-left'}`}
                  placeholder={isRTL ? 'ابحث بالاسم، الهاتف...' : 'Search customer name, phone...'}
                />
              </div>

              {/* Status Filter Dropdown */}
              <div className="relative">
                <span className={`absolute inset-y-0 ${isRTL ? 'left-3 pl-2' : 'right-3 pr-2'} flex items-center pointer-events-none text-gray-400`}>
                  <Filter className="h-3.5 w-3.5 text-indigo-500" />
                </span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={`w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-bold text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 appearance-none cursor-pointer ${isRTL ? 'pl-9 pr-4 text-right' : 'pr-9 pl-4 text-left'}`}
                >
                  <option value="all">{isRTL ? 'كافة حالات الشحنة 🌐' : 'All Order Statuses 🌐'}</option>
                  <option value="new">{isRTL ? 'طلب جديد 🆕' : 'New Order 🆕'}</option>
                  <option value="confirmed">{isRTL ? 'طلب مؤكد ✅' : 'Confirmed Order ✅'}</option>
                  <option value="shipped">{isRTL ? 'جاري الشحن 🚚' : 'Shipped 🚚'}</option>
                  <option value="delivered">{isRTL ? 'طلبات مكتملة 🏁' : 'Completed (Delivered) 🏁'}</option>
                  <option value="pending">{isRTL ? 'قيد الانتظار (معلقة) ⏳' : 'Pending ⏳'}</option>
                  <option value="cancelled">{isRTL ? 'طلب ملغي ❌' : 'Cancelled ❌'}</option>
                </select>
              </div>

              {/* Rule 2: Governorate Filter Dropdown */}
              <div className="relative">
                <span className={`absolute inset-y-0 ${isRTL ? 'left-3 pl-2' : 'right-3 pr-2'} flex items-center pointer-events-none text-gray-400`}>
                  <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                </span>
                <select
                  value={governorateFilter}
                  onChange={(e) => setGovernorateFilter(e.target.value)}
                  className={`w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-bold text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 appearance-none cursor-pointer ${isRTL ? 'pl-9 pr-4 text-right' : 'pr-9 pl-4 text-left'}`}
                >
                  <option value="all">{isRTL ? 'جميع المحافظات 🗺️' : 'All Governorates 🗺️'}</option>
                  {availableGovernorates.map(gov => (
                    <option key={gov} value={gov}>{gov}</option>
                  ))}
                </select>
              </div>

              {/* Rule 4: Product Filter Dropdown */}
              <div className="relative">
                <span className={`absolute inset-y-0 ${isRTL ? 'left-3 pl-2' : 'right-3 pr-2'} flex items-center pointer-events-none text-gray-400`}>
                  <Package className="h-3.5 w-3.5 text-indigo-500" />
                </span>
                <select
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  className={`w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-bold text-gray-700 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 appearance-none cursor-pointer ${isRTL ? 'pl-9 pr-4 text-right' : 'pr-9 pl-4 text-left'}`}
                >
                  <option value="all">{isRTL ? 'كافة المنتجات 🛍️' : 'All Products 🛍️'}</option>
                  {availableProducts.map(prod => (
                    <option key={prod} value={prod}>{prod}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick status filter badges */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-505 dark:text-zinc-400">
                <span className="inline-block text-xs">🚀</span>
                <span>{isRTL ? 'وصول سريع:' : 'Quick Access:'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'new', 'confirmed', 'shipped', 'delivered'].map((status) => {
                  const active = statusFilter === status;
                  let label = isRTL ? 'الكل' : 'All';
                  
                  if (status === 'new') {
                    label = isRTL ? 'جديد 🆕' : 'New 🆕';
                  } else if (status === 'confirmed') {
                    label = isRTL ? 'مؤكد ✅' : 'Confirmed ✅';
                  } else if (status === 'shipped') {
                    label = isRTL ? 'مشحون 🚚' : 'Shipped 🚚';
                  } else if (status === 'delivered') {
                    label = isRTL ? 'مكتملة 🏁' : 'Completed 🏁';
                  }
                  
                  let activeClass = 'bg-indigo-600 text-white shadow-md';
                  if (status === 'all') {
                    activeClass = 'bg-slate-700 text-white shadow-md';
                  } else if (status === 'new') {
                    activeClass = 'bg-blue-600 text-white shadow-md';
                  } else if (status === 'confirmed') {
                    activeClass = 'bg-amber-600 text-white shadow-md';
                  } else if (status === 'shipped') {
                    activeClass = 'bg-indigo-600 text-white shadow-md';
                  } else if (status === 'delivered') {
                    activeClass = 'bg-teal-600 text-white shadow-md';
                  }

                  return (
                    <button
                      key={status}
                      onClick={() => setStatusFilter(status)}
                      className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition duration-200 cursor-pointer
                        ${active 
                          ? activeClass 
                          : 'bg-gray-100/80 hover:bg-gray-200 text-gray-600 dark:bg-gray-950/80 dark:text-gray-400 dark:hover:bg-gray-900 border border-gray-200/5'}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Date Dynamic Filters Row */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-gray-100/50 dark:border-zinc-800/40">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-505 dark:text-zinc-400">
              <Calendar className="h-3.5 w-3.5 text-indigo-500" />
              <span>{isRTL ? 'فلترة حسب التاريخ:' : 'Date Filter:'}</span>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'all', ar: 'كل الأوقات 🌐', en: 'All Time 🌐' },
                { key: 'today', ar: 'اليوم 📅', en: 'Today 📅' },
                { key: 'yesterday', ar: 'أمس 🗓️', en: 'Yesterday 🗓️' },
                { key: 'week', ar: 'آخر 7 أيام ⏳', en: 'Last 7 Days ⏳' },
                { key: 'month', ar: 'هذا الشهر 📊', en: 'This Month 📊' },
                { key: 'custom', ar: 'تاريخ مخصص 🧪', en: 'Custom Date 🧪' }
              ].map((df) => {
                const active = dateFilter === df.key;
                return (
                  <button
                    key={df.key}
                    onClick={() => setDateFilter(df.key)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition duration-200 cursor-pointer
                      ${active 
                        ? 'bg-indigo-600 text-white shadow-md' 
                        : 'bg-gray-100/80 hover:bg-gray-200 text-gray-650 dark:bg-gray-950/80 dark:text-gray-400 dark:hover:bg-gray-900 border border-gray-200/5'}`}
                  >
                    {isRTL ? df.ar : df.en}
                  </button>
                );
              })}

              {/* Specific custom date picker field */}
              {dateFilter === 'custom' && (
                <div className="flex items-center gap-1.5 animate-fadeIn">
                  <input
                    type="date"
                    value={customDateValue}
                    onChange={(e) => setCustomDateValue(e.target.value)}
                    className="rounded-xl border border-gray-200/80 bg-gray-50 dark:border-zinc-805 dark:bg-gray-950 dark:text-white px-2.5 py-1.5 text-[11px] outline-none text-gray-850 focus:border-indigo-500"
                  />
                  {customDateValue && (
                    <button
                      onClick={() => setCustomDateValue('')}
                      className="rounded-lg bg-gray-100 dark:bg-zinc-800/80 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-white text-[10px] font-mono"
                      title={isRTL ? "مسح التاريخ" : "Clear Date"}
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}

              {/* Summary Counter badge */}
              <div className={`mr-auto text-[10px] font-bold px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-500/15`}>
                {isRTL 
                  ? `تم العثور على ${sortedOrders.length} طلب مطابق` 
                  : `Found ${sortedOrders.length} matches`}
              </div>
            </div>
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
            <p className="text-center font-sans text-xs text-emerald-600 dark:text-emerald-400 font-bold animate-pulse">
              {isRTL ? '⚡ جاري فحص ومزامنة البيانات السحابية الحية...' : '⚡ Re-indexing direct cloud values...'}
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/15 bg-rose-500/5 p-6 text-start space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-rose-500" />
              <h4 className="font-sans text-sm font-bold text-rose-600 dark:text-rose-400">
                {isRTL ? 'إعداد هيكلة جدول الطلبات السحابي' : 'Database Setup Configuration Setup Necessary'}
              </h4>
            </div>
            
            <p className="font-sans text-xs text-gray-500 leading-relaxed max-w-2xl">
              {isRTL
                ? `تعد هذه المنظومة مهيأة تماماً للعمل، والاستثناء الحالي: "${error}". إذا أردت تفعيل هيكلة الجدول وإشعارات الأمان وبث التحديثات، قم بتشغيل مقطع الكود التالي في لوحة تحكم قاعدة البيانات.`
                : `System error details: "${error}". Please execute the database schema builder SQL script below inside your database control panel to build the layout.`}
            </p>

            {/* SQL Copy Container */}
            <div className="rounded-xl bg-gray-950 p-4 border border-gray-800 text-left font-mono text-[10.5px] text-gray-400 relative overflow-hidden">
              <div className="absolute top-2 right-2 z-10">
                <button
                  onClick={handleCopySql}
                  type="button"
                  className="rounded-lg bg-gray-800 hover:bg-gray-750 px-3 py-1.5 text-[10px] text-white font-bold transition duration-250 cursor-pointer"
                >
                  {copiedSql ? (isRTL ? 'تم النسخ! ✓' : 'Copied! ✓') : (isRTL ? 'نسخ كود SQL' : 'Copy SQL')}
                </button>
              </div>
              <pre className="overflow-x-auto whitespace-pre pr-20">{sqlCode}</pre>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button 
                onClick={() => fetchDatabaseOrders()}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition duration-200 cursor-pointer"
              >
                {isRTL ? 'إعادة المحاولة الآن' : 'Retry Connection'}
              </button>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 border border-dashed border-gray-200 p-8 text-start dark:bg-[#0e121e]/45 dark:border-gray-800 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-emerald-500" />
              <h4 className="font-sans text-sm font-bold text-gray-700 dark:text-gray-300">
                {isRTL ? 'قائمة الطلبات المباشرة فارغة حالياً' : 'No Direct Requests Logged Yet'}
              </h4>
            </div>
            
            <p className="font-sans text-xs text-gray-500 leading-relaxed max-w-2xl">
              {isRTL
                ? 'تم الاتصال بالخادم السحابي بنجاح وتأمين قنوات الاتصال، ولكن جدول orders لا يحتوي على أي صفوف حالياً.'
                : 'Connection successful but the live table has no active records currently.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Bulk Update Controls Bar (appears only when raw select occurs) */}
            <AnimatePresence>
              {selectedOrderIds.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white shrink-0">
                      {selectedOrderIds.length}
                    </span>
                    <span className="font-sans text-xs font-bold text-indigo-900 dark:text-indigo-200">
                      {isRTL ? 'طلبات تم اختيارها للمزامنة الجماعية' : 'orders selected for bulk actions'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <select
                      value={bulkStatus}
                      onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
                      className="flex-1 sm:flex-initial rounded-xl bg-white dark:bg-gray-950 border border-indigo-300 dark:border-zinc-800 text-xs px-3.5 py-1.5 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 text-gray-800 dark:text-gray-150 font-bold outline-none cursor-pointer"
                    >
                      {Object.entries(statusLabels).map(([key, label]) => (
                        <option key={key} value={key} className="font-bold">
                          {isRTL ? label.ar : label.en}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={handleBulkStatusUpdate}
                      disabled={isBulkUpdating}
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-xs font-black text-white shadow-md hover:shadow-lg transition-all duration-155 cursor-pointer flex items-center gap-1.5 shrink-0"
                    >
                      {isBulkUpdating ? (
                        <>
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          <span>{isRTL ? 'جاري التحديث...' : 'Updating...'}</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{isRTL ? 'تحديث جماعي' : 'Bulk Update'}</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => setSelectedOrderIds([])}
                      className="px-3 py-1.5 rounded-xl bg-gray-200/80 hover:bg-gray-300 dark:bg-zinc-850 dark:hover:bg-zinc-800 text-xs text-gray-700 dark:text-gray-300 transition-all duration-155 cursor-pointer"
                    >
                      {isRTL ? 'إلغاء التحديد' : 'Cancel'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800 bg-slate-50/70 dark:bg-[#0c101d]/60 shadow-inner overflow-hidden">
              <table className="w-full min-w-[700px] border-collapse text-right select-none">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-gray-250 text-[11px] font-black text-gray-550 dark:bg-[#161d30] dark:border-zinc-800/80 dark:text-zinc-50">
                    {/* Multi select control checkbox column */}
                    <th className="py-3 px-4 text-center w-12">
                      <input 
                        type="checkbox"
                        checked={sortedOrders.length > 0 && selectedOrderIds.length === sortedOrders.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedOrderIds(sortedOrders.map(o => o.id));
                          } else {
                            setSelectedOrderIds([]);
                          }
                        }}
                        className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 cursor-pointer dark:bg-zinc-950 dark:border-zinc-850"
                      />
                    </th>
                    <th className="py-3 px-4 text-center w-12">{isRTL ? 'مسح' : 'Delete'}</th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('customerName')}>
                    <div className="flex items-center gap-1">
                      <span>{isRTL ? 'اسم العميل' : 'Customer Name'}</span>
                      <ArrowUpDown className="h-3 w-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-4">{isRTL ? 'رقم الهاتف' : 'Phone'}</th>
                  <th className="py-3 px-4">{isRTL ? 'المنتج' : 'Product'}</th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('price')}>
                    <div className="flex items-center gap-1">
                      <span>{isRTL ? 'السعر' : 'Price'}</span>
                      <ArrowUpDown className="h-3 w-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-4">{isRTL ? 'المحافظة' : 'Province'}</th>
                  <th className="py-3 px-4">{isRTL ? 'تصنيف العميل تسويقياً' : 'Marketing Segment'}</th>
                  <th className="py-3 px-4">{isRTL ? 'مصدر العميل' : 'Customer Source'}</th>
                  <th className="py-3 px-4 text-center">
                    <div className="inline-flex items-center gap-1.5 relative justify-center">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400 dark:text-indigo-300" />
                      <span>{isRTL ? 'حالة الطلب' : 'Order Status'}</span>
                      {orders.filter(o => o.status === 'new').length > 0 && (
                        <span className="absolute -top-2.5 -right-2.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[9px] font-black text-white shadow-sm ring-1 ring-white dark:ring-[#0c101d] animate-pulse">
                          {orders.filter(o => o.status === 'new').length}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="py-3 px-4 text-center">{isRTL ? 'الفاتورة' : 'Invoice'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/50 dark:divide-zinc-800/35 text-xs text-gray-700 dark:text-zinc-300">
                <AnimatePresence mode="popLayout">
                  {paginatedOrders.map((order) => {
                    const info = statusLabels[order.status] || statusLabels.new;
                    const segmentInfo = marketingSegmentLabels[order.marketingSegment || 'New'] || marketingSegmentLabels.New;
                    const sourceInfo = customerSourceLabels[order.customerSource || 'WhatsApp'] || customerSourceLabels.WhatsApp;
                    return (
                      <tr 
                        key={order.id} 
                        className="hover:bg-indigo-50/50 dark:hover:bg-[#1e2538]/50 odd:bg-white even:bg-slate-100/40 dark:odd:bg-[#111625]/70 dark:even:bg-[#0c101d]/75 transition duration-150 border-b border-gray-100/40 dark:border-zinc-800/10"
                      >
                      {/* Selection checkbox */}
                      <td className="py-3.5 px-4 text-center w-12">
                        <input 
                          type="checkbox"
                          checked={selectedOrderIds.includes(order.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOrderIds(prev => [...prev, order.id]);
                            } else {
                              setSelectedOrderIds(prev => prev.filter(id => id !== order.id));
                            }
                          }}
                          className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 cursor-pointer dark:bg-zinc-950 dark:border-zinc-850"
                        />
                      </td>

                      {/* Delete item directly */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => {
                            handleInitiateDeleteRow(order.id);
                          }}
                          className="rounded-xl hover:bg-rose-500/10 text-rose-500 p-1.5 transition duration-150 cursor-pointer mx-auto flex items-center justify-center border border-transparent hover:border-rose-500/20"
                          title={isRTL ? 'حذف السجل نهائياً' : 'Delete Record'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                      
                      {/* Client info name */}
                      <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                        {order.customerName}
                      </td>

                      {/* Phone values */}
                      <td className="py-3.5 px-4 font-mono text-gray-500 dark:text-zinc-350">
                        <div className="flex items-center gap-2">
                          <span>{order.phone}</span>
                          <a
                            href={getWhatsAppLink(order.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all duration-200"
                            title={isRTL ? 'إرسال رسالة واتساب' : 'Send WhatsApp Message'}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </td>

                      {/* Item/product key */}
                      <td className="py-3.5 px-4 font-medium text-gray-500 dark:text-zinc-300">
                        {order.product}
                      </td>

                      {/* Row pricing mapped value */}
                      <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-450">
                        {order.price.toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                      </td>

                      {/* Destination province */}
                      <td className="py-3.5 px-4 font-sans text-gray-400 dark:text-zinc-400">
                        {order.province}
                      </td>

                      {/* Marketing segment badge dropdown picker */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.marketingSegment || 'New'}
                          onChange={(e) => handleUpdateMarketingSegment(order.id, e.target.value)}
                          className={`rounded-xl px-2 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${segmentInfo.color} ${segmentInfo.bgColor}
                          `}
                        >
                          {Object.entries(marketingSegmentLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {isRTL ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Customer source badge dropdown picker */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.customerSource || 'WhatsApp'}
                          onChange={(e) => handleUpdateCustomerSource(order.id, e.target.value)}
                          className={`rounded-xl px-2 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${sourceInfo.color} ${sourceInfo.bgColor}
                          `}
                        >
                          {Object.entries(customerSourceLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {val.icon} {isRTL ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Status changer dropdown */}
                      <td className="py-3.5 px-4">
                        <select
                          value={order.status}
                          onChange={(e) => handleUpdateStatus(order.id, e.target.value as OrderStatus)}
                          className={`rounded-xl px-2.5 py-1 text-[10px] font-bold border transition duration-150 focus:outline-none dark:bg-[#151c2e] cursor-pointer
                            ${info.color} ${info.bgColor}
                          `}
                        >
                          {Object.entries(statusLabels).map(([key, val]) => (
                            <option key={key} value={key} className="text-gray-900 dark:text-white bg-white dark:bg-gray-950">
                              {isRTL ? val.ar : val.en}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Shipping label invoice trigger */}
                      <td className="py-3.5 px-4 text-center font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoiceOrder(order);
                            setIsInvoiceOpen(true);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 dark:text-indigo-400 transition-colors cursor-pointer"
                          title={isRTL ? "عرض وطباعة بوليصة الشحن" : "View & Print Shipping Invoice"}
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      </td>
                      </tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-slate-50/50 dark:bg-zinc-950/25 border-t border-gray-100 dark:border-zinc-800/80">
              {/* Page Info text */}
              <div className="text-xs font-bold text-gray-500 dark:text-zinc-400">
                {isRTL ? (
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
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Prev Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={safeCurrentPage === 1}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة السابقة" : "Previous Page"}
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
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة التالية" : "Next Page"}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
      
      {/* Shipping Invoice modal */}
      <ShippingInvoiceModal
        order={selectedInvoiceOrder}
        isOpen={isInvoiceOpen}
        onClose={() => {
          setSelectedInvoiceOrder(null);
          setIsInvoiceOpen(false);
        }}
        language={language}
        allOrders={orders}
      />

      {/* Confirmation Delete Modal */}
      {deleteConfirmationState && deleteConfirmationState.isOpen && (
        <ConfirmDeleteModal
          isOpen={deleteConfirmationState.isOpen}
          onClose={() => setDeleteConfirmationState(null)}
          onConfirm={() => handleDeleteRow(deleteConfirmationState.orderId)}
          language={language}
          orderId={deleteConfirmationState.orderId}
          customerName={deleteConfirmationState.customerName}
          orderDate={deleteConfirmationState.orderDate}
          totalPrice={deleteConfirmationState.totalPrice}
        />
      )}
    </div>
  );
});

export default CloudDatabaseView;
