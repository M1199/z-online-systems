import React, { useState, useMemo } from 'react';
import { Order, OrderStatus } from '../types';
import { 
  Users, Search, Filter, Download, FileText, Phone, MapPin, 
  Sparkles, Coins, ShoppingBag, SlidersHorizontal, UserCheck, 
  Smile, AlertCircle, X, ChevronRight, Check, Send, Sparkle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CustomersViewProps {
  language: 'ar' | 'en';
  orders: Order[];
  marketingWebhookUrl?: string;
}

export interface CustomerProfile {
  id: string; // Phone or computed ID
  name: string;
  phone: string;
  province: string;
  totalOrders: number;
  totalSpent: number;
  favoriteProduct: string;
  lastOrderDate: string;
  statusHistory: OrderStatus[];
  ordersList: Order[];
  marketingTag: 'VIP' | 'Regular' | 'Idle' | 'Winback' | 'New';
  customerSource: string;
}

export default function CustomersView({ language, orders, marketingWebhookUrl }: CustomersViewProps) {
  const isRTL = language === 'ar';
  
  // Custom Filter States
  const [search, setSearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [minSpent, setMinSpent] = useState<number>(0);
  const [minOrders, setMinOrders] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [activeAudience, setActiveAudience] = useState<string>('all'); // Prefetched Marketing Filters
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [marketingTagFilter, setMarketingTagFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<string>('spent_desc');

  // Print PDF Preview Modal layout
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // Multi-select for sending dynamic SMS / WhatsApp campaign
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [campaignMessage, setCampaignMessage] = useState('');
  const [isSendingCampaign, setIsSendingCampaign] = useState(false);
  const [campaignSuccess, setCampaignSuccess] = useState(false);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  // Dynamic derivation of Customer Profiles from orders history
  const customerProfiles = useMemo(() => {
    const profilesMap: Record<string, any> = {};

    orders.forEach(order => {
      // Clean phone or name to group together
      const key = order.phone.trim() || order.customerName.trim().toLowerCase();
      
      if (!profilesMap[key]) {
        profilesMap[key] = {
          id: key,
          name: order.customerName,
          phone: order.phone,
          province: order.province,
          totalOrders: 0,
          totalSpent: 0,
          favoriteProduct: order.product,
          lastOrderDate: order.date,
          statusHistory: [],
          ordersList: []
        };
      }

      const profile = profilesMap[key];
      profile.totalOrders += 1;
      
      // Update last order date if this order is newer
      if (new Date(order.date) > new Date(profile.lastOrderDate)) {
        profile.lastOrderDate = order.date;
        profile.province = order.province; // update to latest known province
      }

      // Sum spent for successful packages (all non-cancelled)
      if (order.status !== 'cancelled') {
        profile.totalSpent += order.price;
      }

      profile.statusHistory.push(order.status);
      profile.ordersList.push(order);
    });

    // Compute favorite product and tags
    return Object.values(profilesMap).map(profile => {
      // Find mode of products
      const productCounts: Record<string, number> = {};
      profile.ordersList.forEach((o: any) => {
        productCounts[o.product] = (productCounts[o.product] || 0) + 1;
      });
      
      let favProduct = profile.favoriteProduct;
      let maxCount = 0;
      Object.entries(productCounts).forEach(([prod, count]) => {
        if (count > maxCount) {
          maxCount = count;
          favProduct = prod;
        }
      });

      // Determine Marketing Tag
      let marketingTag: CustomerProfile['marketingTag'] = 'Regular';
      const hasCancelled = profile.statusHistory.includes('cancelled');
      const hasDelivered = profile.statusHistory.includes('delivered');
      
      if (profile.totalSpent > 2500 || profile.totalOrders >= 3) {
        marketingTag = 'VIP';
      } else if (hasCancelled && !hasDelivered && profile.totalOrders <= 2) {
        marketingTag = 'Winback';
      } else if (profile.totalOrders === 1 && profile.statusHistory.includes('new')) {
        marketingTag = 'New';
      } else if (profile.totalOrders === 1 && hasCancelled) {
        marketingTag = 'Idle';
      }

      // Deterministic acquisition source
      const sourcesList = ['WhatsApp', 'Facebook Ads', 'Snapchat Ads', 'TikTok Shop', 'Organic Google'];
      let val = 0;
      const cleanKey = profile.id;
      for (let c = 0; c < cleanKey.length; c++) {
        val += cleanKey.charCodeAt(c);
      }
      const customerSource = sourcesList[val % sourcesList.length];

      return {
        ...profile,
        favoriteProduct: favProduct,
        marketingTag,
        customerSource
      } as CustomerProfile;
    });
  }, [orders]);

  // List of all unique provinces/governorates for filtering
  const uniqueProvinces = useMemo(() => {
    const provinces = new Set<string>();
    customerProfiles.forEach(c => {
      if (c.province) provinces.add(c.province);
    });
    return Array.from(provinces);
  }, [customerProfiles]);

  // Calculate extreme bounds for dynamic filter indicators
  const maxCustomerSpending = useMemo(() => {
    if (customerProfiles.length === 0) return 1000;
    return Math.max(...customerProfiles.map(c => c.totalSpent));
  }, [customerProfiles]);

  // Apply filters and sorting to compile matched leads
  const filteredCustomers = useMemo(() => {
    const filtered = customerProfiles.filter(customer => {
      // Search matching details
      const matchesSearch = 
        customer.name.toLowerCase().includes(search.toLowerCase()) ||
        customer.phone.includes(search) ||
        customer.favoriteProduct.toLowerCase().includes(search.toLowerCase());

      // Province match
      const matchesProvince = selectedProvince === 'all' || customer.province === selectedProvince;

      // Min spending match
      const matchesSpent = customer.totalSpent >= minSpent;

      // Min Orders match
      const matchesMinOrders = customer.totalOrders >= minOrders;

      // Status history matches
      const matchesStatus = statusFilter === 'all' || customer.statusHistory.includes(statusFilter as OrderStatus);

      // Traffic Source match
      const matchesSource = selectedSource === 'all' || customer.customerSource === selectedSource;

      // Manual Category Tag filter
      const matchesManualTag = marketingTagFilter === 'all' || customer.marketingTag === marketingTagFilter;

      // Marketing Audiences presets (tabs)
      let matchesAudience = true;
      if (activeAudience === 'vip') {
        matchesAudience = customer.marketingTag === 'VIP';
      } else if (activeAudience === 'winback') {
        matchesAudience = customer.marketingTag === 'Winback' || customer.statusHistory.includes('cancelled');
      } else if (activeAudience === 'new_leads') {
        matchesAudience = customer.marketingTag === 'New' || customer.totalOrders === 1;
      } else if (activeAudience === 'loyal') {
        matchesAudience = customer.totalOrders >= 2 && customer.totalSpent > 1200;
      }

      return matchesSearch && matchesProvince && matchesSpent && matchesMinOrders && matchesStatus && matchesAudience && matchesSource && matchesManualTag;
    });

    // Sort results based on sortOption
    return [...filtered].sort((a, b) => {
      if (sortOption === 'spent_desc') {
        return b.totalSpent - a.totalSpent;
      }
      if (sortOption === 'spent_asc') {
        return a.totalSpent - b.totalSpent;
      }
      if (sortOption === 'orders_desc') {
        return b.totalOrders - a.totalOrders;
      }
      if (sortOption === 'orders_asc') {
        return a.totalOrders - b.totalOrders;
      }
      if (sortOption === 'name_asc') {
        return a.name.localeCompare(b.name, isRTL ? 'ar' : 'en');
      }
      if (sortOption === 'date_desc') {
        return new Date(b.lastOrderDate).getTime() - new Date(a.lastOrderDate).getTime();
      }
      return 0;
    });
  }, [customerProfiles, search, selectedProvince, minSpent, minOrders, statusFilter, activeAudience, selectedSource, marketingTagFilter, sortOption, isRTL]);

  // Handle single customer select toggle
  const toggleSelectCustomer = (id: string) => {
    setSelectedCustomerIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Select all filtered customers
  const toggleSelectAll = () => {
    if (selectedCustomerIds.length === filteredCustomers.length) {
      setSelectedCustomerIds([]);
    } else {
      setSelectedCustomerIds(filteredCustomers.map(c => c.id));
    }
  };

  // Reset all filters in one click
  const handleResetFilters = () => {
    setSearch('');
    setSelectedProvince('all');
    setMinSpent(0);
    setMinOrders(0);
    setStatusFilter('all');
    setActiveAudience('all');
    setSelectedCustomerIds([]);
  };

  // Export filtered list to standard CSV format
  const handleExportCSV = () => {
    if (filteredCustomers.length === 0) return;

    // Define CSV headers
    const headers = isRTL 
      ? ['اسم العميل', 'رقم الهاتف', 'المحافظة', 'إجمالي الطلبات', 'إجمالي المشتريات (ج.م)', 'المنتج المفضل', 'تاريخ آخر طلب', 'الفئة التسويقية']
      : ['Customer Name', 'Phone', 'Governorate', 'Total Orders', 'Total Spent (EGP)', 'Favorite Product', 'Last Order Date', 'Marketing Tag'];

    // Map customer rows
    const rows = filteredCustomers.map(c => [
      c.name,
      `'${c.phone}`, // Escape phone leading zero in spreadsheet software
      c.province,
      c.totalOrders,
      c.totalSpent,
      c.favoriteProduct,
      c.lastOrderDate,
      c.marketingTag
    ]);

    // Build standard CSV payload with BOM for Arabic characters representation
    const csvContent = "\uFEFF" + [
      headers.join(','),
      ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `marketing_customers_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Launch a realistic Print layout styled as a High-Density PDF document
  const handlePrintPDF = () => {
    window.print();
  };

  // Execute an instant bulk SMS/WhatsApp campaign by sending target customers to n8n webhook
  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCustomerIds.length === 0 || !campaignMessage.trim()) return;

    setIsSendingCampaign(true);
    setCampaignError(null);
    setCampaignSuccess(false);

    const selectedCustomers = customerProfiles.filter(c => selectedCustomerIds.includes(c.id));
    const payload = {
      message: campaignMessage,
      timestamp: new Date().toISOString(),
      recipientCount: selectedCustomers.length,
      recipients: selectedCustomers.map(c => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        province: c.province,
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        favoriteProduct: c.favoriteProduct,
        lastOrderDate: c.lastOrderDate,
        marketingTag: c.marketingTag
      }))
    };

    const targetWebhook = marketingWebhookUrl || 'https://zonline49.app.n8n.cloud/webhook-test/datamassag';

    try {
      const response = await fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: targetWebhook,
          payload: payload
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
      }

      setIsSendingCampaign(false);
      setCampaignSuccess(true);
      setCampaignMessage('');
      setTimeout(() => {
        setCampaignSuccess(false);
        setSelectedCustomerIds([]);
      }, 7000);
    } catch (err: any) {
      console.error('Error launching campaign to n8n:', err);
      setIsSendingCampaign(false);
      setCampaignError(err?.message || (isRTL ? 'فشل الاتصال بالويب هوك' : 'Failed to connect to webhook'));
      setTimeout(() => {
        setCampaignError(null);
      }, 7000);
    }
  };

  // Dynamic Arabic dictionary for local labels
  const UI = {
    title: isRTL ? "فلترة وإدارة بيانات العملاء لقسم التسويق" : "Customer Marketing & Advanced Filter",
    subtitle: isRTL ? "استخرج بيانات العملاء المستهدفة، تتبع عادات المشتريات، وقم بتصدير القوائم لحملاتك الإعلانية" : "Extract target leads, analyze spending profiles, and export CSV/PDF for marketing actions",
    search: isRTL ? "ابحث باسم العميل، الهاتف أو المنتج..." : "Search by customer, phone, or favorite product...",
    governorate: isRTL ? "المحافظة" : "Province",
    allGov: isRTL ? "جميع المحافظات" : "All Provinces",
    minSpentLabel: isRTL ? "الحد الأدنى للمشتريات" : "Min Spending Volume",
    minOrdersLabel: isRTL ? "الحد الأدنى لعدد الطلبات" : "Min Total Orders",
    historyStatus: isRTL ? "تاريخ حالة الشحنات" : "Order Status History",
    allStatuses: isRTL ? "كافة حالات الشحنة" : "All Case Statuses",
    reset: isRTL ? "إعادة تعيين الفلاتر" : "Reset Filters",
    exportCsv: isRTL ? "تصدير كملف Excel / CSV" : "Export as CSV File",
    printPdf: isRTL ? "طباعة تقرير PDF" : "Print PDF Report",
    audiencePresets: isRTL ? "شرائح الجمهور الجاهزة للتهيئة لحملاتك" : "Marketing Audience Segment Presets",
    audienceAll: isRTL ? "الكل" : "All Profiles",
    audienceVip: isRTL ? "العملاء الأكثر شراء (VIP)" : "Highest Spenders (VIP)",
    audienceWinback: isRTL ? "عملاء في حاجة للاستعادة (بها كنسلة)" : "Win-back Targets (Cancelled)",
    audienceNew: isRTL ? "عملاء جدد (طلب واحد قيد التنفيذ)" : "Fresh New Leads (1 Order)",
    audienceLoyal: isRTL ? "عملاء متكررين واعدين" : "Frequent Retargets",
    statsActiveLeads: isRTL ? "العملاء المفلترين حالياً" : "Filtered Audiences",
    statsAvgTicket: isRTL ? "متوسط مشتريات العميل المختار" : "Average Client Spend",
    statsTotalValue: isRTL ? "إجمالي القوة الشرائية للشريحة" : "Total segment purchasing power",
    tableNo: isRTL ? "م" : "No",
    tableName: isRTL ? "الاسم الكامل" : "Client Name",
    tablePhone: isRTL ? "الجوال" : "Phone",
    tableGov: isRTL ? "المحافظة" : "Governorate",
    tableOrdersCount: isRTL ? "الطلبات" : "Orders",
    tableTotalSpent: isRTL ? "مشتريات ناجحة" : "Successful Purchases",
    tableFavProduct: isRTL ? "المنتج الأبرز" : "Favorite Product",
    tableLastOrder: isRTL ? "تاريخ آخر تفاعل" : "Last Activity",
    tableMarketingTag: isRTL ? "التصنيف التسويقي" : "Target Tag",
    campaignTitle: isRTL ? "إرسال مسج ترويجي سريع وتصديره للمستهدفين" : "Bulk Ad Campaign Console",
    campaignTargetDesc: isRTL ? "سيتم استهداف عملاء محددين للمسج." : "Your message targets selected profiles.",
    campaignFieldPlaceholder: isRTL ? "اكتب هنا صيغة الرسالة التمويلية لجذب الزبائن (مثال: كود خصم خاص بمناسبة العيد وجاري إرساله مع سبرنت عبر الواتساب...)" : "Compose promotional SMS or whatsapp copy here...",
    launchCampBtn: isRTL ? "إطلاق الحملة المباشرة" : "Launch Target Campaign",
    selectedCount: isRTL ? "أنت محدد" : "You selected",
    customersLabel: isRTL ? "عميل" : "customers",
    sendingCampaign: isRTL ? "جاري إرسال البيانات للويب هوك..." : "Sending data to webhook...",
    campaignSuccessAr: "🎉 تم إرسال بيانات العملاء المحددين بنجاح إلى n8n لتشغيل حملة المراسلات المباشرة !",
    campaignSuccessEn: "🎉 Selected customers data sent successfully to n8n to trigger live campaign!",
    noCustomersFound: isRTL ? "لا توجد نتائج مطابقة لخصائص الفلترة المدخلة حالياً." : "No customer metrics matched current filters."
  };

  // Compute stats of filtered segment
  const segmentStats = useMemo(() => {
    if (filteredCustomers.length === 0) return { avgSpent: 0, totalSegmentsValue: 0 };
    const totalSegmentsValue = filteredCustomers.reduce((sum, c) => sum + c.totalSpent, 0);
    const avgSpent = totalSegmentsValue / filteredCustomers.length;
    return { avgSpent, totalSegmentsValue };
  }, [filteredCustomers]);

  return (
    <div className="space-y-6">
      {/* Dynamic Dashboard KPI Cards for selected marketing target */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {/* Metric 1 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-blue-300 dark:border-zinc-800 bg-blue-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsActiveLeads}
              </span>
              <h3 className="font-sans text-2xl font-black text-gray-950 dark:text-white mt-0.5">
                {filteredCustomers.length} <span className="text-xs font-normal text-gray-550">{UI.customersLabel}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-blue-500/5 blur-xl" />
        </div>

        {/* Metric 2 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-indigo-300 dark:border-zinc-800 bg-indigo-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Coins className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsAvgTicket}
              </span>
              <h3 className="font-sans text-xl font-black text-gray-955 dark:text-white mt-0.5">
                {segmentStats.avgSpent.toFixed(0)} <span className="text-xs font-medium text-gray-650">{isRTL ? 'ج.م' : 'EGP'}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-indigo-500/5 blur-xl" />
        </div>

        {/* Metric 3 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-teal-300 dark:border-zinc-800 bg-teal-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsTotalValue}
              </span>
              <h3 className="font-sans text-xl font-black text-gray-955 dark:text-white mt-0.5">
                {segmentStats.totalSegmentsValue.toLocaleString()} <span className="text-xs font-medium text-gray-650">{isRTL ? 'ج.م' : 'EGP'}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-teal-500/5 blur-xl" />
        </div>
      </div>

      {/* Target Audience Segment Presets (Tabs) */}
      <div className="backdrop-blur-md rounded-3xl border border-indigo-100/80 dark:border-gray-800/40 bg-indigo-50/30 dark:bg-gray-950/20 p-4.5 shadow-sm text-start">
        <div className="flex items-center gap-2 mb-3">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
          </span>
          <h4 className="font-sans text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {UI.audiencePresets}
          </h4>
        </div>
        
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => { setActiveAudience('all'); setSelectedCustomerIds([]); }}
            className={`px-4 py-2 rounded-2xl font-sans text-xs font-semibold transition-all duration-200 cursor-pointer
              ${activeAudience === 'all' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10' 
                : 'bg-white/80 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/40'}`}
          >
            🌟 {UI.audienceAll}
          </button>
          
          <button
            onClick={() => { setActiveAudience('vip'); setSelectedCustomerIds([]); }}
            className={`px-4 py-2 rounded-2xl font-sans text-xs font-semibold transition-all duration-200 cursor-pointer
              ${activeAudience === 'vip' 
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/10' 
                : 'bg-white/80 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/40'}`}
          >
            👑 {UI.audienceVip}
          </button>

          <button
            onClick={() => { setActiveAudience('new_leads'); setSelectedCustomerIds([]); }}
            className={`px-4 py-2 rounded-2xl font-sans text-xs font-semibold transition-all duration-200 cursor-pointer
              ${activeAudience === 'new_leads' 
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/10' 
                : 'bg-white/80 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/40'}`}
          >
            ⚡ {UI.audienceNew}
          </button>

          <button
            onClick={() => { setActiveAudience('winback'); setSelectedCustomerIds([]); }}
            className={`px-4 py-2 rounded-2xl font-sans text-xs font-semibold transition-all duration-200 cursor-pointer
              ${activeAudience === 'winback' 
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/10' 
                : 'bg-white/80 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/40'}`}
          >
            🎯 {UI.audienceWinback}
          </button>

          <button
            onClick={() => { setActiveAudience('loyal'); setSelectedCustomerIds([]); }}
            className={`px-4 py-2 rounded-2xl font-sans text-xs font-semibold transition-all duration-200 cursor-pointer
              ${activeAudience === 'loyal' 
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/10' 
                : 'bg-white/80 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/40'}`}
          >
            🤝 {UI.audienceLoyal}
          </button>
        </div>
      </div>

      {/* Primary Analytics, Filtering controls Panel */}
      <div className="backdrop-blur-md rounded-3xl border border-indigo-100/60 dark:border-gray-800/40 bg-slate-50/80 dark:bg-gray-950/40 shadow-sm p-6 text-start">
        
        {/* Row 1: Search & Governorate & Status & Action buttons */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          {/* Search box */}
          <div className="relative">
            <span className={`absolute top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 ${isRTL ? 'right-4' : 'left-4'}`}>
              <Search className="h-4.5 w-4.5" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={UI.search}
              className={`w-full rounded-2xl border border-gray-200/80 bg-white/80 py-3 text-xs text-gray-800 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white placeholder-gray-400 focus:border-indigo-500
                ${isRTL ? 'pl-4 pr-11' : 'pr-4 pl-11'}
              `}
            />
          </div>

          {/* Governorate Dropdown */}
          <div className="flex flex-col gap-1.5 justify-center">
            <select
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
              className="w-full rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 font-sans text-xs font-medium text-gray-700 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white focus:border-indigo-500"
            >
              <option value="all">📍 {UI.allGov}</option>
              {uniqueProvinces.map(prov => (
                <option key={prov} value={prov}>{prov}</option>
              ))}
            </select>
          </div>

          {/* Status check filter */}
          <div className="flex flex-col gap-1.5 justify-center">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 font-sans text-xs font-medium text-gray-700 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white focus:border-indigo-500"
            >
              <option value="all">📊 {UI.allStatuses}</option>
              <option value="new">{isRTL ? "مشتري حزمة (جديد)" : "Has New status"}</option>
              <option value="confirmed">{isRTL ? "تم التأكيد" : "Has Confirmed status"}</option>
              <option value="shipped">{isRTL ? "جاري الشحن" : "Has Shipped status"}</option>
              <option value="delivered">{isRTL ? "تم تسليمه (ناجح)" : "Has Delivered status"}</option>
              <option value="cancelled">{isRTL ? "طلبات ملغية (للاستعادة)" : "Has Cancelled status"}</option>
            </select>
          </div>

          {/* Core Command Buttons - Print Preview & Export */}
          <div className="flex items-center gap-3.5">
            <button
              onClick={handleExportCSV}
              disabled={filteredCustomers.length === 0}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-[#090d16] hover:bg-indigo-600 px-3.5 py-3.5 font-sans text-xs font-bold text-white shadow-sm transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" />
              <span>{isRTL ? 'Excel / CSV' : 'Export CSV'}</span>
            </button>

            <button
              onClick={() => setIsPreviewModalOpen(true)}
              disabled={filteredCustomers.length === 0}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 px-3.5 py-3.5 font-sans text-xs font-bold text-gray-700 transition-all duration-200 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed animate-pulse"
            >
              <FileText className="h-4 w-4 text-emerald-500 animate-bounce" />
              <span>{isRTL ? 'معاينة وطباعة طباعة' : 'Preview & Print'}</span>
            </button>
          </div>
        </div>

        {/* Row 1b: Additional dynamic filters (Traffic channels, marketing override tags, sorting configs) */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 mt-4 pt-4 border-t border-gray-100/40 dark:border-gray-800/35">
          {/* Traffic Source selector */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1">
              📣 {isRTL ? "قناة تسويق واستقطاب العميل" : "Customer Acquisition Channel"}
            </label>
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="w-full rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 font-sans text-xs font-medium text-gray-700 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white focus:border-indigo-500"
            >
              <option value="all">📣 {isRTL ? "جميع قنوات التسويق والشركاء" : "All Traffic Sources"}</option>
              <option value="WhatsApp">💬 WhatsApp</option>
              <option value="Facebook Ads">🔵 Facebook Ads</option>
              <option value="Snapchat Ads">🟡 Snapchat Ads</option>
              <option value="TikTok Shop">🖤 TikTok Shop</option>
              <option value="Organic Google">🌐 Organic Google</option>
            </select>
          </div>

          {/* Marketing Tag overrides */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1">
              🏷️ {isRTL ? "تصنيف وتقييم العميل" : "Client Classification Tag"}
            </label>
            <select
              value={marketingTagFilter}
              onChange={(e) => setMarketingTagFilter(e.target.value)}
              className="w-full rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 font-sans text-xs font-medium text-gray-700 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white focus:border-indigo-500"
            >
              <option value="all">🏷️ {isRTL ? "كافة التصنيفات التسويقية" : "All Marketing Tags"}</option>
              <option value="VIP">👑 VIP</option>
              <option value="Regular">✨ Regular</option>
              <option value="New">⚡ New</option>
              <option value="Winback">🎯 Winback</option>
              <option value="Idle">💤 Idle</option>
            </select>
          </div>

          {/* Sorting Option */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1">
              🔀 {isRTL ? "خيارات فرز وترتيب القائمة" : "Sorting Option parameters"}
            </label>
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="w-full rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 font-sans text-xs font-medium text-gray-700 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white focus:border-indigo-500"
            >
              <option value="spent_desc">💰 {isRTL ? "مشتريات ناجحة كاش (الأعلى فالأقل)" : "Spent (Highest to Lowest)"}</option>
              <option value="spent_asc">💰 {isRTL ? "مشتريات ناجحة كاش (الأقل فالأعلى)" : "Spent (Lowest to Highest)"}</option>
              <option value="orders_desc">📦 {isRTL ? "عدد الطلبات (الأكثر فالأقل)" : "Orders count (Highest)"}</option>
              <option value="orders_asc">📦 {isRTL ? "عدد الطلبات (الأقل فالأكثر)" : "Orders count (Lowest)"}</option>
              <option value="name_asc">🔤 {isRTL ? "الترتيب الأبجدي بالاسم (أ-ي)" : "Name alphabetical (A-Z)"}</option>
              <option value="date_desc">📅 {isRTL ? "تاريخ آخر تفاعل" : "Last Activity Date"}</option>
            </select>
          </div>
        </div>

        {/* Row 2: Sliders for minimum orders and total spendings */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 mt-6 pt-5 border-t border-gray-100/80 dark:border-gray-800/40">
          
          {/* Minimum Spending volume slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-sans font-semibold text-gray-500 dark:text-gray-400">
                ⭐ {UI.minSpentLabel}:
              </span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {minSpent} {isRTL ? 'ج.م' : 'EGP'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={maxCustomerSpending}
              step="50"
              value={minSpent}
              onChange={(e) => setMinSpent(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-800 accent-indigo-600 focus:outline-none"
            />
          </div>

          {/* Minimum overall orders slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-sans font-semibold text-gray-500 dark:text-gray-400">
                📦 {UI.minOrdersLabel}:
              </span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {minOrders} {isRTL ? 'طلبات' : 'Orders'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={minOrders}
              onChange={(e) => setMinOrders(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-800 accent-indigo-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Dynamic Reset Indicator when filtered */}
        {(search || selectedProvince !== 'all' || minSpent > 0 || minOrders > 0 || statusFilter !== 'all' || activeAudience !== 'all') && (
          <div className="flex justify-end mt-4">
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1.5 font-sans text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>{UI.reset}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Derived Customers Table */}
      <div className="backdrop-blur-md overflow-hidden rounded-3xl border border-indigo-200 dark:border-zinc-805 bg-gradient-to-br from-indigo-100/60 via-indigo-50/40 to-purple-100/50 dark:bg-zinc-950/80 shadow-sm text-start">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-indigo-100 bg-indigo-100/40 text-xs font-bold text-gray-700 dark:border-gray-800/40 dark:bg-gray-900/20 dark:text-gray-400 uppercase tracking-wider">
                <th className="px-5 py-4 w-12 text-center">
                  <input
                    type="checkbox"
                    checked={filteredCustomers.length > 0 && selectedCustomerIds.length === filteredCustomers.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded-lg accent-indigo-600 cursor-pointer"
                  />
                </th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableName}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tablePhone}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableGov}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.tableOrdersCount}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.tableTotalSpent}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableFavProduct}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableLastOrder}</th>
                <th className="px-5 py-4 font-sans font-bold text-end">{UI.tableMarketingTag}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/40">
              <AnimatePresence>
                {filteredCustomers.length > 0 ? (
                  filteredCustomers.map((customer, index) => {
                    // Styles based on segment
                    let badgeStyles = 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300';
                    if (customer.marketingTag === 'VIP') {
                      badgeStyles = 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400';
                    } else if (customer.marketingTag === 'Winback') {
                      badgeStyles = 'bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400';
                    } else if (customer.marketingTag === 'New') {
                      badgeStyles = 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400';
                    } else if (customer.marketingTag === 'Idle') {
                      badgeStyles = 'bg-purple-100 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400';
                    }

                    return (
                      <motion.tr
                        layoutId={`customer-row-${customer.id}`}
                        key={customer.id}
                        className="hover:bg-gray-50/[0.4] transition-colors duration-150 group"
                      >
                        {/* Selector check */}
                        <td className="px-5 py-4.5 text-center">
                          <input
                            type="checkbox"
                            checked={selectedCustomerIds.includes(customer.id)}
                            onChange={() => toggleSelectCustomer(customer.id)}
                            className="h-4 w-4 rounded-lg accent-indigo-600 cursor-pointer"
                          />
                        </td>

                        {/* Complete name card */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-50/70 to-indigo-100/50 dark:from-indigo-950/30 dark:to-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-sans text-xs font-bold">
                              {customer.name.charAt(0)}
                            </div>
                            <span className="font-sans text-xs font-bold text-gray-900 dark:text-white capitalize">
                              {customer.name}
                            </span>
                          </div>
                        </td>

                        {/* Phone with WhatsApp fast link */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-gray-600 dark:text-gray-400">
                            <Phone className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                            <a 
                              href={`https://wa.me/${customer.phone.replace(/[^0-9]/g, '')}`} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="hover:text-indigo-600 hover:underline cursor-pointer"
                            >
                              {customer.phone}
                            </a>
                          </div>
                        </td>

                        {/* Governorate */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5 font-sans text-xs font-semibold text-gray-700 dark:text-gray-300">
                            <MapPin className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                            <span>{customer.province}</span>
                          </div>
                        </td>

                        {/* Orders count */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-bold text-gray-800 dark:text-gray-200">
                          {customer.totalOrders}
                        </td>

                        {/* Successfully spent cache */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                          {customer.totalSpent.toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                        </td>

                        {/* Favorite product category */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5">
                            <ShoppingBag className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                            <span className="font-sans text-xs font-bold text-gray-700 dark:text-gray-300">
                              {customer.favoriteProduct}
                            </span>
                          </div>
                        </td>

                        {/* Last purchase datetime */}
                        <td className="px-5 py-4.5">
                          <span className="font-mono text-xs text-gray-400 dark:text-gray-500">
                            {customer.lastOrderDate}
                          </span>
                        </td>

                        {/* Categorization Marketing Tag */}
                        <td className="px-5 py-4.5 text-end">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${badgeStyles}`}>
                            <span className="h-1 w-1 rounded-full bg-current" />
                            {customer.marketingTag}
                          </span>
                        </td>
                      </motion.tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center text-gray-400 dark:text-gray-500 font-sans text-xs">
                      <AlertCircle className="h-7 w-7 text-gray-300 dark:text-gray-700 mx-auto mb-2" />
                      {UI.noCustomersFound}
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      {/* Target Campaign Messaging Panel (Leverages Selected Customer Data) */}
      <div className="backdrop-blur-md rounded-3xl border border-[#b2eae0]/80 dark:border-gray-800/40 bg-[#ebfbf8]/50 dark:bg-gray-950/40 shadow-sm p-6 text-start">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shrink-0">
            <Sparkle className="h-5 w-5 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
          <div className="space-y-1.5 flex-1">
            <h4 className="font-sans text-xs font-extrabold text-[#0c0f17] dark:text-white uppercase tracking-wider">
              {UI.campaignTitle}
            </h4>
            <p className="font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
              {UI.campaignTargetDesc} <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{selectedCustomerIds.length}</span> {UI.customersLabel}
            </p>
          </div>
        </div>

        <form onSubmit={handleLaunchCampaign} className="mt-5 space-y-4">
          <textarea
            value={campaignMessage}
            onChange={(e) => setCampaignMessage(e.target.value)}
            placeholder={UI.campaignFieldPlaceholder}
            className="w-full min-h-[80px] rounded-2xl border border-gray-200/80 bg-white/85 p-4 font-sans text-xs text-gray-800 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white placeholder-gray-400 focus:border-indigo-500"
          />

          <div className="flex items-center justify-between">
            <span className="font-sans text-xs text-gray-400">
              {UI.selectedCount}: <strong className="text-gray-900 dark:text-white font-bold">{selectedCustomerIds.length}</strong> {UI.customersLabel}
            </span>

            <button
              type="submit"
              disabled={selectedCustomerIds.length === 0 || !campaignMessage.trim() || isSendingCampaign}
              className="flex items-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-sans text-xs font-bold px-5 py-3 shadow-md shadow-indigo-600/10 cursor-pointer"
            >
              {isSendingCampaign ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{UI.sendingCampaign}</span>
                </>
              ) : (
                <>
                  <Send className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                  <span>{UI.launchCampBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Campaign success alert callback container */}
        <AnimatePresence>
          {campaignSuccess && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-4 overflow-hidden"
            >
              <div className="rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/5 border border-emerald-500/20 p-4.5 text-xs text-emerald-800 dark:text-emerald-400 font-bold">
                {isRTL ? UI.campaignSuccessAr : UI.campaignSuccessEn}
              </div>
            </motion.div>
          )}
          {campaignError && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-4 overflow-hidden"
            >
              <div className="rounded-2xl bg-rose-500/10 dark:bg-rose-500/5 border border-rose-500/20 p-4.5 text-xs text-rose-800 dark:text-rose-400 font-bold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                <span>
                  {isRTL 
                    ? `❌ فشل إرسال البيانات للويب هوك: ${campaignError}` 
                    : `❌ Webhook delivery failed: ${campaignError}`}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* PDF Report Preview Modal */}
      <AnimatePresence>
        {isPreviewModalOpen && (
          <div 
            id="print-preview-modal" 
            className="fixed inset-0 z-[999] bg-slate-900/75 backdrop-blur-md flex items-start justify-center p-4 overflow-y-auto text-start font-sans"
            dir={isRTL ? "rtl" : "ltr"}
          >
            <div className="bg-white text-gray-950 max-w-4xl w-full rounded-3xl shadow-2xl border border-gray-100 overflow-hidden mt-6 pb-8">
              
              {/* Top Actions head bar */}
              <div className="bg-slate-50 border-b border-gray-200 px-6 py-4 flex items-center justify-between no-print">
                <div className="flex items-center gap-2">
                  <span className="flex h-3.5 w-3.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    {isRTL ? "معاينة ملف التقرير قبل الطباعة" : "Verify PDF Page Before Print"}
                  </h3>
                </div>
                
                <div className="flex items-center gap-3">
                  {/* Confirm Print */}
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-500/10"
                  >
                    <FileText className="h-4 w-4" />
                    <span>{isRTL ? "تنفيذ الطباعة الآن" : "Confirm Print"}</span>
                  </button>

                  {/* Close */}
                  <button
                    type="button"
                    className="rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs px-4 py-2 cursor-pointer"
                    onClick={() => setIsPreviewModalOpen(false)}
                  >
                    {isRTL ? "إغلاق المعاينة" : "Close Review"}
                  </button>
                </div>
              </div>

              {/* Printable visual document layout sheet */}
              <div id="printable-preview-area" className="p-8 space-y-6 bg-white max-w-3xl mx-auto">
                {/* Stamp header */}
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
                  <div className="space-y-1">
                    <h1 className="text-2xl font-black text-slate-950 uppercase tracking-tight">
                      {isRTL ? "كشف مبيعات وتفاصيل العملاء المستهدفين" : "Customer Marketing Log Sheet"}
                    </h1>
                    <p className="text-xs text-slate-500 font-semibold italic">
                      {isRTL ? "تقرير الفلترة والتسويق الرقمي والمبيعات الفعالة" : "Target Leads & Audience Segments Report"}
                    </p>
                  </div>

                  <div className="text-right text-[11px] font-semibold text-slate-500 space-y-0.5">
                    <div>{isRTL ? "تاريخ توليد الملف:" : "Printed Date:"} {new Date().toLocaleDateString('ar-EG-u-nu-latn')}</div>
                    <div>{isRTL ? "العملاء المستهدفين:" : "Segment Size:"} <strong className="text-slate-900 font-bold">{filteredCustomers.length}</strong></div>
                  </div>
                </div>

                {/* Print descriptive summary boxes */}
                <div className="grid grid-cols-3 gap-4 border border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "عدد العملاء المختارين" : "Selected Segment size"}</span>
                    <span className="text-sm font-black text-slate-900">{filteredCustomers.length} {isRTL ? "عميل" : "Clients"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "متوسط المشتريات" : "Average segment ticket"}</span>
                    <span className="text-sm font-black text-slate-900">{segmentStats.avgSpent.toFixed(0)} {isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "العائد الكاش المتوقع" : "Segment Net Value"}</span>
                    <span className="text-sm font-black text-slate-900">{segmentStats.totalSegmentsValue.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                </div>

                {/* Document details table */}
                <table className="w-full text-start border-collapse text-slate-900 text-xs text-right">
                  <thead>
                    <tr className="border-b border-slate-400">
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "الاسم" : "Client"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "الجوال" : "Contact"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "المحافظة" : "Governorate"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "إجمالي المبيعات" : "Orders"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "مشتريات ناجحة" : "Total Cash"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "المنتج المفضل" : "Top Item"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "التصنيف" : "Class"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredCustomers.map(c => (
                      <tr key={c.id}>
                        <td className="py-2.5 font-bold text-slate-900 text-[11px]">{c.name}</td>
                        <td className="py-2.5 font-mono text-slate-600 text-[10px]">{c.phone}</td>
                        <td className="py-2.5 font-medium text-slate-700 text-[11px]">{c.province}</td>
                        <td className="py-2.5 text-slate-600 text-[11px]">{c.totalOrders}</td>
                        <td className="py-2.5 font-mono font-bold text-slate-900 text-[11px]">{c.totalSpent.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</td>
                        <td className="py-2.5 font-medium text-slate-600 text-[10px]">{c.favoriteProduct}</td>
                        <td className="py-2.5 font-bold text-indigo-600 text-[10px] uppercase">{c.marketingTag}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Stamp footer */}
                <div className="flex items-center justify-between pt-12 text-[10px] text-slate-400 font-bold border-t border-slate-200">
                  <div>{isRTL ? "تم إنشاؤه من خلال إدارة لوحة التحكم الذكية" : "Generated automatically via SaaS OrdersHub Panel."}</div>
                  <div className="border-t border-slate-400 w-32 text-center pt-1.5">{isRTL ? "توقيع الأدمن" : "Authorized Signature"}</div>
                </div>
              </div>

            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Styled Print stylesheet exclusively targets printable window reports */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }
          aside, header, #sidebar-container, #sidebar-overlay, form, button, select, input, .framer-motion, style, .fixed {
            display: none !important;
          }
          main, body, html, #root {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          th, td {
            border: 1px solid #ddd !important;
            padding: 8px !important;
            font-size: 11px !important;
          }
          tr {
            page-break-inside: avoid !important;
          }
          /* Hide checkboxes on print */
          input[type="checkbox"], th:first-child, td:first-child {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
