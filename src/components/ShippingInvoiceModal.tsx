import { X, Printer, Receipt, Truck, Smartphone, MapPin, Calendar, DollarSign, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order } from '../types';

interface ShippingInvoiceModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
  allOrders?: Order[];
}

export default function ShippingInvoiceModal({
  order,
  isOpen,
  onClose,
  language,
  allOrders
}: ShippingInvoiceModalProps) {
  if (!isOpen || !order) return null;

  const isRTL = language === 'ar';

  const customerPhone = order?.phone?.trim();
  const customerNameClean = order?.customerName?.trim().toLowerCase();
  
  const customerOtherOrders = allOrders 
    ? allOrders.filter(o => {
        const matchPhone = o.phone && customerPhone && o.phone.trim() === customerPhone;
        const matchName = o.customerName && customerNameClean && o.customerName.trim().toLowerCase() === customerNameClean;
        return (matchPhone || matchName) && o.id !== order.id;
      })
    : [];

  // Calculate total count of products / items in order
  let totalItemsCount = 0;
  let distinctItemsCount = 0;
  
  if (order.order_items_json && Array.isArray(order.order_items_json) && order.order_items_json.length > 0) {
    distinctItemsCount = order.order_items_json.length;
    totalItemsCount = order.order_items_json.reduce((sum: number, item: any) => sum + (Number(item.qty || item.quantity) || 1), 0);
  } else {
    distinctItemsCount = 1;
    totalItemsCount = Number(order.quantity) || 1;
  }

  const handlePrint = () => {
    window.print();
  };

  // Generate mock barcode blocks for visual authenticity
  const renderMockBarcode = (id: string) => {
    // Generate a deterministically random look of vertical bars
    const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const barsCount = 38;
    const bars = [];
    for (let i = 0; i < barsCount; i++) {
      // Deterministic thickness
      const isThick = ((hash + i) * 17) % 5 > 2;
      bars.push(
        <div 
          key={i} 
          className={`h-11 bg-slate-950 dark:bg-white inline-block ${isThick ? 'w-1 sm:w-1.2 ml-[1px]' : 'w-0.5 ml-[2px]'}`}
        />
      );
    }
    return (
      <div className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl">
        <div className="flex items-center justify-center select-none" aria-hidden="true">
          {bars}
        </div>
        <div className="mt-1.2 font-mono text-[10px] sm:text-xs font-semibold text-slate-800 tracking-widest">
          *{order.id.toUpperCase()}*
        </div>
      </div>
    );
  };

  // Human-friendly province code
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
        id="shipping-invoice-modal-overlay"
        className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto no-print"
        onClick={(e) => {
          if ((e.target as HTMLElement).id === 'shipping-invoice-modal-overlay') onClose();
        }}
      >
        <motion.div
           initial={{ opacity: 0, scale: 0.95, y: 15 }}
           animate={{ opacity: 1, scale: 1, y: 0 }}
           exit={{ opacity: 0, scale: 0.95, y: 15 }}
           transition={{ type: "spring", stiffness: 260, damping: 24 }}
           className="bg-white dark:bg-[#0c0f17] border border-gray-150 dark:border-zinc-800/80 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden text-start font-sans"
           dir={isRTL ? "rtl" : "ltr"}
        >
          {/* Header Actions */}
          <div className="px-6 py-4.5 bg-slate-50 dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-indigo-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-black text-gray-805 dark:text-white uppercase tracking-wider">
                {isRTL ? "فاتورة الشحن وبوليصة التوصيل للعميل" : "Voucher & Shipping Bill"}
              </h3>
            </div>
            
            <button
              id="close-invoice-btn"
              onClick={onClose}
              className="h-8 w-8 rounded-xl bg-gray-200/50 hover:bg-gray-200 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 flex items-center justify-center text-gray-500 hover:text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Printable Invoice Card Area */}
          <div className="p-6 overflow-y-auto max-h-[72vh]">
            
            <div 
              id="printable-shipping-voucher" 
              className="p-6 border-2 border-slate-900 dark:border-slate-100 text-slate-950 bg-white rounded-2xl space-y-5 shadow-xs leading-normal font-sans"
              style={{ contentVisibility: 'auto' }}
            >
              <style>{`
                @media print {
                  body {
                    visibility: hidden !important;
                    background: white !important;
                  }
                  #printable-shipping-voucher {
                    visibility: visible !important;
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    border: 3px solid black !important;
                    box-shadow: none !important;
                    padding: 24px !important;
                    color: black !important;
                    background: white !important;
                  }
                  /* Hide all default web elements */
                  .no-print, header, aside, button, nav, #shipping-invoice-modal-overlay > div:not(#printable-shipping-voucher) {
                    display: none !important;
                  }
                }
              `}</style>

              {/* Header: Company stamp and Badge */}
              <div className="flex flex-col sm:flex-row items-center justify-between border-b-2 border-slate-900 pb-4.5 gap-4">
                <div className="text-center sm:text-start space-y-1">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 text-indigo-700">
                    <Truck className="h-5 w-5 text-slate-900" />
                    <span className="font-sans text-lg font-black tracking-tighter uppercase text-slate-955">
                      {isRTL ? "بوليصة شحن سريعة" : "Express Airway Bill"}
                    </span>
                  </div>
                  <p className="font-sans text-[10px] font-bold text-slate-500 uppercase tracking-wide leading-none">
                    {isRTL ? "شحنة تجارة إلكترونية مسجلة" : "E-COMMERCE REGISTERED SHIPMENT"}
                  </p>
                </div>

                <div className="bg-slate-955 text-white font-sans text-xs font-black px-4.5 py-2 rounded-xl text-center shadow-sm select-none">
                  {getProvinceCode(order.province)} - {order.province}
                </div>
              </div>

              {/* Barcode representation */}
              <div className="py-1">
                {renderMockBarcode(order.id)}
              </div>

              {/* Segmented Grid Info */}
              <div className="grid grid-cols-2 gap-4 border-b border-t border-dashed border-slate-350 py-4 font-sans">
                <div className="space-y-1 text-right">
                  <span className="block text-[9px] font-black text-slate-450 uppercase tracking-widest leading-none">
                    {isRTL ? "رقم بوليصة الشحن" : "AWB / Waybill ID"}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {order.id.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-1 text-left">
                  <span className="block text-[9px] font-black text-slate-450 uppercase tracking-widest leading-none">
                    {isRTL ? "تاريخ التسجيل" : "Creation Date"}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-900">
                    {order.date}
                  </span>
                </div>
              </div>

              {/* Customer Box Details */}
              <div className="space-y-3 bg-slate-50 border border-slate-200 p-4 rounded-xl font-sans">
                <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-950 text-white font-sans text-[11px] font-extrabold select-none">
                    {isRTL ? "إلى" : "TO"}
                  </span>
                  <h4 className="text-xs font-black text-slate-950 uppercase tracking-wide">
                    {isRTL ? "بيانات المستلم الكلي" : "Consignee Details"}
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed text-slate-900">
                  <div className="space-y-1 text-right">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      {isRTL ? "الاسم الكامل للعميل" : "Recipient Full Name"}
                    </span>
                    <strong className="text-slate-950 text-xs font-black capitalize">
                      {order.customerName}
                    </strong>
                  </div>

                  <div className="space-y-1 text-left">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      {isRTL ? "رقم جوال العميل" : "Consignee Contact Mobile"}
                    </span>
                    <span className="text-xs font-mono font-extrabold text-slate-950">
                      {order.phone}
                    </span>
                  </div>

                  <div className="space-y-1 text-right sm:col-span-2 mt-1">
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      {isRTL ? "محافظة وعنوان الشحن" : "Delivery Governorate & Region"}
                    </span>
                    <div className="flex items-center gap-1 font-bold text-slate-900">
                      <MapPin className="h-4 w-4 text-slate-700 shrink-0" />
                      <span>{order.province}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Product and billing list */}
              <table className="w-full text-right border-collapse text-xs text-slate-950 font-sans">
                <thead>
                  <tr className="border-b-2 border-slate-900">
                    <th className="py-2.5 font-black text-[10px] uppercase text-slate-450 tracking-wider text-right">{isRTL ? "الوصف والمنتج" : "Item & Product Name"}</th>
                    <th className="py-2.5 font-black text-[10px] uppercase text-slate-450 tracking-wider text-center w-16">{isRTL ? "الكمية" : "Qty"}</th>
                    <th className="py-2.5 font-black text-[10px] uppercase text-slate-450 tracking-wider text-left w-24">{isRTL ? "السعر" : "Subtotal"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {order.order_items_json && Array.isArray(order.order_items_json) && order.order_items_json.length > 0 ? (
                    order.order_items_json.map((item: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-3 font-bold text-slate-950 max-w-[180px] break-words">
                          {item.name || item.product_name || item.product || (isRTL ? "منتج فرعي" : "Sub-item")}
                        </td>
                        <td className="py-3 text-center font-bold font-mono">{item.qty || item.quantity || 1}</td>
                        <td className="py-3 text-left font-extrabold font-mono">{(Number(item.price) || 0).toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-3 font-bold text-slate-950 max-w-[180px] break-words">
                        {order.product}
                        {order.order_summary && (
                          <span className="block text-[10px] text-gray-400 font-normal mt-0.5 font-sans">
                            {order.order_summary}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-center font-bold font-mono">{order.quantity || 1}</td>
                      <td className="py-3 text-left font-extrabold font-mono">
                        {(order.subtotal || order.price).toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Dynamic Billing Summary Details (If metadata is loaded) */}
              <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl space-y-1.5 font-sans text-xs">
                <div className="flex items-center justify-between text-slate-500 text-[11px] font-medium">
                  <span>{isRTL ? "المجموع الفرعي (Subtotal):" : "Subtotal:"}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {(order.subtotal || order.price).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px] font-medium">
                  <span>{isRTL ? "عدد المنتجات والقطع (Items Count):" : "Total Ordered Items:"}</span>
                  <span className="font-sans font-bold text-slate-900 text-[11px]">
                    {distinctItemsCount === 1 
                      ? (isRTL ? `صنف واحد (${totalItemsCount} قطع)` : `1 item (${totalItemsCount} pcs)`) 
                      : (isRTL ? `${distinctItemsCount} أصناف مختلفة (${totalItemsCount} قطع)` : `${distinctItemsCount} items (${totalItemsCount} pcs)`)
                    }
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px] font-medium border-b border-dashed border-slate-200 pb-1.5">
                  <span>{isRTL ? "مصاريف التوصيل والشحن (Shipping):" : "Shipping & Delivery:"}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {order.shipping_cost === undefined || order.shipping_cost === 0 ? (isRTL ? "مجاني" : "Free") : `${order.shipping_cost.toLocaleString()} ${isRTL ? "ج.م" : "EGP"}`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-955 font-black text-xs pt-1">
                  <span>{isRTL ? "المجموع المطلوب تحصيله:" : "Grand Total:"}</span>
                  <span className="font-mono text-indigo-750 font-black">
                    {(order.total_price || (order.price + (order.shipping_cost || 0))).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                  </span>
                </div>
              </div>

              {/* COD Box & Total Sum */}
              <div className="p-4 rounded-xl bg-slate-950 text-white flex flex-row items-center justify-between font-sans">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-emerald-400" />
                  <div>
                    <span className="block text-[8px] font-bold text-slate-350 uppercase tracking-widest leading-none">
                      {isRTL ? "طريقة الدفع ونوع المعاملة" : "PAYMENT METHOD REQUIRED"}
                    </span>
                    <span className="text-[10px] sm:text-xs font-black text-emerald-400 mt-1 block">
                      {isRTL ? "الدفع عند الاستلام (COD)" : "Cash On Delivery (COD)"}
                    </span>
                  </div>
                </div>

                <div className="text-left font-sans">
                  <span className="block text-[8px] font-bold text-slate-350 uppercase tracking-widest leading-none">
                    {isRTL ? "المطلوب تحصيله من العميل" : "TOTAL AMOUNT COLLECTABLE"}
                  </span>
                  <div className="text-lg sm:text-xl font-black text-white mt-1 font-mono">
                    {(order.total_price || order.price).toLocaleString()} <span className="text-[10px] sm:text-xs font-normal">{isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                </div>
              </div>

              {/* Terms stamp and legalities */}
              <div className="pt-2 border-t border-dashed border-slate-300 flex items-center justify-between text-[9px] font-semibold text-slate-500 font-sans leading-relaxed">
                <div className="max-w-[15rem] text-right">
                  {isRTL 
                    ? "تنبيه: الرجاء فحص الطرد ظاهرياً مع العميل قبل تحصيل القيمة المالية للمحافظة على أمان وموثوقية المعايير." 
                    : "Instructions: Consignee is authorized to visually verify the parcel prior to financial delivery clearance."}
                </div>
                <div className="text-left flex flex-col items-center">
                  <div className="h-10 w-20 border border-slate-300 rounded-lg flex items-center justify-center font-mono opacity-80 text-[8px] tracking-normal select-none">
                    [ STAMP AREA ]
                  </div>
                  <span className="mt-1 block text-[7px] text-slate-400">{isRTL ? "مكتب التوزيع" : "Logistics Hub"}</span>
                </div>
              </div>

            </div>

            {/* Customer Order History Segment */}
            {customerOtherOrders.length > 0 && (
              <div className="mt-5 pt-5 border-t border-gray-150 dark:border-zinc-800/80 space-y-3 no-print">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Receipt className="h-4 w-4 shrink-0" />
                  <span className="text-xs font-black tracking-wide uppercase">
                    {isRTL 
                      ? `سجل الطلبات والمبيعات الأخرى لهذا العميل (${customerOtherOrders.length})` 
                      : `Customer purchase history ledger (${customerOtherOrders.length} orders)`
                    }
                  </span>
                </div>
                
                <div className="space-y-4">
                  {customerOtherOrders.map((otherOrder, idx) => {
                    const otherItems = otherOrder.order_items_json && Array.isArray(otherOrder.order_items_json) && otherOrder.order_items_json.length > 0
                      ? otherOrder.order_items_json
                      : null;
                      
                    return (
                      <div 
                        key={idx}
                        className="rounded-xl border border-gray-100 dark:border-zinc-800/60 bg-gray-50/50 dark:bg-zinc-900/30 p-4 space-y-3 font-sans text-xs"
                      >
                        {/* Order metadata title row */}
                        <div className="flex items-center justify-between border-b border-gray-100 dark:border-zinc-800/50 pb-2">
                          <span className="font-bold text-gray-755 dark:text-gray-200">
                            #{otherOrder.id} - {otherOrder.date}
                          </span>
                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tight
                            ${otherOrder.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400' : ''}
                            ${otherOrder.status === 'cancelled' ? 'bg-rose-500/10 text-rose-500 dark:bg-rose-500/20 dark:text-rose-400' : ''}
                            ${otherOrder.status === 'shipped' ? 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400' : ''}
                            ${otherOrder.status === 'confirmed' ? 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400' : ''}
                            ${otherOrder.status === 'new' ? 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400' : ''}
                          `}>
                            {isRTL 
                              ? (
                                  otherOrder.status === 'delivered' ? 'تم التوصيل' : 
                                  otherOrder.status === 'cancelled' ? 'ملغي' : 
                                  otherOrder.status === 'shipped' ? 'جاري الشحن' : 
                                  otherOrder.status === 'confirmed' ? 'مؤكد' : 'طلب جديد'
                                )
                              : otherOrder.status.toUpperCase()
                            }
                          </span>
                        </div>

                        {/* Historical order items list */}
                        <div className="space-y-2">
                          {otherItems ? (
                            otherItems.map((item: any, itemIdx: number) => (
                              <div key={itemIdx} className="flex items-center justify-between text-gray-700 dark:text-gray-300 text-[11px]">
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  {item.name || item.product_name || item.product || (isRTL ? "منتج فرعي" : "Sub-item")}
                                </span>
                                <div className="space-x-1.5 rtl:space-x-reverse font-mono">
                                  <span className="text-gray-400">x{item.qty || item.quantity || 1}</span>
                                  <span className="font-bold text-gray-800 dark:text-gray-200">
                                    {(Number(item.price) || 0).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                                  </span>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="flex items-center justify-between text-gray-700 dark:text-gray-300 text-[11px]">
                              <span className="font-semibold text-gray-900 dark:text-white">
                                {otherOrder.product}
                                {otherOrder.order_summary && (
                                  <span className="block text-[10px] text-gray-400 font-normal mt-0.5 font-sans">
                                    {otherOrder.order_summary}
                                  </span>
                                )}
                              </span>
                              <div className="space-x-1.5 rtl:space-x-reverse font-mono">
                                <span className="text-gray-400">x{otherOrder.quantity || 1}</span>
                                <span className="font-bold text-gray-800 dark:text-gray-200">
                                  {(otherOrder.subtotal || otherOrder.price).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Historical order cost block */}
                        <div className="pt-2 border-t border-dashed border-gray-150 dark:border-zinc-800/40 grid grid-cols-3 gap-2 text-center text-[10px] font-semibold text-gray-500">
                          <div>
                            <span className="block text-gray-450 text-[9px] uppercase tracking-tight">
                              {isRTL ? "الفرعي" : "Subtotal"}
                            </span>
                            <span className="font-mono font-bold text-gray-800 dark:text-gray-200">
                              {(otherOrder.subtotal || otherOrder.price).toLocaleString()}
                            </span>
                          </div>
                          <div>
                            <span className="block text-gray-450 text-[9px] uppercase tracking-tight">
                              {isRTL ? "الشحن" : "Shipping"}
                            </span>
                            <span className="font-mono font-bold text-gray-800 dark:text-gray-200">
                              {otherOrder.shipping_cost || 0}
                            </span>
                          </div>
                          <div>
                            <span className="block text-indigo-500 text-[9px] uppercase tracking-tight">
                              {isRTL ? "الإجمالي" : "Total Price"}
                            </span>
                            <span className="font-mono text-indigo-600 dark:text-indigo-400 font-black">
                              {(otherOrder.total_price || (otherOrder.price + (otherOrder.shipping_cost || 0))).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

          {/* Action buttons footer */}
          <div className="px-6 py-4.5 bg-slate-50 dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800/60 flex items-center justify-between gap-4">
            <span className="font-sans text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              {isRTL ? "جاهز للتسليم والطباعة ⚡" : "Delivery label ready to print ⚡"}
            </span>

            <div className="flex items-center gap-3">
              {/* Reset click target cancel */}
              <button
                type="button"
                className="h-11 px-4.5 rounded-xl bg-gray-200/60 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700/80 text-gray-700 dark:text-gray-200 font-sans text-xs font-bold transition-all cursor-pointer"
                onClick={onClose}
              >
                {isRTL ? "إغلاق" : "Close"}
              </button>

              {/* Confirm print triggering media query layout */}
              <button
                id="print-thermal-invoice-btn"
                type="button"
                onClick={handlePrint}
                className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-indigo-600/10 active:scale-95"
              >
                <Printer className="h-4 w-4" />
                <span>{isRTL ? "طباعة البوليصة (Thermal/PDF)" : "Print Invoice / Thermal"}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
