import { useState, useMemo, memo } from 'react';
import { Order } from '../types';
import { translations } from '../translations';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, BarChart, Bar, Cell 
} from 'recharts';
import { 
  TrendingUp, Award, Layers, ShoppingBag, BadgeDollarSign, 
  Calendar, Clock, Printer, X, Copy, Check, FileDown, AlertCircle, Sparkles,
  Filter, Receipt, FileText
 } from 'lucide-react';
import PrintOrdersReportModal from './PrintOrdersReportModal';
import PrintMonthlyReportModal from './PrintMonthlyReportModal';

interface ReportsViewProps {
  language: 'ar' | 'en';
  orders: Order[];
  theme: 'light' | 'dark';
}

const ReportsView = memo(function ReportsView({ language, orders, theme }: ReportsViewProps) {
  const t = translations[language];
  const isDark = theme === 'dark';
  const isRTL = language === 'ar';

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [isPrintOrdersReportOpen, setIsPrintOrdersReportOpen] = useState(false);
  const [isPrintMonthlyReportOpen, setIsPrintMonthlyReportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // States for dynamic reporting filters
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [customDateValue, setCustomDateValue] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');

  // Dynamic filter logic
  const filteredOrders = useMemo(() => {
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
      // 1. Status Filter
      let matchesStatus = true;
      if (statusFilter !== 'all') {
        matchesStatus = order.status === statusFilter;
      }

      // 2. Classifications / Marketing Segment Filter
      let matchesSegment = true;
      if (segmentFilter !== 'all') {
        matchesSegment = order.marketingSegment === segmentFilter;
      }

      // 3. Customer Lead Source Filter
      let matchesSource = true;
      if (sourceFilter !== 'all') {
        const src = order.customerSource || 'WhatsApp';
        let matchedKey = 'Other';
        const sLower = src.toLowerCase();
        if (sLower === 'whatsapp' || sLower.includes('whats')) matchedKey = 'WhatsApp';
        else if (sLower === 'messenger' || sLower.includes('mess')) matchedKey = 'Messenger';
        else if (sLower === 'instagram' || sLower.includes('inst')) matchedKey = 'Instagram';
        else if (sLower === 'tiktok' || sLower.includes('tik')) matchedKey = 'TikTok';
        else if (sLower === 'google' || sLower.includes('goog')) matchedKey = 'Google';
        
        matchesSource = matchedKey === sourceFilter;
      }

      // 4. Date Filter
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
          console.error("Error filtering dynamically by Date in reports:", err);
        }
      }

      return matchesStatus && matchesSegment && matchesSource && matchesDate;
    });
  }, [orders, statusFilter, segmentFilter, sourceFilter, dateFilter, customDateValue]);

  // Calculations for Reports (using filteredOrders!)
  const deliveredCount = filteredOrders.filter(o => o.status === 'delivered').length;
  const nonCancelledCount = filteredOrders.filter(o => o.status !== 'cancelled').length;

  const totalRevenue = filteredOrders
    .filter(o => o.status === 'delivered')
    .reduce((sum, o) => sum + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0);

  const avgOrderValue = deliveredCount > 0 
    ? Math.round(totalRevenue / deliveredCount) 
    : 0;

  const deliverySuccessRate = nonCancelledCount > 0 
    ? Math.round((deliveredCount / nonCancelledCount) * 100) 
    : 0;

  // Real-time calculation for Daily Orders placed today
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const startOfToday = todayMidnight.getTime();
  const dailyOrdersCount = filteredOrders.filter(o => {
    const d = new Date(o.rawDate || o.date);
    return !isNaN(d.getTime()) && d.getTime() >= startOfToday;
  }).length;

  // Calculate Product Aggregation
  const prodMap: Record<string, { count: number, revenue: number, deliveredCount: number }> = {};
  filteredOrders.forEach(o => {
    const name = o.product || (isRTL ? 'منتج غير حدد' : 'Unknown Product');
    if (!prodMap[name]) {
      prodMap[name] = { count: 0, revenue: 0, deliveredCount: 0 };
    }
    prodMap[name].count += 1;
    if (o.status === 'delivered') {
      prodMap[name].revenue += (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price);
      prodMap[name].deliveredCount += 1;
    }
  });

  const sortedProds = Object.entries(prodMap)
    .map(([name, stat]) => ({ name, ...stat }))
    .sort((a, b) => b.revenue - a.revenue);

  // Calculate Geographical aggregation
  const provMap: Record<string, { total: number, delivered: number, cancelled: number, cash: number }> = {};
  filteredOrders.forEach(o => {
    const prov = o.province || (isRTL ? 'غير محدد' : 'Unknown');
    if (!provMap[prov]) {
      provMap[prov] = { total: 0, delivered: 0, cancelled: 0, cash: 0 };
    }
    provMap[prov].total += 1;
    if (o.status === 'delivered') {
      provMap[prov].delivered += 1;
      provMap[prov].cash += (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price);
    } else if (o.status === 'cancelled') {
      provMap[prov].cancelled += 1;
    }
  });

  const sortedProvinces = Object.entries(provMap)
    .map(([name, stat]) => ({ name, ...stat }))
    .sort((a, b) => b.cash - a.cash);

  // Calculate marketing channels statistics based on actual customer sources of orders
  const channelDataMap: Record<string, { count: number; revenue: number; labelAr: string; labelEn: string; icon: string; color: string }> = {
    WhatsApp: { count: 0, revenue: 0, labelAr: 'واتساب', labelEn: 'WhatsApp', icon: '💬', color: '#10b981' },
    Messenger: { count: 0, revenue: 0, labelAr: 'ماسينجر', labelEn: 'Messenger', icon: '✉️', color: '#3b82f6' },
    Instagram: { count: 0, revenue: 0, labelAr: 'انستقرام', labelEn: 'Instagram', icon: '📸', color: '#ec4899' },
    TikTok: { count: 0, revenue: 0, labelAr: 'تيك توك', labelEn: 'TikTok', icon: '🎵', color: '#111827' },
    Google: { count: 0, revenue: 0, labelAr: 'جوجل', labelEn: 'Google Search', icon: '🔍', color: '#6366f1' },
    Other: { count: 0, revenue: 0, labelAr: 'آخر / غير محدد', labelEn: 'Other Sources', icon: '🌐', color: '#6b7280' }
  };

  filteredOrders.forEach(o => {
    let src = o.customerSource || 'WhatsApp';
    let matchedKey = 'Other';
    const sLower = src.toLowerCase();
    if (sLower === 'whatsapp' || sLower.includes('whats')) matchedKey = 'WhatsApp';
    else if (sLower === 'messenger' || sLower.includes('mess')) matchedKey = 'Messenger';
    else if (sLower === 'instagram' || sLower.includes('inst')) matchedKey = 'Instagram';
    else if (sLower === 'tiktok' || sLower.includes('tik')) matchedKey = 'TikTok';
    else if (sLower === 'google' || sLower.includes('goog')) matchedKey = 'Google';
    
    channelDataMap[matchedKey].count += 1;
    if (o.status === 'delivered') {
      channelDataMap[matchedKey].revenue += (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price);
    }
  });

  const sortedMarketingChannels = Object.entries(channelDataMap)
    .map(([key, info]) => ({ key, ...info }))
    .sort((a, b) => b.revenue - a.revenue);

  const maxChannelRevenue = Math.max(...sortedMarketingChannels.map(ch => ch.revenue)) || 1;

  // Copy Executive Report to Clipboard
  const handleCopyTextReport = () => {
    try {
      const timestamp = new Date().toLocaleString(isRTL ? 'ar-EG' : 'en-US');
      let text = `========================================\n`;
      text += isRTL ? `📊 تقرير ملخص المبيعات والتحليلات الحية\n` : `📊 Live Sales & Analytics Report\n`;
      text += `========================================\n`;
      text += isRTL ? `مستخرَج بتاريخ: ${timestamp}\n\n` : `Generated On: ${timestamp}\n\n`;
      
      text += isRTL ? `🔹 المؤشرات الرئيسية:\n` : `🔹 Key Indicators:\n`;
      text += isRTL 
        ? `- إجمالي المبيعات المحققة (المسلمة): ${totalRevenue.toLocaleString()} ج.م\n`
        : `- Total Sales Revenue (Delivered): ${totalRevenue.toLocaleString()} EGP\n`;
      text += isRTL
        ? `- متوسط قيمة الطلب: ${avgOrderValue.toLocaleString()} ج.م\n`
        : `- Average Order Value: ${avgOrderValue.toLocaleString()} EGP\n`;
      text += isRTL
        ? `- نسبة نجاح التوصيل: ${deliverySuccessRate}%\n`
        : `- Delivery Success Rate: ${deliverySuccessRate}%\n`;
      text += isRTL
        ? `- إجمالي الطلبات اليومية (اليوم): ${dailyOrdersCount}\n\n`
        : `- Daily Orders (Today): ${dailyOrdersCount}\n\n`;

      text += isRTL ? `🔹 أداء المنتجات الأكثر مبيعاً:\n` : `🔹 Best-Selling Products:\n`;
      sortedProds.forEach((p, idx) => {
        text += `  [${idx + 1}] ${p.name} -> ` + (isRTL 
          ? `عائد: ${p.revenue.toLocaleString()} ج.م (المبيعات: ${p.count} قطعة)\n` 
          : `Revenue: ${p.revenue.toLocaleString()} EGP (Units: ${p.count})\n`);
      });
      
      text += isRTL ? `\n🔹 التوزيع الجغرافي ونسبة التحصيل:\n` : `\n🔹 Geographical Distribution & Collection:\n`;
      sortedProvinces.forEach((item) => {
        const rate = item.total > 0 ? Math.round((item.delivered / item.total) * 100) : 0;
        text += `  • ${item.name} -> ` + (isRTL 
          ? `تحصيل: ${item.cash.toLocaleString()} ج.م (طلبات: ${item.total} - تحصيل: ${rate}%)\n`
          : `Cash: ${item.cash.toLocaleString()} EGP (Orders: ${item.total} - Success: ${rate}%)\n`);
      });

      text += isRTL ? `\n🔹 إحصائيات قنوات وجذب حركة زوار المبيعات والتسويق:\n` : `\n🔹 Visitor Conversion & Marketing Analytics:\n`;
      sortedMarketingChannels.forEach((item) => {
        const totalConvertedCount = sortedMarketingChannels.reduce((acc, c) => acc + c.count, 0) || 1;
        const sharePercent = Math.round((item.count / totalConvertedCount) * 100);
        text += `  • ${item.icon} ${isRTL ? item.labelAr : item.labelEn} -> ` + (isRTL 
          ? `عائد: ${item.revenue.toLocaleString()} ج.م (جذب: ${item.count} عملاء - حصة الجذب: ${sharePercent}%)\n`
          : `Revenue: ${item.revenue.toLocaleString()} EGP (Attracted: ${item.count} clients - Share: ${sharePercent}%)\n`);
      });

      text += `\n========================================\n`;
      text += isRTL ? `تم توليد هذا التقرير تلقائياً من خادم النظام.` : `Generated automatically by the system server.`;
      
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error('Copy text failed', err);
    }
  };

  // Download raw CSV report format
  const handleDownloadCSV = () => {
    try {
      let csvContent = "\uFEFF"; // UTF-8 BOM so Excel opens Arabic file cleanly
      csvContent += isRTL 
        ? "المؤشر,القيمة,التفاصيل\n" 
        : "Indicator,Value,Details\n";
      
      csvContent += `${isRTL ? "إجمالي المبيعات المحققة" : "Delivered Revenue"},${totalRevenue},EGP\n`;
      csvContent += `${isRTL ? "متوسط قيمة الطلب الواحد" : "Average Order Value"},${avgOrderValue},EGP\n`;
      csvContent += `${isRTL ? "معدل نجاح التوصيل" : "Delivery Success Rate"},${deliverySuccessRate},%\n`;
      csvContent += `${isRTL ? "الطلبات المستلمة اليوم" : "Daily Orders Today"},${dailyOrdersCount},orders\n`;
      
      csvContent += `\n${isRTL ? "اسم المنتج, مبيعات القطع, الإيرادات المسلمة" : "Product,Units,Delivered Revenue"}\n`;
      sortedProds.forEach(p => {
        csvContent += `"${p.name.replace(/"/g, '""')}",${p.count},${p.revenue}\n`;
      });

      csvContent += `\n${isRTL ? "المحافظة,إجمالي الطلبات,المبيعات المستلمة" : "Province,Total Orders,Delivered Sales"}\n`;
      sortedProvinces.forEach(p => {
        csvContent += `"${p.name.replace(/"/g, '""')}",${p.total},${p.cash}\n`;
      });

      csvContent += `\n${isRTL ? "قناة الجذب والمبيعات والتسويق,عدد العملاء المحولين,المبيعات بالجنيه" : "Marketing Source Channel,Attracted Clients,Sales Revenue EGP"}\n`;
      sortedMarketingChannels.forEach(m => {
        csvContent += `"${isRTL ? m.labelAr : m.labelEn}",${m.count},${m.revenue}\n`;
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `تقرير_مبيعات_تفصيلي_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('CSV generation failed', err);
    }
  };

  // Safe Print Trigger
  const handleTriggerPrint = () => {
    try {
      window.print();
    } catch (err) {
      alert(isRTL 
        ? "عذراً! واجهة الحماية تمنع الطباعة التلقائية المباشرة، يرجى فتح الرابط في نافذة جديدة أو تجربة زر " + "نسخ التقرير للنص"
        : "Print is restricted in this workspace view. Please open in a new tab or use copy text / export CSV."
      );
    }
  };

  // 1. Data for Sales Over Time (simulated distribution based on time indices of orders)
  const salesOverTimeData = [
    { hour: '08:00', sales: Math.round(filteredOrders.slice(0, 1).reduce((s, o) => s + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0) || totalRevenue * 0.15), orders: 1 },
    { hour: '10:00', sales: Math.round(filteredOrders.slice(1, 3).reduce((s, o) => s + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0) || totalRevenue * 0.35), orders: 2 },
    { hour: '12:00', sales: Math.round(filteredOrders.slice(3, 5).reduce((s, o) => s + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0) || totalRevenue * 0.55), orders: 2 },
    { hour: '14:00', sales: Math.round(filteredOrders.slice(5, 6).reduce((s, o) => s + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0) || totalRevenue * 0.7), orders: 1 },
    { hour: '16:00', sales: Math.round(filteredOrders.slice(6, 7).reduce((s, o) => s + (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price), 0) || totalRevenue * 0.85), orders: 1 },
    { hour: '18:00', sales: totalRevenue, orders: filteredOrders.length }
  ];

  // 1b. Dynamic 7-Day Performance trend calculator based on real-time chronological records
  const daysOfWeekAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const daysOfWeekEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const last7DaysData = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx)); // from 6 days ago up to today
    
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
    
    // Filter orders belonging to this day
    const dayOrders = orders.filter(o => {
      const oDate = new Date(o.rawDate || o.date);
      const time = oDate.getTime();
      return !isNaN(time) && time >= startOfDay && time <= endOfDay;
    });

    const salesVolume = dayOrders.reduce((sum, o) => sum + (o.status !== 'cancelled' ? (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price) : 0), 0);
    const count = dayOrders.length;
    
    const dayName = isRTL ? daysOfWeekAr[d.getDay()] : daysOfWeekEn[d.getDay()];
    const dateFormatted = `${d.getMonth() + 1}/${d.getDate()}`;
    const label = `${dayName} (${dateFormatted})`;
    
    return {
      label,
      sales: salesVolume,
      count: count
    };
  });

  // 2. Data for Status distribution
  const statusCounts = {
    new: filteredOrders.filter(o => o.status === 'new').length,
    confirmed: filteredOrders.filter(o => o.status === 'confirmed').length,
    shipped: filteredOrders.filter(o => o.status === 'shipped').length,
    delivered: filteredOrders.filter(o => o.status === 'delivered').length,
    cancelled: filteredOrders.filter(o => o.status === 'cancelled').length,
  };

  const statusDistributionData = [
    { name: t.new, count: statusCounts.new, color: '#3b82f6' },
    { name: t.confirmed, count: statusCounts.confirmed, color: '#f59e0b' },
    { name: t.shipped, count: statusCounts.shipped, color: '#a855f7' },
    { name: t.delivered, count: statusCounts.delivered, color: '#10b981' },
    { name: t.cancelled, count: statusCounts.cancelled, color: '#f43f5e' }
  ];

  const gridStrokeColor = isDark ? '#1f2937' : '#e5e7eb';
  const labelColor = isDark ? '#9ca3af' : '#4b5563';

  return (
    <div className="space-y-6">
      
      {/* Tab Heading & Print Action Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 dark:border-gray-800/40 pb-5">
        <div className="text-start">
          <h2 className="font-sans text-xl font-extrabold text-[#0c0f17] dark:text-white">
            {t.reportsTitle}
          </h2>
          <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500">
            {t.reportsSubtitle}
          </p>
        </div>

        {/* Display / Print Report Button */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto print:hidden flex-wrap">
          <button
            onClick={() => {
              setShowPrintModal(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2.5 transition duration-200 shadow-md shadow-indigo-500/20 active:scale-95 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>{language === 'ar' ? 'عرض وطباعة التقارير والتحليلات' : 'Display & Print Analytics Report'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPrintMonthlyReportOpen(true)}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-sans text-xs font-bold px-5 py-2.5 shadow-md shadow-emerald-550/15 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 duration-200 select-none disabled:opacity-50 disabled:cursor-not-allowed"
            title={language === 'ar' ? "تصدير التقرير الشهري للطلبات بتنسيق مالي واحترافي كامل باللغة العربية" : "Export highly detailed monthly sales statement for accounting"}
          >
            <FileText className="h-4 w-4" />
            <span>{language === 'ar' ? "التقرير الشهري (PDF)" : "Monthly Report (PDF)"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPrintOrdersReportOpen(true)}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-sans text-xs font-bold px-5 py-2.5 shadow-md shadow-indigo-600/15 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 duration-200 select-none disabled:opacity-50 disabled:cursor-not-allowed"
            title={language === 'ar' ? "تصدير وطباعة كشف بوالص الطلبات الحالية كملف PDF" : "Export currently filtered orders invoices to PDF file"}
          >
            <Receipt className="h-4 w-4" />
            <span>{language === 'ar' ? "بوالص الشحن (PDF)" : "Airway Bills (PDF)"}</span>
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="backdrop-blur-md rounded-3xl p-6 bg-white dark:bg-[#111625] shadow-md border border-gray-100 dark:border-gray-800/40 space-y-4 text-start">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800/40 pb-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-indigo-500" />
            <span className="font-sans text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300">
              {language === 'ar' ? 'تخصيص وتصفية التقارير المتقدمة' : 'Advanced Reports Dynamic Filtering'}
            </span>
          </div>
          {(dateFilter !== 'all' || statusFilter !== 'all' || segmentFilter !== 'all' || sourceFilter !== 'all') && (
            <button
              onClick={() => {
                setDateFilter('all');
                setCustomDateValue('');
                setStatusFilter('all');
                setSegmentFilter('all');
                setSourceFilter('all');
              }}
              className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>{language === 'ar' ? 'إعادة ضبط الفلاتر 🔄' : 'Reset Filters 🔄'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Date filter selection */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-gray-400">
              {language === 'ar' ? '📅 نطاق تاريخ التقرير' : '📅 Report Date Period'}
            </label>
            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                if (e.target.value !== 'custom') setCustomDateValue('');
              }}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950 p-2.5 text-xs font-bold text-gray-700 dark:text-gray-300 focus:border-indigo-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="all">{language === 'ar' ? 'كل الأوقات 🌐' : 'All Time 🌐'}</option>
              <option value="today">{language === 'ar' ? 'اليوم فقط 🆕' : 'Today 🆕'}</option>
              <option value="yesterday">{language === 'ar' ? 'الأمس ⏳' : 'Yesterday ⏳'}</option>
              <option value="week">{language === 'ar' ? 'آخر 7 أيام 📅' : 'Last 7 Days 📅'}</option>
              <option value="month">{language === 'ar' ? 'هذا الشهر 📊' : 'This Month 📊'}</option>
              <option value="custom">{language === 'ar' ? 'تاريخ مخصص 🧪' : 'Custom Date 🧪'}</option>
            </select>
          </div>

          {/* 2. Status filter selection */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-gray-400">
              {language === 'ar' ? '🚦 حالة الطلبات بالتقرير' : '🚦 Report Order Status'}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950 p-2.5 text-xs font-bold text-gray-700 dark:text-gray-300 focus:border-indigo-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="all">{language === 'ar' ? 'كل الحالات 🌐' : 'All Statuses 🌐'}</option>
              <option value="new">{language === 'ar' ? 'طلب جديد 🆕' : 'New Order 🆕'}</option>
              <option value="confirmed">{language === 'ar' ? 'طلب مؤكد ✅' : 'Confirmed Order ✅'}</option>
              <option value="shipped">{language === 'ar' ? 'جاري الشحن 🚚' : 'Shipped 🚚'}</option>
              <option value="delivered">{language === 'ar' ? 'تم التسليم 🏁' : 'Delivered 🏁'}</option>
              <option value="pending">{language === 'ar' ? 'قيد الانتظار ⏳' : 'Pending ⏳'}</option>
              <option value="cancelled">{language === 'ar' ? 'ملغي ❌' : 'Cancelled ❌'}</option>
            </select>
          </div>

          {/* 3. Classification Filter selection */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-gray-400">
              {language === 'ar' ? '👥 التصنيف التسويقي' : '👥 Marketing Segment'}
            </label>
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950 p-2.5 text-xs font-bold text-gray-700 dark:text-gray-300 focus:border-indigo-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="all">{language === 'ar' ? 'كل التصنيفات 🌐' : 'All Segments 🌐'}</option>
              <option value="New">{language === 'ar' ? 'عميل جديد 🆕' : 'New Customer 🆕'}</option>
              <option value="VIP">{language === 'ar' ? 'عميل مميز (VIP) ⭐' : 'VIP Client ⭐'}</option>
              <option value="Loyal">{language === 'ar' ? 'عميل دائم ❤️' : 'Loyal Customer ❤️'}</option>
              <option value="Interested">{language === 'ar' ? 'عميل مهتم 📢' : 'Interested Lead 📢'}</option>
              <option value="Wholesaler">{language === 'ar' ? 'تاجر جملة 💼' : 'Wholesaler 💼'}</option>
            </select>
          </div>

          {/* 4. Traffic/Lead acquisition source filter */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-gray-400">
              {language === 'ar' ? '📣 قناة جذب زوار التسويق' : '📣 Marketing Source'}
            </label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950 p-2.5 text-xs font-bold text-gray-700 dark:text-gray-300 focus:border-indigo-500 focus:outline-none appearance-none cursor-pointer"
            >
              <option value="all">{language === 'ar' ? 'كل القنوات ومصادر المرور 🌐' : 'All Marketing Channels 🌐'}</option>
              <option value="WhatsApp">{language === 'ar' ? 'واتساب 💬' : 'WhatsApp 💬'}</option>
              <option value="Messenger">{language === 'ar' ? 'ماسينجر ✉️' : 'Messenger ✉️'}</option>
              <option value="Instagram">{language === 'ar' ? 'انستقرام 📸' : 'Instagram 📸'}</option>
              <option value="TikTok">{language === 'ar' ? 'تيك توك 🎵' : 'TikTok 🎵'}</option>
              <option value="Google">{language === 'ar' ? 'جوجل سيرش 🔍' : 'Google Search 🔍'}</option>
              <option value="Other">{language === 'ar' ? 'آخر / غير محدد 🌐' : 'Other Sources 🌐'}</option>
            </select>
          </div>
        </div>

        {/* Custom date input if selected */}
        {dateFilter === 'custom' && (
          <div className="flex items-center gap-2 max-w-xs transition-all duration-300 animate-fade-in text-start">
            <span className="text-[11px] font-bold text-gray-400 shrink-0">{language === 'ar' ? 'حدد اليوم:' : 'Select Day:'}</span>
            <input 
              type="date" 
              value={customDateValue}
              onChange={(e) => setCustomDateValue(e.target.value)}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-bold font-mono text-gray-700 dark:text-gray-300 focus:border-indigo-500 focus:outline-none dark:border-gray-800 dark:bg-gray-950"
            />
          </div>
        )}
      </div>

      {/* Grid of Analytical KPIs */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Delivered Sales sum */}
        <div className="backdrop-blur-md rounded-3xl p-6 bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <BadgeDollarSign className="h-4.5 w-4.5" />
            </div>
            <span className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400">
              {t.totalSales}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5 justify-start">
            <span className="font-sans text-2xl font-black text-gray-800 dark:text-white">
              {totalRevenue.toLocaleString()}
            </span>
            <span className="font-sans text-xs text-gray-400 font-semibold">{t.currency}</span>
          </div>
        </div>

        {/* KPI 2: Average Sales per order */}
        <div className="backdrop-blur-md rounded-3xl p-6 bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
            <span className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400">
              {t.averageOrderValue}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5 justify-start">
            <span className="font-sans text-2xl font-black text-gray-800 dark:text-white">
              {avgOrderValue.toLocaleString()}
            </span>
            <span className="font-sans text-xs text-gray-400 font-semibold">{t.currency}</span>
          </div>
        </div>

        {/* KPI 3: Delivery Rate */}
        <div className="backdrop-blur-md rounded-3xl p-6 bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <Award className="h-4.5 w-4.5" />
            </div>
            <span className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400">
              {t.deliveryRate}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5 justify-start">
            <span className="font-sans text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {deliverySuccessRate}%
            </span>
            <span className="font-sans text-[11px] text-gray-400 font-medium">({deliveredCount}/{nonCancelledCount})</span>
          </div>
        </div>

        {/* KPI 4: Daily Orders (Arabic: إجمالي الطلبات اليومية) */}
        <div className="backdrop-blur-md rounded-3xl p-6 bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400">
              <Calendar className="h-4.5 w-4.5" />
            </div>
            <span className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400">
              {language === 'ar' ? 'إجمالي الطلبات اليومية' : 'Daily Orders Today'}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1.5 justify-start">
            <span className="font-sans text-2xl font-black text-purple-600 dark:text-purple-400">
              {dailyOrdersCount}
            </span>
            <span className="font-sans text-xs text-gray-400 font-semibold">{language === 'ar' ? 'طلبات جديدة اليوم' : 'orders'}</span>
          </div>
        </div>
      </div>

      {/* 7-Day Financial Performance Trend Chart */}
      <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-150 dark:border-gray-800/40 text-start space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 dark:border-gray-800/40 pb-4 gap-4">
          <div>
            <h3 className="font-sans text-sm font-black text-gray-950 dark:text-white flex items-center gap-2">
              📈 {isRTL ? 'مخطط المبيعات اليومية لآخر 7 أيام لمتابعة الأداء المالي' : '7-Day Daily Sales & Financial Performance Trend'}
            </h3>
            <p className="font-sans text-[11px] text-gray-400 mt-0.5">
              {isRTL 
                ? 'متابعة حية لحجم العوائد ومدى نجاح ومعدل مبيعات المتجر لمواكبة مستوى النمو المالي اليومي.' 
                : 'Graphical analysis displaying daily successful checkout sums and cumulative orders.'}
            </p>
          </div>
          {/* Miniature Metrics pills in the header */}
          <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0 select-none">
            <div className="rounded-xl px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-emerald-400 font-sans text-xs font-bold">
              {isRTL ? 'المتوسط اليومي: ' : 'Daily Avg: '}
              <span className="font-mono">
                {Math.round(last7DaysData.reduce((acc, d) => acc + d.sales, 0) / 7).toLocaleString()} {t.currency}
              </span>
            </div>
            <div className="rounded-xl px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/45 text-indigo-600 dark:text-indigo-400 font-sans text-xs font-bold">
              {isRTL ? 'ذروة المبيعات: ' : 'Sales Peak: '}
              <span className="font-mono">
                {Math.max(...last7DaysData.map(d => d.sales)).toLocaleString()} {t.currency}
              </span>
            </div>
          </div>
        </div>

        <div className="h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={last7DaysData} margin={{ top: 15, right: 15, left: -15, bottom: 5 }}>
              <defs>
                <linearGradient id="color7DaySales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="color7DayCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStrokeColor} />
              <XAxis dataKey="label" stroke={labelColor} fontSize={10} fontWeight="semibold" />
              <YAxis yAxisId="left" stroke="#10b981" fontSize={10} fontWeight="bold" />
              <YAxis yAxisId="right" orientation="right" stroke="#6366f1" fontSize={10} allowDecimals={false} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: isDark ? '#0c0f1d' : '#ffffff',
                  border: `2px solid ${isDark ? '#1e293b' : '#f1f5f9'}`,
                  borderRadius: '16px',
                  fontFamily: 'sans-serif',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'
                }}
              />
              <Legend verticalAlign="top" height={36} iconType="circle" />
              <Area 
                yAxisId="left"
                type="monotone" 
                dataKey="sales" 
                name={isRTL ? 'إجمالي المبيعات (ج.م)' : 'Total Sales (EGP)'} 
                stroke="#10b981" 
                strokeWidth={3} 
                fillOpacity={1} 
                fill="url(#color7DaySales)" 
              />
              <Area 
                yAxisId="right"
                type="monotone" 
                dataKey="count" 
                name={isRTL ? 'عدد الطلبات اليومية' : 'Active Orders Count'} 
                stroke="#6366f1" 
                strokeWidth={2} 
                fillOpacity={1} 
                strokeDasharray="4 4"
                fill="url(#color7DayCount)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: Sales trends */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <h3 className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 text-start">
            {t.chartSalesOverTime}
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesOverTimeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStrokeColor} />
                <XAxis dataKey="hour" stroke={labelColor} fontSize={10} fontStyle="italic" />
                <YAxis stroke={labelColor} fontSize={10} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    border: '1px solid ' + (isDark ? '#374151' : '#f3f4f6'),
                    borderRadius: '12px',
                    fontFamily: 'sans-serif',
                    fontSize: '12px'
                  }}
                />
                <Area type="monotone" dataKey="sales" name={language === 'ar' ? 'المبيعات' : 'Sales'} stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Status distribution */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50">
          <h3 className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4 text-start">
            {t.chartStatusDistribution}
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusDistributionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStrokeColor} />
                <XAxis dataKey="name" stroke={labelColor} fontSize={11} fontWeight="bold" />
                <YAxis stroke={labelColor} fontSize={10} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    border: '1px solid ' + (isDark ? '#374151' : '#f3f4f6'),
                    borderRadius: '12px',
                    fontFamily: 'sans-serif',
                    fontSize: '12px'
                  }}
                />
                <Bar dataKey="count" name={language === 'ar' ? 'العدد' : 'Count'} radius={[6, 6, 0, 0]}>
                  {statusDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* NEW SECTION: High-Density Numerical Breakdown details (التقارير التفصيلية بالأرقام) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mt-6">
        
        {/* Detailed Sheet 1: Best-Selling Products */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 text-start space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800/40 pb-3">
            <h4 className="font-sans text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              📦 {language === 'ar' ? "المنتجات الأكثر مبيعاً والأعلى عائدًا" : "Top Volume & High Revenue Products"}
            </h4>
            <span className="font-sans text-[10px] font-bold px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              {filteredOrders.length} {language === 'ar' ? "طلب إجمالي" : "Total Orders"}
            </span>
          </div>

          <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
            {(() => {
              // Aggregate products statistics from current orders
              const prodMap: Record<string, { count: number, revenue: number, deliveredCount: number }> = {};
              filteredOrders.forEach(o => {
                const name = o.product || (language === 'ar' ? 'منتج غير محدد' : 'Unknown Product');
                if (!prodMap[name]) {
                  prodMap[name] = { count: 0, revenue: 0, deliveredCount: 0 };
                }
                prodMap[name].count += 1;
                if (o.status === 'delivered') {
                  prodMap[name].revenue += (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price);
                }
                if (o.status === 'delivered') {
                  prodMap[name].deliveredCount += 1;
                }
              });

              const sortedProds = Object.entries(prodMap)
                .map(([name, stat]) => ({ name, ...stat }))
                .sort((a, b) => b.revenue - a.revenue);

              if (sortedProds.length === 0) {
                return <p className="text-xs text-gray-400 text-center py-4">{language === 'ar' ? 'لا سجلات متوفرة' : 'No product data'}</p>;
              }

              const maxRevenue = Math.max(...sortedProds.map(p => p.revenue)) || 1;

              return sortedProds.map((prod, i) => {
                const percentOfMax = (prod.revenue / maxRevenue) * 100;
                return (
                  <div key={prod.name} className="space-y-1.5 border-b border-gray-50 dark:border-gray-905/10 pb-2.5 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-sans font-black text-gray-400 text-[10px] bg-gray-100 dark:bg-gray-800 h-5 w-5 rounded-full flex items-center justify-center">
                          {i + 1}
                        </span>
                        <span className="font-sans font-bold text-gray-800 dark:text-gray-200">
                          {prod.name}
                        </span>
                      </div>
                      <div className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">
                        {prod.revenue.toLocaleString()} {t.currency}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-[10px] text-gray-400 font-semibold pl-7">
                      <span>{language === 'ar' ? `المبيعات: ${prod.count} قطعة` : `Units: ${prod.count}`}</span>
                      <span>•</span>
                      <span className="text-emerald-500">{language === 'ar' ? `نجاح التسليم: ${prod.deliveredCount}` : `Delivered: ${prod.deliveredCount}`}</span>
                    </div>

                    {/* Progress tracking bar */}
                    <div className="w-full bg-gray-100 dark:bg-gray-800/40 h-1.5 rounded-full overflow-hidden pl-7">
                      <div 
                        className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${percentOfMax}%` }}
                      />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Detailed Sheet 2: Geographical Province Performance */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 text-start space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800/40 pb-3">
            <h4 className="font-sans text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              📍 {language === 'ar' ? "التوزيع الجغرافي ونسبة التحصيل بالمحافظات" : "Geographical Sales & Colection Rates"}
            </h4>
            <span className="font-sans text-[10px] font-bold px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
              {language === 'ar' ? "التفاصيل بالجنيه" : "Detail EGP breakdown"}
            </span>
          </div>

          <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
            {(() => {
              // Group orders by provinces
              const provMap: Record<string, { total: number, delivered: number, cancelled: number, cash: number }> = {};
              filteredOrders.forEach(o => {
                const prov = o.province || (language === 'ar' ? 'غير محدد' : 'Unknown');
                if (!provMap[prov]) {
                  provMap[prov] = { total: 0, delivered: 0, cancelled: 0, cash: 0 };
                }
                provMap[prov].total += 1;
                if (o.status === 'delivered') {
                  provMap[prov].delivered += 1;
                  provMap[prov].cash += (o.total_price !== undefined && o.total_price !== null ? o.total_price : o.price);
                } else if (o.status === 'cancelled') {
                  provMap[prov].cancelled += 1;
                }
              });

              const list = Object.entries(provMap)
                .map(([name, stat]) => ({ name, ...stat }))
                .sort((a, b) => b.cash - a.cash);

              if (list.length === 0) {
                return <p className="text-xs text-gray-400 text-center py-4">{language === 'ar' ? 'لا سجلات متوفرة' : 'No province details'}</p>;
              }

              return list.map(item => {
                const deliverySuccess = item.total > 0 ? Math.round((item.delivered / item.total) * 100) : 0;
                return (
                  <div key={item.name} className="flex items-center justify-between text-xs border-b border-gray-50 dark:border-gray-800/20 pb-2.5 last:border-0 last:pb-0">
                    <div>
                      <span className="font-sans font-bold text-gray-800 dark:text-gray-200">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-3 text-[10px] text-gray-400 font-bold mt-0.5">
                        <span>{language === 'ar' ? `طلبات: ${item.total}` : `Orders: ${item.total}`}</span>
                        <span>•</span>
                        <span className="text-rose-500">{language === 'ar' ? `ملغي: ${item.cancelled}` : `Cancelled: ${item.cancelled}`}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-mono font-black text-gray-900 dark:text-white">
                        {item.cash.toLocaleString()} {t.currency}
                      </span>
                      <div className="mt-0.5">
                        <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-lg
                          ${deliverySuccess >= 70 
                            ? 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-emerald-400' 
                            : deliverySuccess >= 40 
                            ? 'bg-amber-50 dark:bg-amber-950/45 text-amber-600 dark:text-amber-400' 
                            : 'bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-400'}
                        `}>
                          {language === 'ar' ? `تحصيل: ${deliverySuccess}%` : `Delivery: ${deliverySuccess}%`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Detailed Sheet 3: Acquisition & Marketing Lead Traffic Channels (Full-Width card) */}
        <div className="lg:col-span-2 backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm text-start space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800/40 pb-3">
            <h4 className="font-sans text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              📣 {language === 'ar' ? "إحصائيات قنوات وجذب حركة زوار المبيعات والتسويق" : "Traffic Conversion Channels & Customer Sources"}
            </h4>
            <span className="font-sans text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 animate-pulse">
              {language === 'ar' ? "حساب فوري للأرقام" : "Instant Lead Analytics"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {sortedMarketingChannels.map(item => {
              const totalChCount = sortedMarketingChannels.reduce((sum, c) => sum + c.count, 0) || 1;
              const chShare = Math.round((item.count / totalChCount) * 100);
              const progressWidth = Math.min(100, Math.max(5, (item.revenue / (maxChannelRevenue || 1)) * 105 / 1.05));
              return (
                <div key={item.key} className="p-4 rounded-2xl bg-gray-50/50 dark:bg-gray-900/10 border border-gray-100 dark:border-gray-800/30 space-y-2.5 text-start">
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-xs font-bold text-gray-800 dark:text-white flex items-center gap-1.5 animate-fade-in font-sans">
                      <span>{item.icon}</span>
                      <span>{language === 'ar' ? item.labelAr : item.labelEn}</span>
                    </span>
                    <span className="font-mono text-xs font-black text-gray-900 dark:text-gray-200">
                      {item.revenue.toLocaleString()} {t.currency}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-gray-400 font-bold">
                    <span>{language === 'ar' ? `جذب: ${item.count} عملاء` : `Attracted: ${item.count}`}</span>
                    <span>{chShare}%</span>
                  </div>

                  <div className="w-full bg-gray-100 dark:bg-gray-800/60 h-1 rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500"
                      style={{ backgroundColor: item.color, width: `${progressWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* -------------------- PRINT/DISPLAY REPORT OVERLAY MODAL -------------------- */}
      {showPrintModal && (
        <div className="fixed inset-0 z-55 bg-black/75 backdrop-blur-md overflow-y-auto p-4 md:p-8 flex justify-center items-start print:p-0 print:bg-white print:relative print:z-0">
          
          {/* Custom style injection so printing ONLY targets the sheet and hides the sidebar/app clutter */}
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              /* Hide everything in the body except the printable overlay element */
              body > * {
                display: none !important;
              }
              html, body {
                background: white !important;
                color: black !important;
              }
              #printable-overlay-container {
                display: block !important;
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                margin: 0 !important;
                padding: 0 !important;
                background: white !important;
                color: black !important;
                box-shadow: none !important;
                border: none !important;
              }
              /* Hide interactive buttons in print mode */
              .print-no-show {
                display: none !important;
              }
              /* Reset dark mode colors for printing */
              .print-black {
                color: #000000 !important;
              }
              .print-bg-white {
                background-color: #ffffff !important;
              }
              .print-border-black {
                border-color: #000000 !important;
              }
            }
          `}} />

          <div id="printable-overlay-container" className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-slate-800 p-5 md:p-8 space-y-6 print:shadow-none print:border-0 print:p-0 print:bg-white print:text-black">
            
            {/* Modal Actions Header Panel (Hidden on Printing) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-150 dark:border-slate-800 pb-4 print-no-show">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-sans text-sm font-bold text-gray-900 dark:text-white">
                  {isRTL ? "معاينة وتصدير التقرير التنفيذي" : "Executive Report Preview & Export"}
                </h3>
              </div>
              
              <div className="flex items-center gap-2 flex-wrap">
                {/* 1. Direct Print trigger */}
                <button
                  onClick={handleTriggerPrint}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 transition active:scale-95 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>{isRTL ? "بدء الطباعة" : "Start Print"}</span>
                </button>

                {/* 2. Export Excel / CSV */}
                <button
                  onClick={handleDownloadCSV}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 transition active:scale-95 cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  <span>{isRTL ? "تصدير Excel" : "Export Excel/CSV"}</span>
                </button>

                {/* 3. Clipboard copy */}
                <button
                  onClick={handleCopyTextReport}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-4 py-2 transition active:scale-95 cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-white" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? (isRTL ? "تم نسخ التقرير!" : "Report Copied!") : (isRTL ? "نسخ التقرير للنص" : "Copy Report Text")}</span>
                </button>

                {/* 4. Exit modal */}
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-400 h-9 w-9 flex items-center justify-center transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Hint Notice about standard iframes (Hidden on print) are now dynamically displayed as a beautiful toast notification when print preview is triggered, per user instructions */}

            {/* ACTUAL STATEMENT SHEET (Designed for A4 Printing look) */}
            <div className="bg-white text-black p-6 md:p-10 rounded-2xl border border-gray-150 shadow-sm font-sans mx-auto text-start print-bg-white print-black max-w-3xl">
              
              {/* Report Title / Header */}
              <div className="flex justify-between items-start border-b-2 border-gray-900 pb-5">
                <div>
                  <h1 className="text-xl md:text-2xl font-black text-gray-900 uppercase">
                    {isRTL ? "لوحة نظام مبيعات وطلبات المتجر" : "E-CAMPUS ORDERS & LEDGER"}
                  </h1>
                  <p className="text-xs text-gray-500 mt-1">
                    {isRTL ? "تقرير الأداء المالي التفصيلي وتوزيع الطلبات" : "High-Density Financial Ledger & Order Distribution"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block text-[10px] font-bold px-2 py-1 bg-gray-100 rounded text-gray-800">
                    {isRTL ? "تقرير رسمي معتمد" : "Certified Ledger"}
                  </span>
                  <p className="text-[10px] text-gray-500 mt-2">
                    {new Date().toLocaleString(isRTL ? 'ar-EG' : 'en-US')}
                  </p>
                </div>
              </div>

              {/* Metagroup blocks */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-6 border-b border-gray-200">
                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">{isRTL ? "إجمالي المبيعات المحققة" : "Delivered Sales Revenue"}</div>
                  <div className="text-lg font-black text-gray-900 mt-1">{totalRevenue.toLocaleString()} <span className="text-xs font-normal">ج.م</span></div>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">{isRTL ? "العملاء الكليين" : "Active Client Ledger"}</div>
                  <div className="text-lg font-black text-gray-900 mt-1">
                    {filteredOrders.length > 0 ? (new Set(filteredOrders.map(o => (o.phone || o.customerName || '').trim()).filter(Boolean)).size || filteredOrders.length) : 0} <span className="text-xs font-normal">{isRTL ? "عميل" : "clients"}</span>
                  </div>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">{isRTL ? "معدل نجاح التوصيل" : "Delivery Success Rate"}</div>
                  <div className="text-lg font-black text-emerald-600 mt-1">{deliverySuccessRate}%</div>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">{isRTL ? "الطلب اليومي (اليوم)" : "Daily Orders Today"}</div>
                  <div className="text-lg font-black text-purple-600 mt-1">{dailyOrdersCount} <span className="text-xs font-normal">{isRTL ? "طلب" : "orders"}</span></div>
                </div>
              </div>

              {/* Product rankings table */}
              <div className="space-y-3 pt-4">
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-1.5 border-b border-gray-150 pb-2">
                  <span>📦</span>
                  <span>{isRTL ? "أداء مبيعات المنتجات تنازلياً" : "Products sales performance (Descending)"}</span>
                </h4>
                
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-gray-200 text-[10px] text-gray-400 font-bold">
                      <th className={`pb-2 ${isRTL ? "text-right" : "text-left"}`}>{isRTL ? "المنتج" : "Product"}</th>
                      <th className="pb-2 text-center">{isRTL ? "إجمالي القطع" : "Total Units"}</th>
                      <th className="pb-2 text-center">{isRTL ? "التوصيلات الناجحة" : "Delivered Units"}</th>
                      <th className={`pb-2 ${isRTL ? "text-left" : "text-right"}`}>{isRTL ? "العائد المسلّم" : "Revenue Recieved"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedProds.map((prod, i) => (
                      <tr key={prod.name} className="border-b border-gray-100 last:border-0 hover:bg-gray-50/40">
                        <td className={`py-2 px-1 font-bold ${isRTL ? "text-right" : "text-left"}`}>{i+1}. {prod.name}</td>
                        <td className="py-2 text-center font-mono font-bold text-gray-650">{prod.count}</td>
                        <td className="py-2 text-center font-mono font-bold text-emerald-600">{prod.deliveredCount}</td>
                        <td className={`py-2 font-mono font-black ${isRTL ? "text-left" : "text-right"}`}>{prod.revenue.toLocaleString()} ج.م</td>
                      </tr>
                    ))}
                    {sortedProds.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center py-4 text-gray-400 italic">{isRTL ? "لا تتوفر مبيعات مؤكدة" : "No sales data found"}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Province / geographical collection analysis */}
              <div className="space-y-3 pt-6">
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-1.5 border-b border-gray-150 pb-2">
                  <span>📍</span>
                  <span>{isRTL ? "تحليل جودة التوصيل والتحصيل المالي في المحافظات والمناطق" : "Province Delivery Performance & Collection rates"}</span>
                </h4>
                
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-[10px] text-gray-400 font-bold">
                      <th className={`pb-2 ${isRTL ? "text-right" : "text-left"}`}>{isRTL ? "المحافظة" : "Province Area"}</th>
                      <th className="pb-2 text-center">{isRTL ? "إجمالي الطلبات" : "Total Placed"}</th>
                      <th className="pb-2 text-center">{isRTL ? "شحنات ناجحة" : "Delivered"}</th>
                      <th className="pb-2 text-center">{isRTL ? "نسبة نجاح التوصيل" : "Success Rate"}</th>
                      <th className={`pb-2 ${isRTL ? "text-left" : "text-right"}`}>{isRTL ? "الأموال المحصلة" : "Collected Cash"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedProvinces.map((prov) => {
                      const deliverySuccess = prov.total > 0 ? Math.round((prov.delivered / prov.total) * 100) : 0;
                      return (
                        <tr key={prov.name} className="border-b border-gray-100 last:border-0">
                          <td className={`py-2 px-1 font-bold ${isRTL ? "text-right" : "text-left"}`}>{prov.name}</td>
                          <td className="py-2 text-center font-mono text-gray-600 font-bold">{prov.total}</td>
                          <td className="py-2 text-center font-mono text-emerald-600 font-bold">{prov.delivered}</td>
                          <td className="py-2 text-center">
                            <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded
                              ${deliverySuccess >= 70 ? 'bg-emerald-50 text-emerald-700' : deliverySuccess >= 40 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}
                            `}>
                              {deliverySuccess}%
                            </span>
                          </td>
                          <td className={`py-2 font-mono font-black text-gray-900 ${isRTL ? "text-left" : "text-right"}`}>{prov.cash.toLocaleString()} ج.م</td>
                        </tr>
                      );
                    })}
                    {sortedProvinces.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center py-4 text-gray-400 italic">{isRTL ? "لا تتوفر سجلات جغرافية" : "No statistical province ledger elements"}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Marketing & traffic acquisition analysis */}
              <div className="space-y-3 pt-6 border-t border-gray-100 mt-6 text-start print-black">
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-1.5 border-b border-gray-150 pb-2">
                  <span>📊</span>
                  <span>{isRTL ? "إحصائيات قنوات وجذب حركة زوار المبيعات والتسويق" : "Visitor Conversion & Marketing Lead Performance"}</span>
                </h4>
                
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-[10px] text-gray-400 font-bold">
                      <th className={`pb-2 ${isRTL ? "text-right" : "text-left"}`}>{isRTL ? "طريق الجذب والمنصة" : "Marketing Channel"}</th>
                      <th className="pb-2 text-center">{isRTL ? "عدد العملاء المحولين" : "Attracted Clients"}</th>
                      <th className="pb-2 text-center">{isRTL ? "نسبة جذب الزوار" : "Conversion Share"}</th>
                      <th className={`pb-2 ${isRTL ? "text-left" : "text-right"}`}>{isRTL ? "إجمالي المبيعات" : "Delivered Revenue"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedMarketingChannels.map((item) => {
                      const totalConvertedCount = sortedMarketingChannels.reduce((acc, c) => acc + c.count, 0) || 1;
                      const sharePercent = Math.round((item.count / totalConvertedCount) * 100);
                      return (
                        <tr key={item.key} className="border-b border-gray-100 last:border-0">
                          <td className={`py-2 px-1 font-bold ${isRTL ? "text-right" : "text-left"}`}>
                            <span className="inline-block mr-1 ml-1">{item.icon}</span>
                            <span>{isRTL ? item.labelAr : item.labelEn}</span>
                          </td>
                          <td className="py-2 text-center font-mono text-gray-600 font-bold">{item.count}</td>
                          <td className="py-2 text-center">
                            <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-50 text-gray-700">
                              {sharePercent}%
                            </span>
                          </td>
                          <td className={`py-2 font-mono font-black text-gray-900 ${isRTL ? "text-left" : "text-right"}`}>{item.revenue.toLocaleString()} ج.م</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer analysis info */}
              <div className="pt-6">
                <div className="border-t border-gray-200 pt-4 flex flex-col md:flex-row md:justify-between items-start md:items-center text-[10px] text-gray-400 font-bold gap-3">
                  <div>
                    {isRTL ? `إجمالي سجلات المعالجة: ${filteredOrders.length} طلب سحابي` : `Total tracking data records: ${filteredOrders.length} cloud points`}
                  </div>
                  <div>
                    {isRTL ? "هذا التقرير يستعلم مباشرة من خادمك المربوط ومؤشر دائم." : "Data points fetched and constructed in real-time."}
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* Comprehensive Shipping & Manifest Bill Export PDF Modal */}
      <PrintOrdersReportModal
        orders={filteredOrders}
        isOpen={isPrintOrdersReportOpen}
        onClose={() => setIsPrintOrdersReportOpen(false)}
        language={language}
      />

      {/* Corporate Monthly Statement Financial PDF Modal */}
      <PrintMonthlyReportModal
        orders={filteredOrders}
        isOpen={isPrintMonthlyReportOpen}
        onClose={() => setIsPrintMonthlyReportOpen(false)}
        language={language}
      />

    </div>
  );
});

export default ReportsView;
