import { PackageSearch, FileBarChart2, Users, ShoppingBag } from 'lucide-react';

interface EmptyStateProps {
  type: 'orders' | 'products' | 'customers' | 'reports' | 'search';
  language: 'ar' | 'en';
  searchQuery?: string;
}

const config = {
  orders: {
    icon: ShoppingBag,
    titleAr: 'لا توجد طلبات بعد',
    titleEn: 'No orders yet',
    descAr: 'ستظهر الطلبات هنا بمجرد إضافتها أو استلامها من الـ webhook.',
    descEn: 'Orders will appear here once added or received via webhook.',
  },
  products: {
    icon: PackageSearch,
    titleAr: 'المخزون فارغ',
    titleEn: 'No products found',
    descAr: 'أضف منتجاتك من قسم الإعدادات أو من لوحة Supabase.',
    descEn: 'Add your products from Settings or directly from Supabase.',
  },
  customers: {
    icon: Users,
    titleAr: 'لا يوجد عملاء',
    titleEn: 'No customers yet',
    descAr: 'العملاء يُضافون تلقائياً مع كل طلب جديد.',
    descEn: 'Customers are added automatically with each new order.',
  },
  reports: {
    icon: FileBarChart2,
    titleAr: 'لا توجد بيانات للتقرير',
    titleEn: 'No data for report',
    descAr: 'أضف طلبات أولاً لتظهر التقارير والإحصائيات.',
    descEn: 'Add orders first to generate reports and analytics.',
  },
  search: {
    icon: PackageSearch,
    titleAr: 'لا نتائج للبحث',
    titleEn: 'No results found',
    descAr: '',
    descEn: '',
  },
};

export default function EmptyState({ type, language, searchQuery }: EmptyStateProps) {
  const isRTL = language === 'ar';
  const c = config[type];
  const Icon = c.icon;
  const title = isRTL ? c.titleAr : c.titleEn;
  const desc = type === 'search'
    ? (isRTL ? `لا توجد نتائج لـ "${searchQuery}"` : `No results for "${searchQuery}"`)
    : (isRTL ? c.descAr : c.descEn);

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800/60">
        <Icon className="h-9 w-9 text-gray-400 dark:text-gray-500" />
      </div>
      <div className="space-y-1.5 max-w-xs">
        <h3 className="font-sans text-sm font-bold text-gray-700 dark:text-gray-300">{title}</h3>
        {desc && (
          <p className="font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">{desc}</p>
        )}
      </div>
    </div>
  );
}
