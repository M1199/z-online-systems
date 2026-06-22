import React, { useState } from 'react';
import { X, Printer, Receipt, FileText, Calendar, DollarSign, Users, MapPin, Sparkles, Hash, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order } from '../types';

interface PrintOrdersReportModalProps {
  orders: Order[];
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
}

export default function PrintOrdersReportModal({
  orders,
  isOpen,
  onClose,
  language
}: PrintOrdersReportModalProps) {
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

      const element = document.getElementById('printable-manifest-report');
      if (!element) {
        setIsDownloadingPDF(false);
        return;
      }

      const fileDate = new Date().toISOString().split('T')[0];
      const opt = {
        margin: [12, 12, 12, 12],
        filename: isRTL ? `تقرير_المبيعات_والبوالص_${fileDate}.pdf` : `sales_orders_report_${fileDate}.pdf`,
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

  const totalRevenue = orders.reduce((sum, o) => sum + o.price, 0);

  // Generate mock barcode blocks for visual authenticity in invoices
  const renderMockBarcode = (id: string) => {
    const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const barsCount = 35;
    const bars = [];
    for (let i = 0; i < barsCount; i++) {
      const isThick = ((hash + i) * 17) % 5 > 2;
      bars.push(
        <div 
          key={i} 
          className={`h-9 bg-slate-950 inline-block ${isThick ? 'w-1 ml-[1px]' : 'w-0.5 ml-[1.5px]'}`}
        />
      );
    }
    return (
      <div className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-350 rounded-lg">
        <div className="flex items-center justify-center select-none" aria-hidden="true">
          {bars}
        </div>
        <div className="mt-1 font-mono text-[10px] font-bold text-slate-800">
          *{id.toUpperCase()}*
        </div>
      </div>
    );
  };

  const getProvinceCode = (province: string) => {
    const raw = province.trim();
    if (raw.includes('القاهرة') || raw.toLowerCase().includes('cairo')) return 'CAI';
    if (raw.includes('الجيزة') || raw.toLowerCase().includes('giza')) return 'GIZ';
    if (raw.includes('الإسكندرية') || raw.toLowerCase().includes('alex')) return 'ALX';
    if (raw.includes('القليوبية') || raw.toLowerCase().includes('qalyubia')) return 'QAL';
    if (raw.includes('المنوفية') || raw.toLowerCase().includes('menofia')) return 'MNF';
    return 'EGP';
  };

  return (
    <AnimatePresence>
      <div 
        id="print-report-modal-overlay"
        className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
        onClick={(e) => {
          if ((e.target as HTMLElement).id === 'print-report-modal-overlay') onClose();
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
          {/* Header Controls */}
          <div className="px-6 py-4.5 bg-slate-50 dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-gray-800 dark:text-white uppercase tracking-wider">
                {isRTL ? "تصدير وطباعة تقرير المبيعات" : "Export & Print Sales Report"}
              </h3>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isDownloadingPDF}
                onClick={handleDownloadPDF}
                className="h-9 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-750 text-white font-sans text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-indigo-500/10 select-none disabled:opacity-75"
              >
                {isDownloadingPDF ? (
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <FileText className="h-4 w-4 text-indigo-200" />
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
                id="close-print-report-btn"
                onClick={onClose}
                className="h-9 w-9 rounded-xl bg-gray-200/50 hover:bg-gray-200 dark:bg-zinc-800/60 dark:hover:bg-zinc-850 flex items-center justify-center text-gray-550 hover:text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Report Preview Document */}
          <div className="p-6 overflow-y-auto max-h-[75vh] bg-slate-100 dark:bg-slate-950/40">
            
            <div 
              id="printable-manifest-report" 
              className="p-8 border border-slate-300 text-slate-900 bg-white rounded-2xl space-y-8 shadow-inner leading-normal"
            >
              {/* CSS rules embedded specifically to style correct paper layouts & hiding other elements on window.print() */}
              <style>{`
                @media print {
                  body {
                    visibility: hidden !important;
                    background: white !important;
                  }
                  #printable-manifest-report {
                    visibility: visible !important;
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    box-shadow: none !important;
                    padding: 0 !important;
                    color: black !important;
                    background: white !important;
                  }
                  .page-break {
                    page-break-before: always !important;
                    break-before: page !important;
                    height: 0;
                    margin: 0;
                    border: none;
                  }
                  .no-print {
                    display: none !important;
                  }
                }
              `}</style>

              {/* Page 1 (Manifest Summary List) */}
              <div className="space-y-6">
                {/* Visual Report Header */}
                <div className="flex flex-col sm:flex-row items-center justify-between border-b-2 border-slate-900 pb-5 gap-4">
                  <div className="text-center sm:text-start space-y-1">
                    <div className="flex items-center justify-center sm:justify-start gap-2 text-indigo-700">
                      <Receipt className="h-6 w-6 text-slate-950" />
                      <span className="font-sans text-xl font-black tracking-tighter uppercase text-slate-950">
                        {isRTL ? "التقرير التنفيذي لبيانات الشحن والمبيعات" : "Executive Shipping & Sales Manifesto"}
                      </span>
                    </div>
                    <p className="font-sans text-xs font-bold text-slate-500">
                      {isRTL ? "مستند رسمي معتمد وتفاصيل عمليات التسليم والأقسام" : "OFFICIAL CARGO MANIFEST & DELIVERIES DIRECTORY"}
                    </p>
                  </div>

                  <div className="space-y-1 text-center sm:text-end">
                    <div className="text-xs font-black text-slate-900">
                      {isRTL ? "تاريخ التصدير:" : "Export Date:"} <span className="font-mono font-medium">{new Date().toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { dateStyle: 'long' })}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isRTL ? "معرف التقرير المتغير:" : "Manifest ID:"} <span className="font-mono">RPT-{Math.floor(100000 + Math.random() * 900000)}</span>
                    </div>
                  </div>
                </div>

                {/* Grid stats overview in the report */}
                <div className="grid grid-cols-3 gap-4 pb-1">
                  <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">
                      {isRTL ? "إجمالي الشحنات المدرجة" : "TOTAL LOGGED SHIPMENTS"}
                    </span>
                    <strong className="text-lg font-black text-slate-950 block">
                      {orders.length}
                    </strong>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">
                      {isRTL ? "مجموع قيمة السلع والفواتير" : "TOTAL INVOICES VALUE"}
                    </span>
                    <strong className="text-lg font-black text-slate-950 block">
                      {totalRevenue.toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                    </strong>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-center space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">
                      {isRTL ? "متوسط قيمة الطلب" : "AVERAGE VOUCHER BILL"}
                    </span>
                    <strong className="text-lg font-black text-slate-950 block">
                      {orders.length > 0 ? Math.round(totalRevenue / orders.length).toLocaleString() : 0} {isRTL ? "ج.م" : "EGP"}
                    </strong>
                  </div>
                </div>

                {/* Master tabular data list */}
                <div className="border border-slate-300 rounded-xl overflow-hidden">
                  <table className="w-full border-collapse text-start text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                        <th className="px-4 py-3 font-sans">{isRTL ? "رقم الطلب" : "Order ID"}</th>
                        <th className="px-4 py-3 font-sans">{isRTL ? "اسم العميل" : "Customer Name"}</th>
                        <th className="px-4 py-3 font-sans">{isRTL ? "رقم الهاتف" : "Phone"}</th>
                        <th className="px-4 py-3 font-sans">{isRTL ? "المحافظة" : "Province"}</th>
                        <th className="px-4 py-3 font-sans">{isRTL ? "المنتج الإلكتروني" : "Product"}</th>
                        <th className="px-4 py-3 font-sans">{isRTL ? "السعر" : "Price"}</th>
                        <th className="px-4 py-3 font-sans text-center">{isRTL ? "الحالة" : "Status"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-800">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2.5 font-mono font-bold text-indigo-700 text-[11px]">{o.id}</td>
                          <td className="px-4 py-2.5 font-sans font-semibold">{o.customerName}</td>
                          <td className="px-4 py-2.5 font-mono" dir="ltr">{o.phone}</td>
                          <td className="px-4 py-2.5 font-sans justify-center">{o.province}</td>
                          <td className="px-4 py-2.5 font-sans max-w-[140px] truncate" title={o.product}>{o.product}</td>
                          <td className="px-4 py-2.5 font-mono font-black">{o.price.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</td>
                          <td className="px-4 py-2.5 text-center font-sans">
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 border border-slate-200">
                              {isRTL ? o.status === 'new' ? 'جديد' : o.status === 'confirmed' ? 'مؤكد' : o.status === 'shipped' ? 'جاري الشحن' : o.status === 'delivered' ? 'تم التسليم' : o.status === 'returned' ? 'مرتجع' : 'ملغي' : o.status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Notes footer for page 1 */}
                <div className="text-start mt-4 pt-4 border-t border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400">
                    {isRTL 
                      ? "تنبيـه هام: يعتبر هذا التزييل مستنداً إدارياً داخلياً لعمليات تدقيق التوصيل. يُرجى مراجعة بوالص الشحن الفردية المدرجة بالصفحات التالية."
                      : "CONFIDENTIAL SHIPPING MANIFEST. Please align with the individual dynamic Airway Bills (AWB) rendered below for delivery compliance."}
                  </p>
                </div>
              </div>

              {/* Page 2+ (Individual Dynamic Invoices / Shipping Labels) */}
              {orders.map((order, ind) => (
                <div key={order.id} className="page-break pt-8 space-y-5">
                  <div className="text-center pb-2 border-b border-dashed border-slate-300 no-print flex items-center justify-between">
                    <span className="text-xs text-indigo-600 font-bold flex items-center gap-1">
                      <Sparkles className="h-3 w-3 animate-pulse" />
                      {isRTL ? `بوليصة شحن مستقلة رقم [${ind + 1}]` : `Separate Invoice Voucher #${ind + 1}`}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Break Page for PDF Document
                    </span>
                  </div>

                  <div className="p-6 border-2 border-slate-900 text-slate-900 bg-white rounded-2xl space-y-5">
                    {/* Header: Express label and code */}
                    <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 gap-4">
                      <div className="space-y-0.5 text-start">
                        <div className="flex items-center gap-1.5 text-indigo-700">
                          <Receipt className="h-5 w-5 text-slate-950" />
                          <span className="font-sans text-base font-black tracking-tight uppercase text-slate-950">
                            {isRTL ? "بوليصة شحن وتوصيل سريعة" : "Express Airway Bill (Invoice)"}
                          </span>
                        </div>
                        <p className="font-sans text-[9px] font-bold text-slate-500 uppercase tracking-wide">
                          {isRTL ? "شحنة بريدية تجارية مسجلة بالنظام" : "REGISTERED INVOICED PARCEL"}
                        </p>
                      </div>

                      <div className="bg-slate-950 text-white font-sans text-xs font-black px-4.5 py-1.5 rounded-lg text-center select-none">
                        {getProvinceCode(order.province)} - {order.province}
                      </div>
                    </div>

                    {/* Deterministic Barcode render */}
                    <div className="py-0.5">
                      {renderMockBarcode(order.id)}
                    </div>

                    {/* Customer & Package detailed tables */}
                    <div className="grid grid-cols-2 gap-4 border-b border-t border-dashed border-slate-300 py-4 text-xs font-sans">
                      <div className="space-y-1.5 text-start">
                        <div className="text-[10px] uppercase font-black text-slate-500 tracking-wide">
                          {isRTL ? "المرسل إليه (المستلم)" : "Consignee (Recipient)"}
                        </div>
                        <div className="font-black text-slate-900 text-[13px]">{order.customerName}</div>
                        <div className="font-mono font-bold text-slate-700">{order.phone}</div>
                        <div className="text-slate-600 flex items-center gap-1 leading-relaxed">
                          <MapPin className="h-3 w-3 text-red-500 shrink-0" />
                          <span>{order.province}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-end">
                        <div className="text-[10px] uppercase font-black text-slate-500 tracking-wide">
                          {isRTL ? "بيانات السلعة والشحنة" : "Product & Voucher Summary"}
                        </div>
                        <div className="font-black text-slate-950 text-[13px] max-w-[170px] ml-auto truncate" title={order.product}>
                          {order.product}
                        </div>
                        
                        <div className="text-[10px] text-slate-500">
                          {isRTL ? "حالة الدفع:" : "Payment Mode:"} <strong>COD - {isRTL ? "الدفع عند الاستلام" : "Cash On Delivery"}</strong>
                        </div>
                        
                        <div className="mt-1 flex items-center justify-end gap-1 text-slate-950">
                          <span className="text-[10px] text-slate-500 font-bold">{isRTL ? "المبلغ المطلوب تحصيله:" : "Amount to Collect:"}</span>
                          <strong className="text-base font-extrabold text-indigo-700">{order.price.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Bottom disclaimer & instructions for routing/couriers */}
                    <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 pt-1 leading-normal">
                      <div className="text-start">
                        {isRTL 
                          ? "ملاحظات لشركة الشحن: يرجى فحص ومعاينة المنتج قبل التوصيل وقبول السداد كاش." 
                          : "Courier note: Check parcel with the client before collecting the COD amount."}
                      </div>
                      <div className="text-end font-mono">
                        Page {ind + 2} / {orders.length + 1}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

            </div>
          </div>

          {/* Footer warning info */}
          <div className="p-4 px-6 bg-slate-50 dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-805 text-center">
            <p className="font-sans text-[11px] font-medium text-gray-500 dark:text-gray-400">
              {isRTL 
                ? "💡 نصيحة: عند تشغيل شاشة معاينة الطباعة، اختر المخرج كملف 'حفظ بتنسيق PDF' للتصدير المباشر بجودتها العالية وسرعة فائقة."
                : "💡 Tip: Save directly to a local high-quality PDF by configuring the destination as 'Save to PDF' in your browser print setup window."}
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
