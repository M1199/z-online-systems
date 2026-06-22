import React, { useMemo, useState } from 'react';
import { Product, Order } from '../types';
import { 
  BarChart3, Award, Percent, ShoppingBag, SlidersHorizontal, Layers, TrendingUp, Search, X, Printer, FileText, Download
} from 'lucide-react';
import {
  BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

interface InventoryReportsProps {
  language: 'ar' | 'en';
  products: Product[];
  orders: Order[];
  manualMovements?: any[];
}

export default function InventoryReports({
  language,
  products,
  orders,
  manualMovements = []
}: InventoryReportsProps) {
  const isRTL = language === 'ar';

  // Search and Category states for the reports tab specifically
  const [internalSearch, setInternalSearch] = useState('');
  const [internalCategoryFilter, setInternalCategoryFilter] = useState('all');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const handleDownloadPDF = async () => {
    setIsDownloadingPDF(true);
    try {
      // Dynamically load html2pdf.js from CDN
      const html2pdf = await new Promise<any>((resolve) => {
        if ((window as any).html2pdf) {
          resolve((window as any).html2pdf);
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.crossOrigin = 'anonymous';
        script.onload = () => resolve((window as any).html2pdf);
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
      });

      if (!html2pdf) {
        alert(isRTL ? "فشل تحميل مكتبة PDF. يرجى التحقق من اتصال الإنترنت." : "Could not load PDF library. Please inspect internet connection.");
        setIsDownloadingPDF(false);
        return;
      }

      const element = document.getElementById('printable-inventory-report-manifest');
      if (!element) {
        setIsDownloadingPDF(false);
        return;
      }

      const fileDate = new Date().toISOString().split('T')[0];
      const opt = {
        margin: [12, 12, 12, 12],
        filename: isRTL ? `تقرير_حركة_المخزون_${fileDate}.pdf` : `inventory_turnover_report_${fileDate}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
          scale: 2, 
          useCORS: true,
          letterRendering: true,
          scrollX: 0,
          scrollY: 0
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      // Generate PDF
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF download failed:", err);
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const escapeCsvCell = (value: any): string => {
    let str = value === undefined || value === null ? '' : String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      str = '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  };

  const handleExportCSV = () => {
    try {
      const csvRows: string[][] = [];
      const colProduct = isRTL ? 'اسم المنتج' : 'Product Name';
      const colCategory = isRTL ? 'القسم / الفئة' : 'Category / Department';
      const colSku = isRTL ? 'رمز SKU' : 'SKU Code';
      const colStock = isRTL ? 'المخزون الحالي' : 'Stock Level';
      const colSold = isRTL ? 'القطع المباعة' : 'Units Sold';
      const colRefunded = isRTL ? 'مرتجع / ملغي' : 'Refunds / Cancelled';
      const colTurnover = isRTL ? 'معدل الدوران (%)' : 'Turnover Rate (%)';
      const colStatus = isRTL ? 'تقييم الطلب وحالة الحركة' : 'Status / Evaluation';

      // Header row
      csvRows.push([colProduct, colCategory, colSku, colStock, colSold, colRefunded, colTurnover, colStatus]);

      // Data rows
      filteredReportsData.forEach(item => {
        let speedLabel = '';
        if (item.turnoverRate > 40) {
          speedLabel = isRTL ? 'حركة خاطفة 🔥' : 'Furious Demand 🔥';
        } else if (item.turnoverRate > 15) {
          speedLabel = isRTL ? 'طلب مستقر 📈' : 'Healthy Demand 📈';
        } else if (item.sold > 0) {
          speedLabel = isRTL ? 'حركة خاملة' : 'Slow Moving';
        } else {
          speedLabel = isRTL ? 'راكد (بلا مبيعات)' : 'No Sales Registered';
        }

        csvRows.push([
          item.name,
          item.category,
          item.sku,
          String(item.stock),
          String(item.sold),
          String(item.refunded),
          `${item.turnoverRate}%`,
          speedLabel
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
          ? `تقرير_حركة_المخزون_${fileDate}.csv`
          : `inventory_turnover_report_${fileDate}.csv`;
          
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      console.error("Failed to export inventory report CSV:", err);
    }
  };

  // Static list of categories
  const categories = useMemo(() => {
    const list = new Set<string>();
    products.forEach(p => {
      list.add(isRTL ? (p.categoryAr || 'عام') : (p.categoryEn || 'General'));
    });
    return Array.from(list);
  }, [products, isRTL]);

  // Stock distribution by Category
  const categoryChartData = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    products.forEach(p => {
      const cat = isRTL ? (p.categoryAr || 'عام') : (p.categoryEn || 'General');
      categoryTotals[cat] = (categoryTotals[cat] || 0) + p.stock;
    });
    return Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value }))
      .filter(item => item.value >= 0);
  }, [products, isRTL]);

  // Product sales speed & rotation rates calculation
  const productMovementsData = useMemo(() => {
    return products.map(p => {
      const productOrders = orders.filter(o => 
        o.product && o.product.trim().toLowerCase() === p.name.trim().toLowerCase()
      );
      
      const soldQty = productOrders
        .filter(o => o.status === 'shipped' || o.status === 'delivered')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);

      const refundedQty = productOrders
        .filter(o => o.status === 'returned')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);

      const cancelledQty = productOrders
        .filter(o => o.status === 'cancelled')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);

      const reservedQty = productOrders
        .filter(o => o.status !== 'shipped' && o.status !== 'delivered' && o.status !== 'returned' && o.status !== 'cancelled')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);
        
      const currentStock = p.stock;
      const totalUnitsHandled = currentStock + soldQty;
      const turnoverRate = totalUnitsHandled > 0 ? Math.round((soldQty / totalUnitsHandled) * 100) : 0;

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: isRTL ? (p.categoryAr || 'عام') : (p.categoryEn || 'General'),
        stock: currentStock,
        sold: soldQty,
        refunded: refundedQty,
        cancelled: cancelledQty,
        reserved: reservedQty,
        turnoverRate
      };
    }).sort((a, b) => b.turnoverRate - a.turnoverRate);
  }, [products, orders, isRTL]);

  // Filter the list for the sub-table underneath reports
  const filteredReportsData = useMemo(() => {
    return productMovementsData.filter(item => {
      const q = internalSearch.trim().toLowerCase();
      const matchesSearch = !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);

      let matchesCategory = true;
      if (internalCategoryFilter !== 'all') {
        matchesCategory = item.category === internalCategoryFilter;
      }
      return matchesSearch && matchesCategory;
    });
  }, [productMovementsData, internalSearch, internalCategoryFilter]);

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#14b8a6', '#f97316'];

  // Labels
  const UI = {
    reportsTitle: isRTL ? 'لوحة تقارير حركة المخزون والذكاء اللوجستي' : 'Dashboard of Stock Logistics & Intelligence',
    reportsSubtitle: isRTL ? 'مؤشرات ذكية تقيس مدى تدفق السلع بالمستودع ونسبة دوران المبيعات للمنتج، لتمكينك من اتخاذ قرارات ذكية بشأن التوريد والشراء.' : 'Interactive indicators of catalog stock circulation and turnover ratios.',
    bestSelling: isRTL ? 'المنتج الأعلى مبيعاً' : 'Top Selling Bestseller',
    turnoverRateAvg: isRTL ? 'معدل دوران المخازن' : 'Warehouse Turnover Speed',
    totalPiecesSold: isRTL ? 'إجمالي القطع المباعة' : 'Aggregated Units Sold',
    pieces: isRTL ? 'قطعة' : 'pcs',
    activeCats: isRTL ? 'أقسام نشطة' : 'Active Catalog Categories',
    chartCategoryTitle: isRTL ? 'توزيع حجم المخزون حسب الفئة والنوع' : 'Warehouse Stock Distribution by Department',
    chartCategoryDesc: isRTL ? 'يعرض إجمالي قطع البضائع المتوفرة والنشطة في كل فئة بالمستودع.' : 'Total pieces of catalog stock available inside each department.',
    chartTurnoverTitle: isRTL ? 'معدل ونسبة حركة وطلب المنتجات (%)' : 'Product Sales Turnover & Rotation Rate (%)',
    chartTurnoverDesc: isRTL ? 'يقيس سرعة تدفق المنتجات ومعدل دوران المبيعات (الوحدات المشحونة / إرساليات المخزون الكلية).' : 'Measures items rotation rate based on actual sold count relative to supply.',
    noSalesToChart: isRTL ? 'لا توجد حركة مبيعات كافية لحساب نسب الدوران.' : 'No movements logged to represent product turnover yet.',
    ledgerTitle: isRTL ? '📊 جدول تفصيلي لحركة ودوران سلع المستودع' : '📊 Detailed Warehouse Stock Turnover Ledger',
    ledgerDesc: isRTL ? 'مؤشرات أداء السلعة وحساب معدل الدوران ومقارنة المخزن بطلب الزبون الحقيقي.' : 'Individual product rotation values, sold totals and restocking feedback.',
    searchPlaceholder: isRTL ? 'ابحث عن منتج بالاسم أو الـ SKU...' : 'Search item label or code SKU...',
    allCategories: isRTL ? 'جميع الأقسام' : 'All Departments',
    thProduct: isRTL ? 'المنتج والقسم' : 'Product & Catalog',
    thSku: isRTL ? 'رمز الـ SKU' : 'SKU Code',
    thStock: isRTL ? 'المخزون الحالي' : 'Stock level',
    thSold: isRTL ? 'الكمية المباعة' : 'Units Sold',
    thRefund: isRTL ? 'مرتجع / ملغي' : 'Refunds',
    thTurnover: isRTL ? 'معدل الدوران' : 'Rotation Rate',
    thSpeed: isRTL ? 'سرعة الطلب' : 'Demand Speed',
    noRows: isRTL ? 'لا توجد منتجات تطابق خيارات التصفية الحالية.' : 'No items matched search parameters.'
  };

  const topSellingProductLabel = useMemo(() => {
    if (productMovementsData.length === 0) return '—';
    const sortedBySales = [...productMovementsData].sort((a,b) => b.sold - a.sold);
    return sortedBySales[0]?.sold > 0 ? sortedBySales[0].name : '—';
  }, [productMovementsData]);

  const averageTurnoverRateVal = useMemo(() => {
    if (productMovementsData.length === 0) return 0;
    const total = productMovementsData.reduce((sum, p) => sum + p.turnoverRate, 0);
    return Math.round(total / productMovementsData.length);
  }, [productMovementsData]);

  const totalSoldUnits = useMemo(() => {
    return productMovementsData.reduce((sum, p) => sum + p.sold, 0);
  }, [productMovementsData]);

  // Calculate restocks, replenishments, manual additions dynamically!
  const restockStats = useMemo(() => {
    let totalQtyAdded = 0;
    let totalValueAdded = 0;
    let addedProductsCount = 0;

    // To prevent counting a single product twice as 'added', we can track product count
    const uniqueAddedSkus = new Set<string>();

    (manualMovements || []).forEach(move => {
      const lowerText = (move.textAr || '').toLowerCase();
      // Heuristic detection of additions: types are addition, restock, manual_add or has addition keywords
      const isAddition = move.type === 'addition' || 
                         move.type === 'new_product' ||
                         move.type === 'restock' || 
                         move.type === 'replenish' ||
                         move.type === 'manual_add' ||
                         lowerText.includes('توريد') || 
                         lowerText.includes('إضافة للمخزن') || 
                         lowerText.includes('إضافة منتج') ||
                         lowerText.includes('تسجيل منتج') ||
                         (move.type === 'refund' && move.quantity > 0 && move.orderId === 'MANUAL');

      if (isAddition) {
        const qty = Number(move.quantity || 0);
        totalQtyAdded += qty;
        
        // Find corresponding product wholesale price fallback
        const wholesale = Number(move.wholesalePrice || move.retailPrice * 0.75 || 0);
        totalValueAdded += qty * wholesale;

        if (move.sku) {
          uniqueAddedSkus.add(move.sku);
        }
      }
    });

    addedProductsCount = uniqueAddedSkus.size;

    return {
      totalQtyAdded,
      totalValueAdded,
      addedProductsCount
    };
  }, [manualMovements]);

  return (
    <div className="space-y-6">
      
      {/* Dynamic Print & PDF Styles Injection */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Hide sidebar, headers, controls, filtration input widgets and action buttons */
          aside, header, nav, .no-print, button, select, input, [role="button"], .sidebar-container {
            display: none !important;
          }
          
          /* Force page canvas to use 100% of the printable viewport */
          body, html, #root, main, .print-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            color: black !important;
          }

          /* Reset dark mode components to printable light paper format */
          .dark, .bg-zinc-950, .bg-[#111625] {
            background-color: white !important;
            color: black !important;
          }

          /* Draw subtle borders instead of soft screen shadows during active print */
          .bg-white, .dark\\:bg-\\[\\#111625\\], .shadow-md, .shadow-sm {
            background: white !important;
            color: black !important;
            border: 1px solid #e2e8f0 !important;
            box-shadow: none !important;
          }

          /* Adapt banner to look pristine on paper printing layout */
          .bg-gradient-to-br {
            background: #f8fafc !important;
            color: #0f172a !important;
            border: 1px solid #cbd5e1 !important;
            border-radius: 16px !important;
          }

          /* Force high contrast text colors */
          .text-white, .text-slate-350, .text-gray-900, .dark\\:text-white {
            color: #0f172a !important;
          }

          .text-gray-400, .text-zinc-400, .text-zinc-500 {
            color: #6b7280 !important;
          }

          .text-emerald-450, .text-emerald-600 {
            color: #059669 !important;
          }

          .text-indigo-600, .text-indigo-455 {
            color: #4f46e5 !important;
          }

          /* Align content safely */
          .pointer-events-none {
            display: none !important;
          }

          /* Prevent charts or ledger rows from breaking awkwardly across pages */
          tr, p, h2, h3, h4, .rounded-3xl {
            page-break-inside: avoid !important;
          }

          /* Keep Recharts wrappers clear */
          .recharts-responsive-container {
            width: 100% !important;
            height: auto !important;
          }

          thead {
            display: table-header-group !important;
          }
        }
      `}} />

      {/* Reports Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1e293b] to-[#0f172a] p-6 text-white text-start shadow-md relative overflow-hidden border border-zinc-800/30">
        <div className="absolute top-0 right-0 h-32 w-32 bg-gradient-to-br from-[#10b981]/10 to-transparent rounded-bl-full pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-5 w-5 text-[#10b981]" />
              <h2 className="text-sm font-black uppercase tracking-wider text-emerald-450">
                {UI.reportsTitle}
              </h2>
            </div>
            <h3 className="text-xl font-bold font-sans">
              {isRTL ? 'صفحة تقارير وتحليلات المنتجات والمبيعات والمخزن' : 'Product Inventory Sales & Movement Report'}
            </h3>
            <p className="mt-2 text-xs text-slate-350 max-w-3xl leading-relaxed font-medium">
              {UI.reportsSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0 self-start md:self-auto">
            <button
              onClick={handleExportCSV}
              className="no-print bg-slate-800 hover:bg-slate-750 active:scale-95 text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition duration-150 shadow-md border border-slate-700 cursor-pointer"
              id="export-inventory-csv-btn"
            >
              <Download className="w-4 h-4 text-[#10b981]" />
              <span>{isRTL ? 'تحميل ملف Excel/CSV' : 'Download Excel/CSV'}</span>
            </button>

            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="no-print bg-[#10b981] hover:bg-[#0da673] active:scale-95 text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition duration-150 shadow-md border border-emerald-550/20 cursor-pointer"
              id="print-pdf-report-btn"
            >
              <Printer className="w-4 h-4" />
              <span>{isRTL ? 'عرض وطباعة التقرير (PDF)' : 'View & Print PDF Report'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-start">
        
        {/* Top Product */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-emerald-100 dark:border-emerald-950/20 flex items-center gap-4 hover:shadow-md transition">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <Award className="h-5.5 w-5.5" />
          </div>
          <div className="min-w-0">
            <span className="block font-sans text-[10px] font-bold text-gray-400 uppercase tracking-wide">
              {UI.bestSelling}
            </span>
            <span className="font-sans text-xs font-black text-gray-900 dark:text-white mt-0.5 block truncate">
              {topSellingProductLabel}
            </span>
          </div>
        </div>

        {/* Global Turn Rate */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-850 flex items-center gap-4 hover:shadow-md transition">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400">
            <Percent className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[10px] font-bold text-gray-400 uppercase tracking-wide">
              {UI.turnoverRateAvg}
            </span>
            <span className="font-sans text-base font-black text-indigo-600 dark:text-indigo-455 mt-0.5 block">
              {averageTurnoverRateVal}%
            </span>
          </div>
        </div>

        {/* Total Pieces Sold */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-850 flex items-center gap-4 hover:shadow-md transition">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cyan-50 dark:bg-[#0c1f2b] text-cyan-500">
            <ShoppingBag className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[10px] font-bold text-gray-400 uppercase tracking-wide">
              {UI.totalPiecesSold}
            </span>
            <span className="font-sans text-base font-black text-slate-800 dark:text-zinc-200 mt-0.5 block">
              {totalSoldUnits} {UI.pieces}
            </span>
          </div>
        </div>

        {/* Dynamic Categories */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-850 flex items-center gap-4 hover:shadow-md transition">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-50 dark:bg-[#1e1329] text-purple-500">
            <SlidersHorizontal className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[10px] font-bold text-gray-400 uppercase tracking-wide">
              {UI.activeCats}
            </span>
            <span className="font-sans text-base font-black text-purple-600 dark:text-purple-400 mt-0.5 block">
              {categoryChartData.length}
            </span>
          </div>
        </div>

      </div>

      {/* Dynamic Supply Restock section */}
      <div className="rounded-3xl bg-slate-50 dark:bg-[#13192a] border border-dashed border-indigo-200 dark:border-indigo-950/20 p-5 mt-4 text-start">
        <div className="flex items-center gap-2 mb-4">
          <div className="bg-emerald-500/10 text-emerald-500 p-2 rounded-2xl">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="font-sans text-xs font-black text-gray-900 dark:text-white">
              {isRTL ? '📥 التحليلات التلقائية لعمليات التوريد والمخزون المضاف' : '📥 Automated Supply, Intake & Restocks Performance'}
            </h4>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
              {isRTL 
                ? 'مؤشرات تُحتسب ديناميكياً بناءً على حركات التوريد وإدخال المنتجات الجديدة المسجلة في السجلات.' 
                : 'Real-time counters computed automatically from manually logged restocks and product expansions.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Total restocked quantity */}
          <div className="bg-white dark:bg-[#111625] p-4 rounded-2xl border border-zinc-150 dark:border-zinc-850/30 flex items-center gap-3">
            <div className="h-9 w-9 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 rounded-xl flex items-center justify-center font-bold">
              +
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-gray-400 uppercase tracking-wide">
                {isRTL ? 'إجمالي مخزون التوريد المضاف' : 'Total Supplied Pieces'}
              </span>
              <span className="font-sans text-sm font-black text-emerald-600 dark:text-emerald-400">
                {restockStats.totalQtyAdded.toLocaleString()} {isRTL ? 'قطعة' : 'pcs'}
              </span>
            </div>
          </div>

          {/* Investment value added */}
          <div className="bg-white dark:bg-[#111625] p-4 rounded-2xl border border-zinc-150 dark:border-zinc-850/30 flex items-center gap-3">
            <div className="h-9 w-9 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 rounded-xl flex items-center justify-center font-bold">
              {isRTL ? 'ج.م' : 'EGP'}
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-gray-400 uppercase tracking-wide font-sans">
                {isRTL ? 'القيمة المالية الشاملة للبضائع المضافة' : 'Procured Inventory Valuation'}
              </span>
              <span className="font-sans text-sm font-black text-indigo-650 dark:text-indigo-400">
                {restockStats.totalValueAdded.toLocaleString()} {isRTL ? 'جنيه مصري' : 'EGP'}
              </span>
            </div>
          </div>

          {/* Dynamic product variants updated */}
          <div className="bg-white dark:bg-[#111625] p-4 rounded-2xl border border-zinc-150 dark:border-zinc-850/30 flex items-center gap-3">
            <div className="h-9 w-9 bg-amber-50 dark:bg-amber-950/40 text-amber-500 rounded-xl flex items-center justify-center font-bold">
              📦
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-gray-400 uppercase tracking-wide font-sans">
                {isRTL ? 'المنتجات التي تم توريدها/إضافتها' : 'Unique Items Restocked'}
              </span>
              <span className="font-sans text-sm font-black text-amber-600 dark:text-amber-400">
                {restockStats.addedProductsCount} {isRTL ? 'منتج مختلف' : 'products'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid of Double Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-start">
        
        {/* Category distribution pie diagram */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] border border-indigo-100 dark:border-zinc-805/40 p-5 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <h4 className="font-sans text-xs font-black text-gray-900 dark:text-white">
                {UI.chartCategoryTitle}
              </h4>
            </div>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
              {UI.chartCategoryDesc}
            </p>
          </div>

          <div className="my-6 min-h-[320px] flex items-center justify-center">
            {categoryChartData.length === 0 ? (
              <span className="text-xs text-gray-400">{isRTL ? 'لا تتوفر أقسام لعرضها حالياً' : 'No items catalog is present.'}</span>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie
                    data={categoryChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {categoryChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      background: '#111827', 
                      border: '1px solid #1f2937', 
                      borderRadius: '14px', 
                      color: '#f3f4f6',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      textAlign: isRTL ? 'right' : 'left'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', color: '#6b7280', fontWeight: 'bold' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Product sales movement speed rate horizontal diagram */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] border border-indigo-100 dark:border-zinc-805/40 p-5 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
              <h4 className="font-sans text-xs font-black text-gray-900 dark:text-white">
                {UI.chartTurnoverTitle}
              </h4>
            </div>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
              {UI.chartTurnoverDesc}
            </p>
          </div>

          <div className="my-6 min-h-[320px] flex items-center justify-center">
            {productMovementsData.length === 0 ? (
              <span className="text-xs text-gray-400">{UI.noSalesToChart}</span>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={productMovementsData.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 5, right: 15, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.15} horizontal={false} />
                  <XAxis 
                    type="number" 
                    domain={[0, 100]} 
                    unit="%" 
                    tick={{ fontSize: 10, fill: '#6b7280', fontWeight: '500' }} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    width={140} 
                    tick={{ fontSize: 10, fill: '#4b5563', fontWeight: 'bold' }} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(v) => v.length > 20 ? `${v.substring(0, 18)}...` : v}
                    orientation={isRTL ? 'right' : 'left'}
                  />
                  <Tooltip
                    contentStyle={{ 
                      background: '#111827', 
                      border: '1px solid #1f2937', 
                      borderRadius: '14px', 
                      color: '#f3f4f6',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      textAlign: isRTL ? 'right' : 'left'
                    }}
                    formatter={(value) => [`${value}%`, isRTL ? 'سرعة تصريف السلعة' : 'Sales Rotation']}
                  />
                  <Bar dataKey="turnoverRate" radius={isRTL ? [9, 0, 0, 9] : [0, 9, 9, 0]} barSize={12}>
                    {productMovementsData.slice(0, 8).map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.turnoverRate > 40 ? '#10b981' : entry.turnoverRate > 15 ? '#6366f1' : '#f59e0b'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Reports Table filtration menu bar */}
      <div className="rounded-3xl bg-[#f8fafc]/80 dark:bg-zinc-950/30 p-5 border border-indigo-50/50 dark:border-zinc-900/40 text-start">
        <div className="flex flex-col gap-3 md:flex-row md:items-center justify-between">
          <div>
            <h4 className="font-sans text-xs font-black text-gray-900 dark:text-white flex items-center gap-1.5">
              <BarChart3 className="h-4.5 w-4.5 text-[#10b981]" />
              <span>{UI.ledgerTitle}</span>
            </h4>
            <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500 mt-1">
              {UI.ledgerDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <input
                type="text"
                value={internalSearch}
                onChange={(e) => setInternalSearch(e.target.value)}
                placeholder={UI.searchPlaceholder}
                className="h-10 w-52 pr-8 pl-3 rounded-lg border border-indigo-100 bg-white text-[11px] font-sans text-gray-900 focus:border-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-[#111625] dark:text-white transition"
              />
              <Search className="absolute top-1/2 -translate-y-1/2 right-2.5 h-3.5 w-3.5 text-gray-400" />
              {internalSearch && (
                <button
                  onClick={() => setInternalSearch('')}
                  className="absolute top-1/2 -translate-y-1/2 left-2 flex h-5 w-5 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-400"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <select
              value={internalCategoryFilter}
              onChange={(e) => setInternalCategoryFilter(e.target.value)}
              className="h-10 px-3 text-[11px] font-sans text-gray-800 dark:text-zinc-200 border border-indigo-100 dark:border-zinc-800 rounded-lg bg-white dark:bg-[#111625] focus:outline-none cursor-pointer"
            >
              <option value="all">{UI.allCategories}</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            <button
              onClick={handleExportCSV}
              className="h-10 px-3.5 rounded-lg bg-indigo-55/40 hover:bg-indigo-100/60 border border-indigo-150 text-indigo-700 dark:bg-[#111625] dark:hover:bg-zinc-850 dark:border-zinc-800 dark:text-zinc-350 font-sans text-[11px] font-bold flex items-center gap-1.5 transition duration-150 cursor-pointer whitespace-nowrap"
              title={isRTL ? 'تحميل جدول البيانات (CSV)' : 'Download Ledger (CSV)'}
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-[#10b981]" />
              <span className="hidden sm:inline">{isRTL ? 'تحميل CSV' : 'Export CSV'}</span>
            </button>

            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="h-10 px-3.5 rounded-lg bg-emerald-55/40 hover:bg-emerald-100/65 border border-emerald-150/40 text-emerald-700 dark:bg-[#111625] dark:hover:bg-zinc-850 dark:border-zinc-800 dark:text-emerald-400 font-sans text-[11px] font-bold flex items-center gap-1.5 transition duration-150 cursor-pointer whitespace-nowrap"
              title={isRTL ? 'معاينة وطباعة التقرير (PDF)' : 'Preview & Print Report (PDF)'}
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{isRTL ? 'طباعة تقرير' : 'Print PDF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reports Ledger Grid view */}
      <div className="backdrop-blur-md overflow-hidden rounded-3xl bg-white dark:bg-[#111625] shadow-md border border-indigo-100 dark:border-zinc-805/50 text-start">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-xs">
            <thead>
              <tr className="border-b border-indigo-100 bg-indigo-100/40 text-[10.5px] font-bold text-gray-700 dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:text-zinc-300 uppercase tracking-wider">
                <th className="px-5 py-4 font-sans font-bold">{UI.thProduct}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.thSku}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thStock}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thSold}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thRefund}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thTurnover}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.thSpeed}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50/60 dark:divide-zinc-805/30 font-medium">
              {filteredReportsData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-gray-400 dark:text-zinc-500">
                    {UI.noRows}
                  </td>
                </tr>
              ) : (
                filteredReportsData.map((item) => {
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/[0.4] dark:hover:bg-zinc-900/10 transition duration-150">
                      <td className="px-5 py-3.5">
                        <div>
                          <span className="block font-sans font-bold text-gray-900 dark:text-white capitalize">{item.name}</span>
                          <span className="block text-[9px] text-gray-400 dark:text-zinc-500 font-bold uppercase mt-0.5">{item.category}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[10.5px] text-zinc-550 dark:text-zinc-400">
                        <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 border border-gray-200/50 dark:border-zinc-800/80">
                          {item.sku}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center font-mono font-black text-gray-700 dark:text-zinc-300">
                        {item.stock}
                      </td>
                      <td className="px-5 py-3.5 text-center font-mono font-black text-indigo-650 dark:text-indigo-400">
                        {item.sold}
                      </td>
                      <td className="px-5 py-3.5 text-center font-mono text-zinc-400">
                        {item.refunded > 0 ? (
                          <span className="text-emerald-555 dark:text-emerald-400 font-bold">+{item.refunded}</span>
                        ) : '0'}
                      </td>
                      <td className="px-5 py-3.5 text-center font-mono">
                        <div className="inline-flex items-center gap-1 bg-slate-50 dark:bg-zinc-900 px-2 py-0.5 rounded-full border border-gray-100 dark:border-zinc-800 text-[10px]">
                          <Percent className="h-3 w-3 text-indigo-400" />
                          <span className="font-bold text-gray-900 dark:text-zinc-100">{item.turnoverRate}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {item.turnoverRate > 40 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-650 dark:text-emerald-400 text-[9px] font-bold border border-emerald-500/15">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                            {isRTL ? 'حركة خاطفة 🔥' : 'Furious Demand 🔥'}
                          </span>
                        ) : item.turnoverRate > 15 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[9px] font-bold border border-indigo-500/15">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                            {isRTL ? 'طلب مستقر 📈' : 'Healthy Demand 📈'}
                          </span>
                        ) : item.sold > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[9px] font-bold border border-amber-500/15">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                            {isRTL ? 'حركة خاملة' : 'Slow Moving'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-500/10 text-gray-500 text-[9px] font-bold border border-gray-500/15">
                            <span className="h-1.5 w-1.5 rounded-full bg-gray-400 shrink-0" />
                            {isRTL ? 'راكد (بلا مبيعات)' : 'No Sales Registered'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* High-Fidelity Inventory & Logistics PDF Report Modal */}
      <AnimatePresence>
        {isPrintModalOpen && (
          <div
            id="print-inventory-modal-overlay"
            className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
            onClick={(e) => {
              if ((e.target as HTMLElement).id === 'print-inventory-modal-overlay') {
                setIsPrintModalOpen(false);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="bg-white dark:bg-[#0c0f17] border border-gray-150 dark:border-zinc-800/80 w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden text-start font-sans"
              dir={isRTL ? "rtl" : "ltr"}
            >
              {/* Header Controls */}
              <div className="px-6 py-4.5 bg-slate-50 dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between no-print-modal">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-emerald-500 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-black text-gray-800 dark:text-white uppercase tracking-wider">
                    {isRTL ? "عرض وتصدير تقرير حركة المخزون والسلع (PDF)" : "View & Export Stock Movement Report (PDF)"}
                  </h3>
                </div>
                
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isDownloadingPDF}
                    onClick={handleDownloadPDF}
                    className="h-9 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-sans text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-500/10 select-none disabled:opacity-75"
                  >
                    {isDownloadingPDF ? (
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <FileText className="h-4 w-4 text-emerald-250" />
                    )}
                    <span>{isRTL ? "تحميل PDF" : "Download PDF"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      window.focus();
                      setTimeout(() => {
                        window.print();
                      }, 100);
                    }}
                    className="h-9 px-3.5 rounded-xl bg-gray-150 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-gray-750 dark:text-zinc-200 font-sans text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-gray-250 dark:border-zinc-700"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{isRTL ? "طباعة" : "Print"}</span>
                  </button>

                  <button
                    onClick={() => setIsPrintModalOpen(false)}
                    className="h-9 w-9 rounded-xl bg-gray-200/50 hover:bg-gray-200 dark:bg-zinc-800/60 dark:hover:bg-zinc-850 flex items-center justify-center text-gray-550 hover:text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Report Preview Document */}
              <div className="p-6 overflow-y-auto max-h-[75vh] bg-slate-100 dark:bg-slate-950/40">
                <div 
                  id="printable-inventory-report-manifest" 
                  className="p-8 border border-slate-300 text-slate-900 bg-white rounded-2xl space-y-8 shadow-inner leading-normal"
                >
                  {/* Dynamic Print Styles specific for matching print layout perfectly on standard paper */}
                  <style dangerouslySetInnerHTML={{ __html: `
                    @media print {
                      body * {
                        visibility: hidden !important;
                      }
                      #print-inventory-modal-overlay, #print-inventory-modal-overlay * {
                        visibility: visible !important;
                      }
                      .no-print-modal, .no-print {
                        display: none !important;
                      }
                      #printable-inventory-report-manifest, #printable-inventory-report-manifest * {
                        visibility: visible !important;
                      }
                      #printable-inventory-report-manifest {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        border: none !important;
                        box-shadow: none !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        display: block !important;
                        background: white !important;
                        color: black !important;
                      }
                      .printable-card {
                        border: 1px solid #e2e8f0 !important;
                        background: white !important;
                        box-shadow: none !important;
                      }
                      .printable-header {
                        border-bottom: 2px solid #0f172a !important;
                        padding-bottom: 1rem !important;
                      }
                    }
                  `}} />

                  {/* Document Header Panel */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b-2 border-slate-900 printable-header">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="font-mono text-xs font-bold text-slate-500 tracking-widest uppercase">
                          {isRTL ? "منظومة إدارتي المتكاملة" : "EDARATY INTEGRATED PLATFORM"}
                        </span>
                      </div>
                      <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                        {isRTL ? "تقرير حركة وتحليل أداء المخزون والسلع" : "Product Inventory Performance & Movement Report"}
                      </h1>
                      <p className="text-xs text-slate-550 mt-1">
                        {isRTL ? "مؤشر قياس المبيعات، ومعدل دوران السلع، والكفاءة اللوجستية للمستودعات" : "Key analytics of inventory rotation speed and warehouse logistical status."}
                      </p>
                    </div>

                    <div className="text-start sm:text-end space-y-1 sm:space-y-1.5 min-w-[200px]">
                      <div className="font-mono text-[11px] font-bold text-slate-550 flex items-center justify-start sm:justify-end gap-1.52">
                        <span className="text-slate-400">{isRTL ? "تاريخ التصدير:" : "Export Date:"}</span>
                        <span className="text-slate-800 font-extrabold">
                          {new Date().toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] font-bold text-slate-550 flex items-center justify-start sm:justify-end gap-1.52">
                        <span className="text-slate-400">{isRTL ? "الرقم اللوجستي الموحد:" : "Inventory Audit Code:"}</span>
                        <span className="text-slate-800 font-extrabold">RPT-INV-{Math.floor(Date.now() / 100000)}</span>
                      </div>
                      <div className="inline-block px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-150 text-emerald-700 font-bold text-[10px] uppercase font-mono tracking-wider">
                        {isRTL ? "رسمي ومحدث" : "Official & Verified"}
                      </div>
                    </div>
                  </div>

                  {/* Highlight KPI Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 printable-card">
                      <span className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest mb-1 text-slate-500">
                        {isRTL ? "المنتج الأكثر طلباً" : "Most Demanded Product"}
                      </span>
                      <span className="font-sans text-xs font-black text-slate-900 block truncate leading-snug">
                        {topSellingProductLabel}
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 printable-card">
                      <span className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest mb-1 text-slate-500">
                        {isRTL ? "معدل دوران المخازن" : "Average Turnover Rate"}
                      </span>
                      <span className="font-mono text-sm sm:text-base font-black text-indigo-600 block">
                        {averageTurnoverRateVal}%
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 printable-card">
                      <span className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest mb-1 text-slate-500">
                        {isRTL ? "القطع المباعة بالكامل" : "Total Aggregated Sales"}
                      </span>
                      <span className="font-sans text-xs font-black text-slate-900 block">
                        {totalSoldUnits} {UI.pieces}
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 printable-card">
                      <span className="block text-[10px] font-bold text-slate-450 uppercase tracking-widest mb-1 text-slate-500">
                        {isRTL ? "الفئات والأقسام المستهدفة" : "Active Departments"}
                      </span>
                      <span className="font-sans text-xs font-black text-slate-900 block">
                        {categoryChartData.length} {isRTL ? "أقسام نشطة" : "Active Catalogs"}
                      </span>
                    </div>

                  </div>

                  {/* Summary commentary paragraph */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs leading-relaxed text-slate-650 printable-card">
                    <strong>{isRTL ? "ملاحظة تدقيق المخزون والوفرة:" : "Inventory Abundance Audit Note:"}</strong>{' '}
                    {isRTL 
                      ? `تم إصدار هذا التحليل تلقائياً استناداً إلى حركة المخزون والمبيعات المحدثة. يبلغ متوسط سرعة دوران البضائع حالياً ${averageTurnoverRateVal}٪، مما يشير إلى معدل تدفق لوجستي ${averageTurnoverRateVal > 30 ? 'ممتاز وسريع النمو' : 'مستقر ومتناسق مع التوريد'}. يوصى بمراقبة مستويات المنتجات ذات الطلب الخاطف لتجنب نفاد المخزون.`
                      : `This ledger was generated automatically based on current stock status and actual delivered purchase orders. Current general turnover rate is averaging ${averageTurnoverRateVal}%, signifying a ${averageTurnoverRateVal > 30 ? 'robust, high-velocity movement' : 'stable and balanced'}. It is highly advised to optimize reorder cycles for high demand items to prevent supply gaps.`
                    }
                  </div>

                  {/* Detailed Table for Printing */}
                  <div className="space-y-2">
                    <h2 className="text-xs font-black text-slate-800 tracking-wider uppercase mb-1 flex items-center gap-1">
                      <span>📋</span>
                      <span>{isRTL ? "مستند حركة السلع ومؤشرات الدوران التفصيلية" : "Detailed product supply rotation indexes"}</span>
                    </h2>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl printable-card">
                      <table className="w-full text-slate-900 text-[11px] sm:text-xs">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-250 text-slate-800 font-extrabold text-start">
                            <th className="px-4 py-2.5 text-start font-black">{isRTL ? 'المنتج والقسم' : 'Product & Catalog'}</th>
                            <th className="px-4 py-2.5 text-start font-black">{isRTL ? 'رمز الـ SKU' : 'SKU Code'}</th>
                            <th className="px-4 py-2.5 text-center font-black">{isRTL ? 'المخزون الحالي' : 'Stock Level'}</th>
                            <th className="px-4 py-2.5 text-center font-black">{isRTL ? 'الكمية المباعة' : 'Units Sold'}</th>
                            <th className="px-4 py-2.5 text-center font-black">{isRTL ? 'مرتجع / ملغي' : 'Refunds'}</th>
                            <th className="px-4 py-2.5 text-center font-black">{isRTL ? 'معدل الدوران' : 'Turnover Rate'}</th>
                            <th className="px-4 py-2.5 text-start font-black">{isRTL ? 'تقييم الطلب' : 'Status Evaluation'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-250">
                          {productMovementsData.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50 transition duration-150">
                              <td className="px-4 py-2.5 font-sans font-bold text-slate-900">
                                <span className="block">{item.name}</span>
                                <span className="block text-[9px] text-slate-450 font-bold uppercase mt-0.5">{item.category}</span>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[10px] text-slate-650">
                                {item.sku}
                              </td>
                              <td className="px-4 py-2.5 text-center font-mono font-bold text-slate-800">
                                {item.stock}
                              </td>
                              <td className="px-4 py-2.5 text-center font-mono font-bold text-slate-800">
                                {item.sold}
                              </td>
                              <td className="px-4 py-2.5 text-center font-mono text-slate-500">
                                {item.refunded}
                              </td>
                              <td className="px-4 py-2.5 text-center font-mono font-bold text-indigo-700">
                                {item.turnoverRate}%
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-[10px]">
                                {item.turnoverRate > 40 ? (
                                  <span className="text-emerald-700 font-extrabold">{isRTL ? '🔥 حركة خاطفة' : '🔥 Furious Demand'}</span>
                                ) : item.turnoverRate > 15 ? (
                                  <span className="text-indigo-650 font-bold">{isRTL ? '📈 طلب مستقر' : '📈 Healthy Demand'}</span>
                                ) : item.sold > 0 ? (
                                  <span className="text-amber-650 font-medium">{isRTL ? 'حركة خاملة' : 'Slow Moving'}</span>
                                ) : (
                                  <span className="text-slate-450">{isRTL ? 'راكد (بلا مبيعات)' : 'No Sales Registered'}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Document Footer Verification Seal */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 mt-6 border-t border-slate-300">
                    <div className="text-slate-450 font-mono text-[9px] select-none text-start sm:text-start leading-relaxed">
                      <div>{isRTL ? "مستند صادر رقمياً عن منصة إدارة المخازن وإدارة المبيعات المتكاملة." : "Automatically compiled by Edaraty Stock & Sales Intelligence platform."}</div>
                      <div>{isRTL ? "تم التحقق من بيانات المخزن والمستودع بالكامل وقابل للمراجعة اليدوية." : "All stock indexes are fully certified & valid for physical audit."}</div>
                    </div>
                    <div className="flex items-center gap-3 self-start sm:self-auto uppercase tracking-wide text-[9px] font-bold text-slate-600">
                      <div className="text-end font-mono">
                        <p className="text-slate-400">{isRTL ? "التوقيع والختم:" : "Authorized Seal:"}</p>
                        <p className="font-extrabold text-slate-800 tracking-wider mt-0.5 font-sans">{isRTL ? "إدارة المخازن واللوجستيات" : 'LOGISTICS DEPT.'}</p>
                      </div>
                      <div className="h-10 w-10 border-2 border-emerald-500 text-emerald-500 rounded-full flex items-center justify-center font-sans font-black text-[9px] rotate-[12deg] tracking-tight bg-emerald-50/20 shadow-inner">
                        {isRTL ? "تم المعاينة" : "AUDITED"}
                      </div>
                    </div>
                  </div>

                </div>
              </div>

              {/* Informational bottom hint */}
              <div className="px-6 py-3.5 bg-slate-50 dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800/60 text-[10px] text-gray-500 dark:text-zinc-400 font-bold tracking-wide text-center no-print-modal">
                {isRTL 
                  ? "💡 نصيحة: يمكنك حفظ التقرير كملف PDF رقمي عن طريق اختيار واجهة 'حفظ بتنسيق PDF' (Save as PDF) من نافذة خيارات الطباعة."
                  : "💡 Hint: You can easily save this document as a PDF file by choosing 'Save as PDF' from your browser's printer list interface."
                }
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
