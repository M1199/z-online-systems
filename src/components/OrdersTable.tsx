import { useState, useRef, useEffect, memo } from 'react';
import { Order, OrderStatus } from '../types';
import { translations } from '../translations';
import { 
  SlidersHorizontal, ChevronDown, Check, Trash2, Filter, Sparkles, 
  ExternalLink, ArrowUpDown, Smartphone, MapPin, BadgeDollarSign, Loader2, Send,
  Calendar, Clock, Printer, Receipt, ChevronLeft, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ShippingInvoiceModal from './ShippingInvoiceModal';
import PrintOrdersReportModal from './PrintOrdersReportModal';


interface OrdersTableProps {
  language: 'ar' | 'en';
  orders: Order[];
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onDeleteOrder: (orderId: string) => void;
  searchQuery: string;
}

// Helper to format date and time beautifully in alignment with visual design
const formatOrderDateTime = (dateStr: string, isAr: boolean) => {
  if (!dateStr) return { date: '-', time: '' };
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const firstSplit = dateStr.includes(" | ") ? dateStr.split(" | ") : dateStr.split(" ");
      return {
        date: firstSplit[1] || firstSplit[0] || dateStr,
        time: firstSplit[0] && firstSplit[0].includes(":") ? firstSplit[0] : ''
      };
    }
    const dFormatted = d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const tFormatted = d.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    return { date: dFormatted, time: tFormatted };
  } catch (err) {
    return { date: dateStr, time: '' };
  }
};

const OrdersTable = memo(function OrdersTable({
  language,
  orders,
  onUpdateStatus,
  onDeleteOrder,
  searchQuery
}: OrdersTableProps) {
  const t = translations[language];
  const isRTL = language === 'ar';

  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [sortField, setSortField] = useState<'id' | 'price' | 'date'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [isPrintReportOpen, setIsPrintReportOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset page to 1 when search query or status filter changes to prevent empty page states
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const dropdownRef = useRef<any>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter orders by search and status tab
  const filteredOrders = orders.filter((order) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = 
      order.id.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.phone.includes(q) ||
      order.product.toLowerCase().includes(q) ||
      order.province.toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Sort filtered orders
  const sortedOrders = [...filteredOrders].sort((a, b) => {
    let comp = 0;
    if (sortField === 'id') {
      comp = a.id.localeCompare(b.id);
    } else if (sortField === 'price') {
      comp = a.price - b.price;
    } else if (sortField === 'date') {
      comp = a.date.localeCompare(b.date);
    }
    return sortOrder === 'asc' ? comp : -comp;
  });

  // Paginated calculations
  const itemsPerPage = 10;
  const totalPages = Math.ceil(sortedOrders.length / itemsPerPage);
  const safeCurrentPage = Math.max(1, Math.min(currentPage, totalPages || 1));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, sortedOrders.length);

  const paginatedOrders = sortedOrders.slice(startIndex, endIndex);

  const toggleSort = (field: 'id' | 'price' | 'date') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const statusOptions: { value: OrderStatus; labelAr: string; labelEn: string; colorClass: string }[] = [
    { value: 'new', labelAr: 'جديد (أزرق)', labelEn: 'New (Blue)', colorClass: 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/30' },
    { value: 'confirmed', labelAr: 'تم التأكيد (أصفر)', labelEn: 'Confirmed (Yellow)', colorClass: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/30' },
    { value: 'shipped', labelAr: 'جاري الشحن (بنفسجي)', labelEn: 'Shipped (Purple)', colorClass: 'bg-purple-500/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400 border border-purple-200/50 dark:border-purple-900/30' },
    { value: 'delivered', labelAr: 'تم التسليم (أخضر)', labelEn: 'Delivered (Green)', colorClass: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/30' },
    { value: 'cancelled', labelAr: 'ملغي (أحمر)', labelEn: 'Cancelled (Red)', colorClass: 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-200/50 dark:border-rose-900/30' }
  ];

  const getStatusStyle = (status: OrderStatus) => {
    switch (status) {
      case 'new':
        return 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 ring-1 ring-blue-500/20';
      case 'confirmed':
        return 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 ring-1 ring-amber-500/20';
      case 'shipped':
        return 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400 ring-1 ring-purple-500/20';
      case 'delivered':
        return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 ring-1 ring-emerald-500/20';
      case 'cancelled':
        return 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400 ring-1 ring-rose-500/20';
      default:
        return 'bg-gray-50 text-gray-600 ring-1 ring-gray-500/10';
    }
  };

  const handleStatusSelect = async (orderId: string, nextStatus: OrderStatus) => {
    setOpenDropdownId(null);
    setUpdatingId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      
      {/* Table filter and layout configuration bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        
        {/* Modern tabs */}
        <div className="flex flex-nowrap overflow-x-auto gap-2 rounded-xl bg-gray-100 p-1 dark:bg-gray-900/60 scrollbar-none">
          <button
            id="status-filter-all"
            onClick={() => setStatusFilter('all')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-all whitespace-nowrap
              ${statusFilter === 'all'
                ? 'bg-white text-indigo-600 shadow-sm dark:bg-[#121824] dark:text-white'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }
            `}
          >
            <span>{language === 'ar' ? 'الكل' : 'All'}</span>
            <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-gray-200/50 px-1 text-[9px] font-bold dark:bg-gray-800">
              {orders.length}
            </span>
          </button>

          {statusOptions.map((opt) => {
            const count = orders.filter(o => o.status === opt.value).length;
            const isSelected = statusFilter === opt.value;
            return (
              <button
                id={`status-filter-${opt.value}`}
                key={opt.value}
                onClick={() => setStatusFilter(opt.value)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-all whitespace-nowrap
                  ${isSelected
                    ? 'bg-white text-indigo-600 shadow-sm dark:bg-[#121824] dark:text-white'
                    : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                  }
                `}
              >
                <span>{language === 'ar' ? t[opt.value] : opt.value.toUpperCase()}</span>
                <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-gray-200/50 px-1 text-[9px] font-bold dark:bg-gray-800">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action tags */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setIsPrintReportOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-sans text-xs font-bold px-4 shadow-md shadow-indigo-600/15 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 duration-200 select-none"
            title={isRTL ? "تصدير وطباعة قائمة الطلبات الحالية مع بوالص الشحن الفردية كملف PDF" : "Export and print currently filtered orders manifest and airway bills to PDF file"}
          >
            <Receipt className="h-4.5 w-4.5" />
            <span>{isRTL ? "تصدير (PDF)" : "Export (PDF)"}</span>
          </button>
          
          <span className="font-sans text-[11px] text-gray-400">
            {language === 'ar' ? `تم عرض ${sortedOrders.length} طلب` : `Showing ${sortedOrders.length} orders`}
          </span>
        </div>

      </div>

      {/* Main Core Orders Table container */}
      <div className="backdrop-blur-md overflow-hidden rounded-3xl bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-blue-200 dark:border-[#1e293b]/50">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-[#2563eb]/20 bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md">
                <th 
                  onClick={() => toggleSort('id')}
                  className={`cursor-pointer px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white hover:text-white/80
                    ${isRTL ? 'text-right' : 'text-left'}
                  `}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t.colId}</span>
                    <ArrowUpDown className="h-3 w-3 text-white/80" />
                  </div>
                </th>
                <th className={`px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white ${isRTL ? 'text-right' : 'text-left'}`}>
                  {t.colCustomer}
                </th>
                <th className={`px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white ${isRTL ? 'text-right' : 'text-left'}`}>
                  {t.colPhone}
                </th>
                <th className={`px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white ${isRTL ? 'text-right' : 'text-left'}`}>
                  {t.colProvince}
                </th>
                <th className={`px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white ${isRTL ? 'text-right' : 'text-left'}`}>
                  {t.colProduct}
                </th>
                <th 
                  onClick={() => toggleSort('price')}
                  className={`cursor-pointer px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-start text-white hover:text-white/80
                    ${isRTL ? 'text-right' : 'text-left'}
                  `}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t.colPrice}</span>
                    <ArrowUpDown className="h-3 w-3 text-white/80" />
                  </div>
                </th>
                <th className="px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-center text-white">
                  {isRTL ? "بوليصة الشحن" : "Invoice"}
                </th>
                <th className="px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-center text-white">
                  <div className="inline-flex items-center gap-1.5 relative justify-center">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-200" />
                    <span>{t.colStatus}</span>
                    {orders.filter(o => o.status === 'new').length > 0 && (
                      <span className="absolute -top-2.5 -right-2.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[9px] font-black text-white shadow-sm ring-1 ring-indigo-900 animate-pulse">
                        {orders.filter(o => o.status === 'new').length}
                      </span>
                    )}
                  </div>
                </th>
                <th className="px-6 py-4 font-sans text-xs font-bold uppercase tracking-wider text-center text-white">
                  {t.colActions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/50 dark:divide-gray-800/30">
              <AnimatePresence mode="popLayout">
                {paginatedOrders.map((order) => (
                  <tr
                    id={`order-row-${order.id}`}
                    key={order.id}
                    className="group hover:bg-gray-50/40 dark:hover:bg-gray-900/10 border-b border-gray-100 dark:border-zinc-850/30"
                  >
                    {/* ID */}
                    <td className="whitespace-nowrap px-6 py-4.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {order.id}
                        </span>
                        <span className="hidden group-hover:block rounded bg-indigo-50/50 p-0.5 text-[9px] text-indigo-500 dark:bg-indigo-950/20 dark:text-indigo-400">
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      </div>
                      
                      {(() => {
                        const dt = formatOrderDateTime(order.date, isRTL);
                        return (
                          <div className="mt-1 flex flex-col gap-1 text-start" dir={isRTL ? "rtl" : "ltr"}>
                            <span className="inline-flex items-center gap-1 font-sans text-[10px] font-bold text-gray-500 dark:text-gray-400">
                              <Calendar className="h-3 w-3 text-emerald-500 shrink-0" />
                              <span>{dt.date}</span>
                            </span>
                            {dt.time && (
                              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-medium text-gray-400 dark:text-gray-500">
                                <Clock className="h-2.5 w-2.5 text-indigo-400 shrink-0" />
                                <span>{dt.time}</span>
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>

                    {/* Customer */}
                    <td className="whitespace-nowrap px-6 py-4.5">
                      <div className="font-sans text-xs font-bold text-gray-800 dark:text-gray-100">
                        {order.customerName}
                      </div>
                      {order.email ? (
                        <span className="block font-mono text-[9px] text-cyan-600 dark:text-cyan-400 select-all leading-tight mt-0.5">
                          {order.email}
                        </span>
                      ) : (
                        <span className="font-sans text-[10px] text-indigo-500 font-medium tracking-wide">
                          {language === 'ar' ? 'تاجر تجزئة' : 'Retail Client'}
                        </span>
                      )}
                    </td>

                    {/* Phone */}
                    <td className="whitespace-nowrap px-6 py-4.5 font-mono text-xs text-gray-500 dark:text-gray-400">
                      <div className="flex items-center gap-1">
                        <Smartphone className="h-3.5 w-3.5 opacity-50" />
                        <span dir="ltr">{order.phone}</span>
                      </div>
                    </td>

                    {/* Governorate */}
                    <td className="whitespace-nowrap px-6 py-4.5">
                      <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                        <MapPin className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500" />
                        <span className="font-sans text-xs font-semibold">{order.province}</span>
                      </div>
                    </td>

                    {/* Product */}
                    <td className="px-6 py-4.5 max-w-[180px]">
                      <span className="block truncate font-sans text-xs font-semibold text-gray-800 dark:text-gray-200" title={order.product}>
                        {order.product}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="whitespace-nowrap px-6 py-4.5">
                      <div className="flex items-center gap-1 font-mono text-xs font-extrabold text-[#0c0f17] dark:text-white">
                        <BadgeDollarSign className="h-3.5 w-3.5 text-emerald-500 opacity-80" />
                        <span>{order.price.toLocaleString()}</span>
                        <span className="font-sans text-[10px] text-gray-400 font-normal">
                          {t.currency}
                        </span>
                      </div>
                    </td>

                    {/* Shipping label invoice trigger */}
                    <td className="whitespace-nowrap px-6 py-4.5 text-center font-sans">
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

                    {/* Status badge and selection styled as interactive colored button tags */}
                    <td className="whitespace-nowrap px-6 py-4.5 text-center">
                      <select
                        id={`status-selector-${order.id}`}
                        value={order.status}
                        onChange={(e) => handleStatusSelect(order.id, e.target.value as OrderStatus)}
                        className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1.5 text-xs font-sans font-bold uppercase transition-all duration-200 outline-none focus:ring-2 focus:ring-indigo-500/30 text-center cursor-pointer border-0
                          ${order.status === 'new' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 ring-1 ring-blue-500/20' : ''}
                          ${order.status === 'confirmed' ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400 ring-1 ring-amber-500/20' : ''}
                          ${order.status === 'shipped' ? 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400 ring-1 ring-purple-500/20' : ''}
                          ${order.status === 'delivered' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400 ring-1 ring-emerald-500/20' : ''}
                          ${order.status === 'cancelled' ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400 ring-1 ring-rose-500/20' : ''}
                        `}
                      >
                        {statusOptions.map((opt) => (
                          <option 
                            key={opt.value} 
                            value={opt.value} 
                            className="text-gray-900 dark:text-white bg-white dark:bg-[#111625] text-xs font-semibold"
                          >
                            {language === 'ar' ? opt.labelAr.split(' ')[0] : opt.value.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Actions button & dropdown */}
                    <td className="relative whitespace-nowrap px-6 py-4.5 text-center" ref={openDropdownId === order.id ? dropdownRef : undefined}>
                      {updatingId === order.id ? (
                        <div className="flex h-8 items-center justify-center">
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                        </div>
                      ) : (
                        <button
                          id={`change-status-btn-${order.id}`}
                          onClick={() => setOpenDropdownId(openDropdownId === order.id ? null : order.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-gray-50 px-3 text-xs font-bold text-gray-700 hover:bg-gray-100 dark:bg-gray-900/60 dark:text-gray-300 dark:hover:bg-gray-800 transition-all border border-gray-100 dark:border-gray-800/40"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-500" />
                          <span>{t.changeStatus}</span>
                          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                        </button>
                      )}

                      {/* Dropdown popup overlay */}
                      <AnimatePresence>
                        {openDropdownId === order.id && (
                          <motion.div
                            id={`actions-dropdown-${order.id}`}
                            initial={{ opacity: 0, scale: 0.95, y: -5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -5 }}
                            transition={{ duration: 0.12 }}
                            className={`absolute z-10 mt-2.5 w-52 rounded-2xl border border-gray-100 bg-white p-1.5 shadow-2xl dark:border-gray-800 dark:bg-gray-950
                              ${isRTL ? 'left-4 origin-top-left' : 'right-4 origin-top-right'}
                            `}
                          >
                            <div className="px-3 py-2 text-start border-b border-gray-50 dark:border-gray-900">
                              <span className="font-sans text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                                {t.selectStatus}
                              </span>
                            </div>
                            <div className="mt-1 space-y-0.5">
                              {statusOptions.map((opt) => (
                                <button
                                  id={`opt-${order.id}-${opt.value}`}
                                  key={opt.value}
                                  onClick={() => handleStatusSelect(order.id, opt.value)}
                                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-start font-sans text-xs transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-900/40`}
                                >
                                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${opt.colorClass}`}>
                                    <span className="h-1.2 w-1.2 rounded-full bg-current" />
                                    {language === 'ar' ? opt.labelAr.split(' ')[0] : opt.value.toUpperCase()}
                                  </span>
                                  {order.status === opt.value && (
                                    <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                                  )}
                                </button>
                              ))}

                              {/* Delete Order Action to make is hyper-functional */}
                              <div className="mt-1 border-t border-gray-50/80 pt-1 dark:border-gray-900/50">
                                <button
                                  id={`delete-btn-${order.id}`}
                                  onClick={() => {
                                    onDeleteOrder(order.id);
                                    setOpenDropdownId(null);
                                  }}
                                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-start font-sans text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                >
                                  <span className="font-bold">{language === 'ar' ? 'حذف الطلب نهائياً' : 'Delete Permanent'}</span>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Empty state overlay */}
        {sortedOrders.length === 0 && (
          <div className="flex flex-col items-center justify-center p-16 text-center text-gray-400 dark:text-gray-500">
            <SlidersHorizontal className="h-10 w-10 text-gray-300 dark:text-gray-700 animate-bounce" />
            <h4 className="mt-4 font-sans text-sm font-bold text-gray-700 dark:text-gray-300">
              {language === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching records found'}
            </h4>
            <p className="mt-1.5 font-sans text-xs text-gray-400 dark:text-gray-500 max-w-xs">
              {language === 'ar' 
                ? 'جرب البحث بقيم بديلة أو قم بإزالة مرشحات الحالات للعثور على النتائج المطلوبة.' 
                : 'Try adjusting filters or modifying keywords to verify database elements.'}
            </p>
          </div>
        )}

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

      {/* Core Shipping Invoice modal inclusion */}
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

      {/* Comprehensive Shipping & Manifest Bill Export PDF Modal */}
      <PrintOrdersReportModal
        orders={sortedOrders}
        isOpen={isPrintReportOpen}
        onClose={() => setIsPrintReportOpen(false)}
        language={language}
      />

    </div>
  );
});

export default OrdersTable;
