import React, { useState } from 'react';
import { X, Printer, Calendar, FileText, Download, TrendingUp, TrendingDown, Clock, Package, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import { Product } from '../types';

interface PrintProductReportModalProps {
  product: Product | null;
  movements: any[];
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
}

export default function PrintProductReportModal({
  product,
  movements,
  isOpen,
  onClose,
  language
}: PrintProductReportModalProps) {
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  if (!isOpen || !product) return null;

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

      const element = document.getElementById('printable-product-report');
      if (!element) {
        setIsDownloadingPDF(false);
        return;
      }

      const fileDate = new Date().toISOString().split('T')[0];
      const opt = {
        margin: [12, 12, 12, 12],
        filename: isRTL ? `حركة_المنتج_${product.sku}_${fileDate}.pdf` : `product_movement_${product.sku}_${fileDate}.pdf`,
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

  // Helper translations
  const UI = {
    title: isRTL ? "معاينة وطباعة تقرير حركة السلعة" : "Preview & Print Product Movement Report",
    downloadBtn: isRTL ? (isDownloadingPDF ? "جاري التحميل..." : "تحميل كملف PDF") : (isDownloadingPDF ? "Downloading..." : "Download PDF"),
    printBtn: isRTL ? "طباعة فورية" : "Print Document",
    docTitle: isRTL ? `كشف الحركة المخزنية التفصيلي` : `Detailed Stock Logistics Ledger`,
    skuLabel: isRTL ? "رمز السلعة (SKU):" : "Product SKU Code:",
    categoryLabel: isRTL ? "القسم الرئيسي:" : "Product Category:",
    currentStock: isRTL ? "الرصيد في المستودع:" : "Current Stock Level:",
    wholesalePrice: isRTL ? "سعر الجملة:" : "Wholesale Cost:",
    retailPrice: isRTL ? "سعر التجزئة / المعتمد:" : "Retail Value (EGP):",
    totalMovements: isRTL ? "إجمالي الحركات:" : "Total Movements Count:",
    additionsCount: isRTL ? "كميات مضافة (توريد / مرتجع):" : "Total Quantities Received (Restocks):",
    deductionsCount: isRTL ? "كميات ملقاة / مخفضة (مبيعات):" : "Total Quantities Dispatched (Sales):",
    dateGenerated: isRTL ? "تاريخ توليد الكشف:" : "Ledger Generated On:",
    systemNotice: isRTL 
      ? "* هذا الكشف يمثل تحليلاً تلقائياً لكافة حركات التوريد، التسوية اليدوية، والخصومات الناشرة من طلبات البيع المرتبطة بهذا الرمز." 
      : "* This document reflects dynamically logged inventory actions including manual stock refills, sales order deductions, and temporary items hold.",
    thOrderId: isRTL ? "رقم الطلب / المعاملة" : "Order / Trans ID",
    thQty: isRTL ? "الكمية" : "Quantity",
    thType: isRTL ? "الحركة والتفسير" : "Movement Justification",
    thDate: isRTL ? "تاريخ الحركة" : "Timestamp"
  };

  // Calculate statistics
  const totalReceived = movements
    .filter(m => m.type === 'refund' || m.type === 'restock' || m.type === 'addition' || m.type === 'manual_add')
    .reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);

  const totalDispatched = movements
    .filter(m => m.type === 'deduction' || m.type === 'manual_subtract')
    .reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);

  const totalHeld = movements
    .filter(m => m.type === 'reserved' || m.type === 'hold')
    .reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);

  const finalWholesalePrice = product.wholesalePrice !== undefined ? product.wholesalePrice : Math.round(product.price * 0.7);

  return (
    <div 
      id="product-print-modal-overlay"
      className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
      onClick={(e) => {
        if ((e.target as HTMLElement).id === 'product-print-modal-overlay') onClose();
      }}
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-slate-800 p-5 md:p-8 space-y-6 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto no-print">
        
        {/* Modal interactive Action Header (Hidden during actual Print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-150 dark:border-slate-800 pb-4 no-print text-start">
          <div>
            <h3 className="font-sans text-xs font-black text-gray-900 dark:text-white flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-indigo-500" />
              {UI.title}
            </h3>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
              {isRTL ? "عاين، اطبع، أو قم بتحميل التقرير المخزني المالي كملف PDF تفصيلي للسلعة الحالية." : "Export the ledger sheet containing chronological details of standard retail activity."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Download PDF button */}
            <button
              onClick={handleDownloadPDF}
              disabled={isDownloadingPDF}
              className="inline-flex h-9 items-center gap-1.5 px-4 rounded-xl bg-emerald-650 hover:bg-emerald-700 text-white font-sans font-bold text-xs transition duration-150 shadow-sm cursor-pointer disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{UI.downloadBtn}</span>
            </button>

            {/* Instant Print button */}
            <button
              onClick={handlePrint}
              className="inline-flex h-9 items-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans font-bold text-xs transition duration-150 shadow-sm cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{UI.printBtn}</span>
            </button>

            {/* Close modal */}
            <button
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-550 dark:text-zinc-400 transition cursor-pointer"
              title="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Paper Report Body Container */}
        <div 
          id="printable-product-report" 
          className="bg-white text-black p-6 md:p-10 rounded-2xl border border-gray-150 shadow-sm font-sans mx-auto text-start printable-report-sheet"
          style={{ direction: isRTL ? 'rtl' : 'ltr' }}
        >
          {/* CSS embedded rules exclusively target physical printing & reset dark colors */}
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              html, body {
                background: white !important;
                color: black !important;
              }
              body * {
                visibility: hidden;
              }
              #printable-product-report, #printable-product-report * {
                visibility: visible;
              }
              #printable-product-report {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                border: none !important;
                box-shadow: none !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              .no-print {
                display: none !important;
              }
            }
          `}} />

          {/* Report Document Header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-6 border-b-2 border-slate-900">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 bg-slate-950 text-white rounded-lg flex items-center justify-center font-bold">
                  📦
                </div>
                <span className="text-[13px] font-black uppercase tracking-widest text-slate-900">
                  {isRTL ? "مستودع المخزون الذكي" : "STOCKLOG SYSTEM"}
                </span>
              </div>
              <h1 className="font-sans text-xl font-black text-slate-900">
                {UI.docTitle}
              </h1>
              <p className="text-xs text-slate-550 mt-1">
                {isRTL ? `للأستاذ: ${product.name}` : `For product variant: ${product.name}`}
              </p>
            </div>

            <div className="text-right sm:text-end font-medium text-xs text-slate-650 space-y-1 sm:self-center">
              <div>
                <span className="font-bold text-slate-800">{UI.dateGenerated}</span>{' '}
                <span className="font-mono">{new Date().toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
              <div>
                <span className="font-bold text-slate-800">{isRTL ? "مستخرج للبريد:" : "Extracted for:"}</span>{' '}
                <span className="font-mono">attam811@gmail.com</span>
              </div>
              <div>
                <span className="font-bold text-slate-800">{isRTL ? "حالة المستند:" : "Status:"}</span>{' '}
                <span className="text-emerald-600 font-bold">{isRTL ? "معتمد ومحدث ✓" : "Verified & Live ✓"}</span>
              </div>
            </div>
          </div>

          {/* Product Identification Details Section */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-150">
            <div>
              <span className="block text-[9.5px] font-bold text-slate-400 uppercase tracking-wider">{UI.skuLabel}</span>
              <span className="font-mono text-sm font-black text-slate-900 block mt-0.5 select-all">{product.sku}</span>
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-slate-400 uppercase tracking-wider">{UI.categoryLabel}</span>
              <span className="text-sm font-bold text-slate-800 block mt-0.5">{isRTL ? product.categoryAr : product.categoryEn}</span>
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-slate-400 uppercase tracking-wider">{UI.wholesalePrice}</span>
              <span className="font-mono text-sm font-black text-slate-900 block mt-0.5">{(finalWholesalePrice).toLocaleString()} EGP</span>
            </div>
            <div>
              <span className="block text-[9.5px] font-bold text-slate-400 uppercase tracking-wider">{UI.retailPrice}</span>
              <span className="font-mono text-sm font-black text-indigo-650 block mt-0.5">{(product.price).toLocaleString()} EGP</span>
            </div>
          </div>

          {/* Highlight Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mt-6">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="h-9 w-9 bg-amber-500/10 text-amber-650 rounded-lg flex items-center justify-center text-lg font-bold">
                📋
              </div>
              <div>
                <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">{UI.totalMovements}</span>
                <span className="font-mono text-sm font-black text-slate-900 block mt-0.5">{movements.length}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="h-9 w-9 bg-emerald-500/10 text-emerald-600 rounded-lg flex items-center justify-center text-lg font-bold">
                +
              </div>
              <div>
                <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">{isRTL ? "إجمالي الوارد مسبقاً" : "Stock Inward"}</span>
                <span className="font-mono text-sm font-black text-emerald-600 block mt-0.5">+{totalReceived} {isRTL ? "قطعة" : "pcs"}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="h-9 w-9 bg-rose-500/10 text-rose-600 rounded-lg flex items-center justify-center text-lg font-bold fireward">
                -
              </div>
              <div>
                <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">{isRTL ? "إجمالي المنصرف" : "Stock Outward"}</span>
                <span className="font-mono text-sm font-black text-rose-600 block mt-0.5">-{totalDispatched} {isRTL ? "قطعة" : "pcs"}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="h-9 w-9 bg-indigo-500/10 text-indigo-600 rounded-lg flex items-center justify-center text-lg font-bold">
                📦
              </div>
              <div>
                <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest">{UI.currentStock}</span>
                <span className="font-mono text-sm font-black text-indigo-650 block mt-0.5">{product.stock} {isRTL ? "قطعة" : "pcs"}</span>
              </div>
            </div>
          </div>

          {/* Print Warning Hint / Metadata */}
          {product.stock <= product.minStock && (
            <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-800 font-bold">
              ⚠️ {isRTL 
                ? `تنبيه: مستوى المخزون الحالي (${product.stock}) منخفض عن مستوى الأمان المحدد للمنتج (${product.minStock})` 
                : `Security alert: Current stock (${product.stock}) is below safety limits thresholds (${product.minStock})`}
            </div>
          )}

          {/* Chronological movements log ledger table */}
          <div className="mt-6">
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-3">
              {isRTL ? "📋 جدول تتبع وتدقيق العمليات التاريخية" : "📋 Complete Chronological Movements Ledger"}
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full border-collapse text-start text-[11px] text-slate-800">
                <thead>
                  <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-start">
                    <th className="px-4 py-2.5 text-start font-bold">{isRTL ? "التاريخ والوقت" : "Timestamp / Date"}</th>
                    <th className="px-4 py-2.5 text-center font-bold">{UI.thOrderId}</th>
                    <th className="px-4 py-2.5 text-center font-bold">{UI.thQty}</th>
                    <th className="px-4 py-2.5 text-start font-bold">{UI.thType}</th>
                    <th className="px-4 py-2.5 text-center font-bold">{isRTL ? "سعر القطعة" : "Unit Price"}</th>
                    <th className="px-4 py-2.5 text-center font-bold">{isRTL ? "القيمة الكلية" : "Total Evaluation"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                  {movements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-bold">
                        {isRTL ? "لا توجد حركات مسجلة تتبع لـ SKU هذا" : "No logistic movements recorded for this SKU catalog."}
                      </td>
                    </tr>
                  ) : (
                    movements.map((move, index) => {
                      const totalMoveVal = (move.retailPrice || product.price) * move.quantity;

                      return (
                        <tr key={move.id || index} className="hover:bg-slate-50 transition">
                          {/* Date and Time */}
                          <td className="px-4 py-3 font-mono text-slate-650">
                            {move.date}
                          </td>

                          {/* Reference ID */}
                          <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                            #{move.orderId || 'MANUAL'}
                          </td>

                          {/* Action quantity */}
                          <td className="px-4 py-3 text-center font-mono font-black">
                            {move.type === 'deduction' || move.type === 'manual_subtract' ? (
                              <span className="text-rose-600">-{move.quantity}</span>
                            ) : move.type === 'refund' || move.type === 'restock' || move.type === 'addition' || move.type === 'manual_add' ? (
                              <span className="text-emerald-600">+{move.quantity}</span>
                            ) : (
                              <span className="text-amber-500">~{move.quantity}</span>
                            )}
                          </td>

                          {/* Movement label */}
                          <td className="px-4 py-3 text-slate-700">
                            <span className="font-bold underline text-slate-800 mr-1 ml-1">
                              {move.type === 'deduction' 
                                ? (isRTL ? 'خصم مخازن [مبيعات]' : 'Sales Outward') 
                                : move.type === 'refund' 
                                ? (isRTL ? 'إيداع مخازن [مرتجع/يدوي]' : 'Inward Refund')
                                : move.type === 'restock'
                                ? (isRTL ? 'توريد بضاعة مخازن' : 'Restock Procurement')
                                : (isRTL ? 'حجز مؤقت' : 'Temporary Soft-Hold')
                              }
                            </span>
                            <span className="text-[10px] text-slate-500 block mt-0.5">
                              {isRTL ? move.textAr : move.textEn}
                            </span>
                          </td>

                          {/* Unit price */}
                          <td className="px-4 py-3 text-center font-mono text-slate-800">
                            {(move.retailPrice || product.price).toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                          </td>

                          {/* Total evaluation val */}
                          <td className="px-4 py-3 text-center font-mono font-black text-slate-900">
                            {totalMoveVal.toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer of Printed Invoice */}
          <div className="mt-8 pt-6 border-t border-slate-300 flex flex-col sm:flex-row justify-between items-center text-[10px] text-slate-500 gap-4">
            <div>
              <p className="font-bold">{UI.systemNotice}</p>
              <p className="mt-1 text-slate-400">© {new Date().getFullYear()} STOCKLOG SYSTEM. All rights reserved.</p>
            </div>
            
            <div className="text-right sm:text-end font-bold italic text-slate-400 font-sans">
              {isRTL ? "مستند تلقائي صالح للتدقيق الإداري" : "Automated ledger sheet verified for accounting audit."}
            </div>
          </div>

        </div>

        {/* Tip for users (Hidden on print) */}
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-[10px] leading-relaxed text-indigo-750 text-start no-print">
          {isRTL 
            ? "💡 تلميح: يمكنك اختيار 'حفظ كملف PDF' (Save as PDF) من وجهات الطباعة لتنزيل الكشف كملف رقمي عالي الجودة مباشرة، بجانب خيار التنزيل التلقائي الموفر أعلاه." 
            : "💡 Tip: You can easily save this document directly as a digital PDF by selecting 'Save as PDF' from within the browser printer listing options panel."}
        </div>

      </div>
    </div>
  );
}
