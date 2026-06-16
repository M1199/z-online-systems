export const translations = {
  ar: {
    title: "لوحة تحكم الطلبات والمبيعات",
    subtitle: "إدارة وتتبع الطلبات المتقدمة لشركة التجارة الإلكترونية الخاصة بك",
    searchPlaceholder: "ابحث برقم الطلب، اسم العميل، الهاتف أو المنتج...",
    notificationTitle: "الإشعارات الأخيرة",
    noNotifications: "لا توجد إشعارات غير مقروءة",
    profile: "الملف الشخصي",
    autoRefresh: "مزامنة آمنة (5ث)",
    manualRefresh: "مزامنة الآن",
    themeLight: "الوضع المضيء",
    themeDark: "الوضع المظلم",
    currency: "ج.م",
    
    // Sidebar
    logoText: "لوحة الطلبات",
    menuOrders: "إدارة الطلبات",
    menuReports: "التقارير والإحصائيات",
    menuCustomers: "العملاء والتسويق",
    menuProducts: "المنتجات والمخزون",
    menuSettings: "إعدادات النظام",
    systemStatus: "حالة النظام",
    online: "متصل بالخادم",
    developerMode: "وضع المطور",

    // Stats
    statTotalOrders: "إجمالي طلبات اليوم",
    statPendingOrders: "طلبات قيد الانتظار",
    statShippedOrders: "طلبات جاري شحنها",
    statCompletedOrders: "الطلبات المكتملة",
    versusYesterday: "مقارنة بالأمس",

    // Table Columns
    colId: "رقم الطلب",
    colCustomer: "اسم العميل",
    colPhone: "رقم الهاتف",
    colProvince: "المحافظة",
    colProduct: "المنتج الإلكتروني",
    colPrice: "السعر",
    colStatus: "حالة الطلب",
    colActions: "الإجراءات",

    // Statuses
    new: "جديد",
    confirmed: "تم التأكيد",
    shipped: "جاري الشحن",
    delivered: "تم التسليم",
    cancelled: "ملغي",

    // Actions
    changeStatus: "تغيير الحالة",
    selectStatus: "اختر الحالة الجديدة",
    statusChangedLog: "تم إرسال طلب التحديث للـ Webhook بنجاح وتحديث الحالة محلياً!",
    simulationInfo: "محاكاة الـ Webhook نشطة",
    webhookUrlPlaceholder: "رابط webhook النشط المستهدف في الإنتاج...",
    
    // Reports tab contents
    reportsTitle: "تحليلات الأداء والطلبات الإجمالية",
    reportsSubtitle: "مخططات بيانية لمراقبة المبيعات ومعدلات تسليم الشحنات",
    chartSalesOverTime: "إيرادات المبيعات حسب الساعات الحالية",
    chartStatusDistribution: "توزيع الحالات الحالية للطلبات",
    totalSales: "إجمالي المبيعات المحققة",
    averageOrderValue: "متوسط قيمة الطلب الواحد",
    deliveryRate: "نسبة نجاح التوصيل الفعلي",

    // Settings tab contents
    settingsTitle: "إعدادات منصة لوحة التحكم",
    settingsSubtitle: "تهيئة روابط التكامل للـ Webhook وإدارة معلمات المزامنة الدورية لكفاءة الموظفين",
    webhookConfig: "إعدادات الـ Webhooks والتكامل الخارجي",
    webhookDesc: "عند تغيير الموظف لحالة الطلب، يتم إرسال طلب POST فوري يحمل تفاصيل الطلب كاملة إلى هذا الرابط.",
    webhookLabel: "رابط الـ Webhook الحالي (قيد التهيئة)",
    saveBtn: "حفظ الإعدادات",
    systemProps: "خصائص النظام الافتراضية",
    soundNotification: "تشغيل تنبيه صوتي عند وصول طلب جديد",
    autoFetchDuration: "فترة مزامنة البيانات المتكررة",
    seconds: "ثوانٍ",

    // Toast/Notifications
    newOrderReceived: "وصول طلب جديد!",
    orderStatusUpdated: "تم تحديث الطلب بنجاح"
  },
  en: {
    title: "SaaS Orders Dashboard",
    subtitle: "Advanced order management & tracking for your e-commerce shop",
    searchPlaceholder: "Search by ID, name, phone or product...",
    notificationTitle: "Recent Notifications",
    noNotifications: "No unread notifications",
    profile: "My Profile",
    autoRefresh: "Sync Status (5s)",
    manualRefresh: "Sync Now",
    themeLight: "Light Theme",
    themeDark: "Dark Theme",
    currency: "EGP",

    // Sidebar
    logoText: "OrderHub",
    menuOrders: "Orders Management",
    menuReports: "Reports & Stats",
    menuCustomers: "Customers & Marketing",
    menuProducts: "Products & Stock",
    menuSettings: "System Settings",
    systemStatus: "System Status",
    online: "Connected to Server",
    developerMode: "Developer Mode",

    // Stats
    statTotalOrders: "Total Orders Today",
    statPendingOrders: "Pending Orders",
    statShippedOrders: "Shipped Orders",
    statCompletedOrders: "Completed Orders",
    versusYesterday: "vs yesterday",

    // Table Columns
    colId: "Order ID",
    colCustomer: "Customer Name",
    colPhone: "Phone Number",
    colProvince: "Governorate",
    colProduct: "E-Commerce Product",
    colPrice: "Price",
    colStatus: "Order Status",
    colActions: "Actions",

    // Statuses
    new: "New",
    confirmed: "Confirmed",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",

    // Actions
    changeStatus: "Change Status",
    selectStatus: "Select New Status",
    statusChangedLog: "Update payload successfully sent to external Webhook, local state updated!",
    simulationInfo: "Active Webhook simulation tool",
    webhookUrlPlaceholder: "Target active webhook URL in production...",

    // Reports tab contents
    reportsTitle: "Performance & Order Analytics",
    reportsSubtitle: "Visual representations of sales volume and shipment delivery rates",
    chartSalesOverTime: "Cumulative Hour Sales Revenue",
    chartStatusDistribution: "Current Status Distribution Breakdown",
    totalSales: "Total Formatted Sales Revenue",
    averageOrderValue: "Average Product Basket Value",
    deliveryRate: "Actual Delivery Success Rate",

    // Settings tab contents
    settingsTitle: "Dashboard Settings & Configurations",
    settingsSubtitle: "Set up target integration URLs, polling speeds, and developer customization defaults",
    webhookConfig: "Active Webhooks & External Systems integration",
    webhookDesc: "When an agent updates any order's status, a payload is POSTed instantly to this URL with full metadata.",
    webhookLabel: "Target Active URL Integration Endpoint",
    saveBtn: "Save Configurations",
    systemProps: "Platform Level Properties",
    soundNotification: "Play custom bell chime when new orders drop",
    autoFetchDuration: "Interval timing config for active polling",
    seconds: "Seconds",

    // Toast/Notifications
    newOrderReceived: "New order received!",
    orderStatusUpdated: "Order status updated successfully"
  }
};
