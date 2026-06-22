import React, { useState } from 'react';
import { X, Printer, Receipt, FileText, Calendar, DollarSign, Users, MapPin, Sparkles, TrendingUp, CheckCircle, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order } from '../types';

interface PrintMonthlyReportModalProps {
  orders: Order[];
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
}

export default function PrintMonthlyReportModal({
  orders,
  isOpen,
  onClose,
  language
}: PrintMonthlyReportModalProps) {
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  if (!isOpen) return null;

  const isRTL = language === 'ar';

  const handlePrint = () => {
    window.focus();
    setTimeout(() => {
      window.print();
    }, 100);
  };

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

      const element = document.getElementById('printable-monthly-report');
      if (!element) {
        setIsDownloadingPDF(false);
        return;
      }

      const fileDate = new Date().toISOString().split('T')[0];
      const opt = {
        margin: [12, 12, 12, 12],
        filename: isRTL ? `التقرير_الشهري_وحركة_المبيعات_${fileDate}.pdf` : `monthly_sales_orders_statement_${fileDate}.pdf`,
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
      console.error("Monthly PDF download failed:", err);
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  // Calculations based on orders
  const totalOrdersCount = orders.length;
  const totalRevenue = orders.reduce((sum, o) => sum + o.price, 0);
  const avgOrderPrice = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;

  // Status counters
  const statusCounts = orders.reduce((acc, o) => {
    const status = o.status || 'new';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const deliveredCount = statusCounts['delivered'] || 0;
  const cancelledCount = statusCounts['cancelled'] || 0;
  const confirmedCount = statusCounts['confirmed'] || 0;
  const shippedCount = statusCounts['shipped'] || 0;
  const newCount = statusCounts['new'] || 0;

  const deliverySuccessRate = totalOrdersCount > 0 
    ? Math.round((deliveredCount / totalOrdersCount) * 100) 
    : 0;

  // Find unique products ranking
  const productPerformance = orders.reduce((acc, o) => {
    const pName = o.product || (isRTL ? "منتج غير محدد" : "Unknown Product");
    if (!acc[pName]) {
      acc[pName] = { count: 0, revenue: 0 };
    }
    acc[pName].count += 1;
    acc[pName].revenue += o.price;
    return acc;
  }, {} as Record<string, { count: number; revenue: number }>);

  const topProducts = Object.entries(productPerformance)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Find province performance
  const provincePerformance = orders.reduce((acc, o) => {
    const provName = o.province || (isRTL ? "غير محدد" : "Unknown");
    if (!acc[provName]) {
      acc[provName] = { count: 0, revenue: 0 };
    }
    acc[provName].count += 1;
    acc[provName].revenue += o.price;
    return acc;
  }, {} as Record<string, { count: number; revenue: number }>);

  const topProvinces = Object.entries(provincePerformance)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Extract date range for display
  const getReportPeriod = () => {
    if (orders.length === 0) return isRTL ? 'لا تتوفر طلبات' : 'No Data';
    
    // Sort orders by date to find start and end
    const dates = orders
      .map(o => new Date(o.rawDate || o.date))
      .filter(d => !isNaN(d.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());

    if (dates.length === 0) {
      return isRTL ? 'الفترة الزمنية الحالية' : 'Current Period';
    }

    const start = dates[0];
    const end = dates[dates.length - 1];

    const formatOpts = { month: 'long' as const, year: 'numeric' as const };
    const monthName = start.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', formatOpts);

    const hasSameMonthAndYear = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();

    if (hasSameMonthAndYear) {
      return isRTL ? `شهر ${monthName}` : `Month of ${monthName}`;
    } else {
      const startStr = start.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short' });
      const endStr = end.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
      return isRTL ? `من ${startStr} إلى ${endStr}` : `From ${startStr} to ${endStr}`;
    }
  };

  return (
    <AnimatePresence>
      <div 
        id="print-monthly-report-overlay"
        className="fixed inset-0 z-[1100] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
        onClick={(e) => {
          if ((e.target as HTMLElement).id === 'print-monthly-report-overlay') onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="bg-white dark:bg-[#0c0f17] border border-gray-150 dark:border-zinc-800/80 w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden text-start font-sans"
          dir={isRTL ? "rtl" : "ltr"}
        >
          {/* Header Action panel */}
          <div className="px-6 py-4.5 bg-slate-50 dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-gray-800 dark:text-white uppercase tracking-wider">
                {isRTL ? "تصدير وطباعة التقرير الشهري" : "Export & Print Monthly Report"}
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
                onClick={handlePrint}
                className="h-9 px-3.5 rounded-xl bg-gray-150 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-gray-750 dark:text-zinc-200 font-sans text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-gray-250 dark:border-zinc-700"
              >
                <Printer className="h-4 w-4" />
                <span>{isRTL ? "طباعة" : "Print"}</span>
              </button>

              <button
                onClick={onClose}
                className="h-9 w-9 rounded-xl bg-gray-200/50 hover:bg-gray-200 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 flex items-center justify-center text-gray-550 hover:text-gray-750 dark:text-gray-300 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Paper View Container */}
          <div className="p-6 overflow-y-auto max-h-[75vh] bg-slate-100 dark:bg-slate-950/40">
            
            <div 
              id="printable-monthly-report" 
              className="p-8 border border-slate-300 text-slate-900 bg-white rounded-2xl space-y-8 shadow-inner leading-normal"
            >
              <style>{`
                @media print {
                  body {
                    visibility: hidden !important;
                    background: white !important;
                    color: black !important;
                  }
                  #printable-monthly-report {
                    visibility: visible !important;
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    box-shadow: none !important;
                    padding: 20px !important;
                    color: black !important;
                    background: white !important;
                    border: none !important;
                  }
                  .no-print {
                    display: none !important;
                  }
                  .page-break {
                    page-break-before: always !important;
                    break-before: page !important;
                  }
                  table {
                    page-break-inside: auto;
                  }
                  tr {
                    page-break-inside: avoid;
                    page-break-after: auto;
                  }
                }
              `}</style>

              {/* SECTION 1: REPORT HEADER */}
              <div className="flex flex-col sm:flex-row items-center justify-between border-b-4 border-slate-900 pb-5 gap-4">
                <div className="text-center sm:text-start space-y-1.5">
                  <div className="flex items-center justify-center sm:justify-start gap-2.5">
                    <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                    <div>
                      <h1 className="font-sans text-xl md:text-2xl font-black tracking-tight text-slate-950 uppercase">
                        {isRTL ? "تقرير الأداء والمبيعات الشهري المعتمد" : "Certified Monthly Sales & Performance Report"}
                      </h1>
                      <p className="font-sans text-[11px] font-bold text-indigo-700 tracking-wide">
                        {isRTL ? "منصة إدارة الطلبات والمخازن الذكية للمتاجر الإلكترونية" : "E-COMMERCE ORDER MANAGEMENT SYSTEM"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-center sm:text-end space-y-1 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl min-w-[200px]">
                  <div className="text-xs font-bold text-slate-500 uppercase">
                    {isRTL ? "الفترة المالية للتقرير" : "REPORT PERIOD"}
                  </div>
                  <div className="text-sm font-black text-slate-950">
                    {getReportPeriod()}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {isRTL ? "تاريخ التصدير:" : "Exported on:"} {new Date().toLocaleDateString(isRTL ? 'ar-EG' : 'en-US')}
                  </div>
                </div>
              </div>

              {/* SECTION 2: METRICS & KPIS */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="border border-slate-300 p-4 rounded-2xl text-center space-y-1.5 bg-slate-50/55">
                  <span className="text-[10px] tracking-wider uppercase font-black text-slate-500 block">
                    {isRTL ? "إجمالي الطلبات" : "TOTAL REQUESTED"}
                  </span>
                  <div className="text-2xl font-black text-slate-950 block">
                    {totalOrdersCount}
                  </div>
                  <span className="text-[10px] text-slate-400 block font-semibold">
                    {isRTL ? `${newCount} بانتظار التأكيد` : `${newCount} pending confirmation`}
                  </span>
                </div>

                <div className="border border-slate-300 p-4 rounded-2xl text-center space-y-1.5 bg-slate-50/55">
                  <span className="text-[10px] tracking-wider uppercase font-black text-slate-500 block">
                    {isRTL ? "المبيعات الإجمالية" : "TOTAL REVENUE"}
                  </span>
                  <div className="text-2xl font-black text-indigo-700 block">
                    {totalRevenue.toLocaleString()} <span className="text-xs font-bold text-slate-900">{isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                  <span className="text-[10px] text-emerald-600 block font-bold">
                    {isRTL ? `ناجحة وعالقة للشحن` : `Successful COD volume`}
                  </span>
                </div>

                <div className="border border-slate-300 p-4 rounded-2xl text-center space-y-1.5 bg-slate-50/55">
                  <span className="text-[10px] tracking-wider uppercase font-black text-slate-500 block">
                    {isRTL ? "معدل نجاح التوصيل" : "DELIVERY SUCCESS"}
                  </span>
                  <div className="text-2xl font-black text-emerald-600 block">
                    {deliverySuccessRate}%
                  </div>
                  <span className="text-[10px] text-slate-400 block font-semibold">
                    {isRTL ? `تم تسليم ${deliveredCount} شحنة` : `${deliveredCount} parcels delivered`}
                  </span>
                </div>

                <div className="border border-slate-300 p-4 rounded-2xl text-center space-y-1.5 bg-slate-50/55">
                  <span className="text-[10px] tracking-wider uppercase font-black text-slate-500 block">
                    {isRTL ? "متوسط المبيعات / الطلب" : "AVG ORDER VALUE"}
                  </span>
                  <div className="text-2xl font-black text-slate-950 block">
                    {avgOrderPrice.toLocaleString()} <span className="text-xs font-bold text-slate-500">{isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                  <span className="text-[10px] text-red-500 block font-semibold">
                    {isRTL ? `نسبة الارتجاع ${totalOrdersCount > 0 ? Math.round((cancelledCount / totalOrdersCount) * 100) : 0}%` : `${totalOrdersCount > 0 ? Math.round((cancelledCount / totalOrdersCount) * 100) : 0}% cancellation`}
                  </span>
                </div>
              </div>

              {/* SECTION 3: KEY PERFORMANCE BREAKDOWNS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {/* 3a: Top Volume Products */}
                <div className="border border-slate-200 p-5 rounded-2xl space-y-3.5 bg-slate-50/30">
                  <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-200 pb-2 flex items-center gap-1.5">
                    <span className="text-base">📦</span>
                    <span>{isRTL ? "أكثر خمسة منتجات مبيعاً" : "Top 5 Selling Products"}</span>
                  </h3>
                  <div className="space-y-2.5">
                    {topProducts.map((p, idx) => (
                      <div key={p.name} className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-800 max-w-[200px] truncate">
                          {idx + 1}. {p.name}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-slate-500">{p.count} {isRTL ? "طلب" : "orders"}</span>
                          <strong className="font-mono text-slate-950 text-end w-20">{p.revenue.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</strong>
                        </div>
                      </div>
                    ))}
                    {topProducts.length === 0 && (
                      <div className="text-center py-4 text-xs italic text-slate-400">{isRTL ? "لا توجد بيانات" : "No product data"}</div>
                    )}
                  </div>
                </div>

                {/* 3b: Top Performing Provinces */}
                <div className="border border-slate-200 p-5 rounded-2xl space-y-3.5 bg-slate-50/30">
                  <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-200 pb-2 flex items-center gap-1.5">
                    <span className="text-base">📍</span>
                    <span>{isRTL ? "توزيع حجم المبيعات بالمحافظات" : "Top 5 Province Distributions"}</span>
                  </h3>
                  <div className="space-y-2.5">
                    {topProvinces.map((prov, idx) => (
                      <div key={prov.name} className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-800">
                          {idx + 1}. {prov.name}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-slate-500">{prov.count} {isRTL ? "طلب" : "orders"}</span>
                          <strong className="font-mono text-slate-950 text-end w-20">{prov.revenue.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</strong>
                        </div>
                      </div>
                    ))}
                    {topProvinces.length === 0 && (
                      <div className="text-center py-4 text-xs italic text-slate-400">{isRTL ? "لا توجد بيانات" : "No province data"}</div>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 4: FULL DETAILED STATEMENT OF ORDERS */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-200 pb-2 flex items-center gap-1.5">
                  <span className="text-base">📋</span>
                  <span>{isRTL ? "كشف تفصيلي بجدول عمليات العمليات والطلبات المدرجة للفترة" : "Statement of Processed Orders Ledger"}</span>
                </h3>

                <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                  <table className="w-full border-collapse text-start text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                        <th className="px-3 py-2.5 font-sans whitespace-nowrap">{isRTL ? "التاريخ" : "Date"}</th>
                        <th className="px-3 py-2.5 font-sans whitespace-nowrap">{isRTL ? "رقم الطلب" : "Order ID"}</th>
                        <th className="px-3 py-2.5 font-sans">{isRTL ? "العميل" : "Customer"}</th>
                        <th className="px-3 py-2.5 font-sans">{isRTL ? "الهاتف" : "Phone"}</th>
                        <th className="px-3 py-2.5 font-sans">{isRTL ? "المحافظة" : "Province"}</th>
                        <th className="px-3 py-2.5 font-sans">{isRTL ? "المنتج" : "Product"}</th>
                        <th className="px-3 py-2.5 font-sans whitespace-nowrap text-end">{isRTL ? "السعر" : "Price"}</th>
                        <th className="px-3 py-2.5 font-sans text-center whitespace-nowrap">{isRTL ? "الحالة" : "Status"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-800">
                      {orders.map((o) => {
                        const dateObj = new Date(o.rawDate || o.date);
                        const formattedDate = !isNaN(dateObj.getTime())
                          ? dateObj.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: '2-digit', day: '2-digit' })
                          : '-';

                        return (
                          <tr key={o.id} className="hover:bg-slate-50/50">
                            <td className="px-3 py-2 font-mono whitespace-nowrap">{formattedDate}</td>
                            <td className="px-3 py-2 font-mono font-bold text-indigo-700">{o.id}</td>
                            <td className="px-3 py-2 font-sans font-semibold max-w-[110px] truncate" title={o.customerName}>{o.customerName}</td>
                            <td className="px-3 py-2 font-mono" dir="ltr">{o.phone}</td>
                            <td className="px-3 py-2 font-sans">{o.province}</td>
                            <td className="px-3 py-2 font-sans max-w-[130px] truncate" title={o.product}>{o.product}</td>
                            <td className="px-3 py-2 font-mono font-black text-end whitespace-nowrap">{o.price.toLocaleString()} {isRTL ? "ج" : "EGP"}</td>
                            <td className="px-3 py-2 text-center font-sans whitespace-nowrap">
                              <span className={`inline-block px-1.5 py-0.5 rounded-[3px] text-[9px] font-bold border ${
                                o.status === 'delivered' 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-250' 
                                  : o.status === 'cancelled'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : o.status === 'confirmed'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : o.status === 'shipped'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}>
                                {isRTL 
                                  ? o.status === 'new' ? 'جديد' : o.status === 'confirmed' ? 'مؤكد' : o.status === 'shipped' ? 'جاري الشحن' : o.status === 'delivered' ? 'تم التسليم' : o.status === 'returned' ? 'مرتجع' : 'ملغي' 
                                  : o.status.toUpperCase()
                                }
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {orders.length === 0 && (
                        <tr>
                          <td colSpan={8} className="text-center py-6 text-gray-400 italic">
                            {isRTL ? "لا توجد طلبات مدرجة في هذه الفترة الزمنية" : "No orders matching target period."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION 5: APPROVALS & SIGNATURE FOOTER */}
              <div className="pt-8 border-t border-slate-300 grid grid-cols-3 gap-6 text-xs text-slate-700 font-sans">
                <div className="text-center space-y-6">
                  <div>{isRTL ? "إعداد المراجعة (الحسابات)" : "Statement Auditor"}</div>
                  <div className="border-b border-slate-300 w-32 mx-auto h-5"></div>
                  <div className="text-[10px] text-slate-400">{isRTL ? "التوقيع والتاريخ" : "Signature & Date"}</div>
                </div>

                <div className="text-center space-y-6">
                  <div>{isRTL ? "الختم الرسمي للمؤسسة" : "Official Seal"}</div>
                  <div className="h-14 w-14 rounded-full border-2 border-dashed border-slate-400 mx-auto flex items-center justify-center text-[8px] text-slate-400 select-none">
                    {isRTL ? "مستند معتمد" : "APPROVED"}
                  </div>
                  <div className="text-[10px] text-slate-400">{isRTL ? "ختم التطابق" : "Seal Box"}</div>
                </div>

                <div className="text-center space-y-6">
                  <div>{isRTL ? "اعتماد المدير المسؤول" : "General Executive Manager"}</div>
                  <div className="border-b border-slate-300 w-32 mx-auto h-5"></div>
                  <div className="text-[10px] text-slate-400">{isRTL ? "التوقيع والاعتماد" : "Authorization Signature"}</div>
                </div>
              </div>

              {/* Legal Disclaimer block */}
              <div className="pt-2 text-[9px] text-slate-400 text-center uppercase tracking-wider select-none leading-normal">
                {isRTL
                  ? "تحذير: هذا التقرير هو مستند حسابي وإحصائي داخلي رسمي يتم تنزيله مباشرة من قاعدة بيانات النظام الموثقة للتقارير الشهرية."
                  : "DISCLAIMER: This system output ledger is generated directly by verified admin credentials. All figures computed here represent real-time state compliance."
                }
              </div>

            </div>
          </div>

          {/* Tips info panel */}
          <div className="p-4 px-6 bg-slate-50 dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-850 text-center">
            <p className="font-sans text-[11px] font-medium text-gray-500 dark:text-gray-400">
              {isRTL 
                ? "💡 نصيحة: لحفظ الملف بكامل ألوانه وتنسيقه المالي وتفعيل اللغة العربية، في شاشة الطباعة المنبثقة اختر حفظ بتنسيق PDF أو Save as PDF."
                : "💡 Pro tip: To download and print as a high-fidelity vector document, choose Destination as 'Save to PDF' in the printer settings."}
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
