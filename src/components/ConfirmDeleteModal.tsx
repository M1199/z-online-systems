import { Trash2, AlertTriangle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  language: 'ar' | 'en';
  orderId: string;
  customerName?: string;
  orderDate?: string;
  totalPrice?: number | string;
}

export default function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  language,
  orderId,
  customerName,
  orderDate,
  totalPrice
}: ConfirmDeleteModalProps) {
  if (!isOpen) return null;

  const isRTL = language === 'ar';

  const t = {
    title: isRTL ? '⚠️ تأكيد الحذف النهائي' : '⚠️ Confirm Permanent Deletion',
    warning: isRTL 
      ? 'تحذير: هذا الإجراء خطير ولا يمكن الرجوع عنه! سيتم مسح كافة البيانات الخاصة بهذا الطلب نهائياً من قاعدة البيانات السحابية.' 
      : 'Warning: This is a critical and irreversible action! All information associated with this order will be permanently erased.',
    orderInfo: isRTL ? 'تفاصيل الطلب المراد حذفه:' : 'Order details to delete:',
    idLabel: isRTL ? 'رقم الطلب:' : 'Order ID:',
    customerLabel: isRTL ? 'اسم العميل:' : 'Customer Name:',
    dateLabel: isRTL ? 'التاريخ:' : 'Date:',
    priceLabel: isRTL ? 'المبلغ الكلي:' : 'Total Price:',
    cancel: isRTL ? 'تراجع وإلغاء' : 'Cancel & Go Back',
    confirm: isRTL ? 'نعم، احذف نهائياً' : 'Yes, Delete Permanently',
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md cursor-pointer"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: "spring", duration: 0.35, ease: "easeOut" }}
          className={`relative w-full max-w-md overflow-hidden rounded-[28px] border border-gray-100 bg-white p-6 shadow-2xl dark:border-zinc-805 dark:bg-zinc-900/95 text-start ${
            isRTL ? 'rtl font-sans' : 'ltr font-sans'
          }`}
          style={{ direction: isRTL ? 'rtl' : 'ltr' }}
        >
          {/* Close button top corner */}
          <button
            onClick={onClose}
            className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors duration-150`}
          >
            <X className="h-4.5 w-4.5" />
          </button>

          {/* Icon and Title */}
          <div className="flex flex-col items-center text-center mt-2 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 mb-3 animate-pulse">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-7">
              {t.title}
            </h3>
          </div>

          {/* Warning Message Box */}
          <div className="rounded-2xl bg-rose-50/50 border border-rose-100 p-4 mb-4 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-350">
            {t.warning}
          </div>

          {/* Order Details Preview Box */}
          <div className="rounded-2xl bg-gray-50/80 border border-gray-100/50 p-4 mb-5 text-sm dark:bg-zinc-950/40 dark:border-zinc-800/40">
            <span className="block text-xs font-bold text-gray-400 dark:text-zinc-500 mb-2 uppercase tracking-wider">
              {t.orderInfo}
            </span>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-zinc-400 font-medium">{t.idLabel}</span>
                <span className="font-mono text-xs font-bold text-gray-900 dark:text-white p-1 rounded bg-zinc-100 dark:bg-zinc-800">{orderId}</span>
              </div>
              {customerName && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 dark:text-zinc-400 font-medium">{t.customerLabel}</span>
                  <span className="font-bold text-gray-900 dark:text-white">{customerName}</span>
                </div>
              )}
              {orderDate && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 dark:text-zinc-400 font-medium">{t.dateLabel}</span>
                  <span className="text-gray-750 dark:text-zinc-300 font-medium">{orderDate}</span>
                </div>
              )}
              {totalPrice !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 dark:text-zinc-400 font-medium">{t.priceLabel}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{totalPrice}</span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Button CTA Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 order-2 sm:order-1 inline-flex items-center justify-center rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 hover:text-gray-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition duration-150 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className="flex-1 order-1 sm:order-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-rose-500 transition duration-150 cursor-pointer active:scale-98 dark:bg-rose-700 dark:hover:bg-rose-600"
            >
              <Trash2 className="h-4 w-4" />
              {t.confirm}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
