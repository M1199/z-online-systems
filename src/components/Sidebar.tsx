import { ShoppingBag, BarChart3, Users, Settings, ShieldAlert, Wifi, Globe, Terminal, LogOut, Package } from 'lucide-react';
import { translations } from '../translations';

interface SidebarProps {
  language: 'ar' | 'en';
  activeTab: 'orders' | 'reports' | 'customers' | 'settings' | 'products';
  setActiveTab: (tab: 'orders' | 'reports' | 'customers' | 'settings' | 'products') => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  webhookLogsCount: number;
  adminName: string;
  adminAvatar: string;
  adminRole: string;
  appName: string;
  sidebarColor: 'navy' | 'noir' | 'indigo' | 'green' | 'charcoal';
  appLogo: string;
  isCollapsed: boolean;
  onClose: () => void;
  onLogout?: () => void;
}

const colorBgClasses = {
  navy: 'bg-[#242f56]',
  noir: 'bg-[#0a0d14]',
  indigo: 'bg-[#1b254a]',
  green: 'bg-[#11241a]',
  charcoal: 'bg-[#1e1a18]'
};

export default function Sidebar({
  language,
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  webhookLogsCount,
  adminName,
  adminAvatar,
  adminRole,
  appName,
  sidebarColor,
  appLogo,
  isCollapsed,
  onClose,
  onLogout
}: SidebarProps) {
  const t = translations[language];
  const isRTL = language === 'ar';
  const sidebarBg = colorBgClasses[sidebarColor] || 'bg-[#242f56]';

  const menuItems = [
    { id: 'orders', text: t.menuOrders, icon: ShoppingBag },
    { id: 'reports', text: t.menuReports, icon: BarChart3 },
    { id: 'customers', text: t.menuCustomers, icon: Users },
    { id: 'products', text: t.menuProducts, icon: Package },
    { id: 'settings', text: t.menuSettings, icon: Settings },
  ] as const;

  return (
    <>
      {/* Mobile Sidebar Overlay */}
      {isOpen && (
        <div
          id="sidebar-overlay"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar container */}
      <aside
        id="sidebar-container"
        className={`fixed inset-y-0 z-50 flex w-72 flex-col ${sidebarBg} border-[#ffffff12] text-zinc-100 shadow-2xl transition-all duration-300
          ${isCollapsed ? 'lg:hidden' : 'lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0'}
          ${isRTL 
            ? `right-0 border-l ${isOpen ? 'translate-x-0' : 'translate-x-full'}` 
            : `left-0 border-r ${isOpen ? 'translate-x-0' : '-translate-x-full'}`
          }
        `}
      >
        {/* Brand Header */}
        <div className="flex h-20 items-center justify-between px-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-white overflow-hidden shrink-0">
              {appLogo ? (
                <img 
                  src={appLogo} 
                  alt="App Logo" 
                  className="h-11 w-11 object-cover rounded-full" 
                  referrerPolicy="no-referrer" 
                />
              ) : (
                /* Premium custom Cargo Boat crest icon logo */
                <svg className="h-9 w-9" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="32" cy="32" r="30" fill="url(#sunGlow)" />
                  <path d="M14 38C14 38 23 42 32 38C41 34 50 38 50 38L52 35H12L14 38Z" fill="#FFFFFF" />
                  <path d="M22 30L26 24H38L42 30H22Z" fill="#FFA500" />
                  <rect x="28" y="16" width="3" height="8" fill="#1E293B" />
                  <rect x="33" y="18" width="3" height="6" fill="#1E293B" />
                  <defs>
                    <linearGradient id="sunGlow" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#F97316" />
                      <stop offset="1" stopColor="#EA580C" />
                    </linearGradient>
                  </defs>
                </svg>
              )}
            </div>
            <div>
              <h1 className="font-sans text-base font-black tracking-tight text-white select-none line-clamp-1">
                {appName}
              </h1>
            </div>
          </div>
          <button
            id="close-sidebar-mobile"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/15 hover:text-white"
            title={isRTL ? "إخفاء القائمة" : "Collapse menu"}
          >
            <span className="sr-only">Close sidebar</span>
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
 
        {/* Dynamic Admin Profile section - Clean elegant light border-b */}
        <div className="flex flex-col items-center justify-center py-6 px-4 bg-black/20 border-b border-white/5">
          <div className="relative">
            <img
               src={adminAvatar}
               alt="Admin Profile"
               className="h-16 w-16 rounded-full object-cover border-2 border-white/20 shadow-md"
               referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-emerald-400 border-2 border-white/20" />
          </div>
          
          <h2 className="mt-3 font-sans text-sm font-bold text-white tracking-wide">
            {adminName}
          </h2>
          <p className="font-sans text-[11px] text-zinc-400 leading-none mt-1">
            {adminRole}
          </p>
        </div>
 
        {/* Menu Items */}
        <nav className="flex-1 space-y-1.5 px-4 py-6 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                id={`sidebar-tab-${item.id}`}
                key={item.id}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.text}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 font-sans text-sm font-bold transition-all duration-120 group relative
                  ${isActive
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }
                `}
              >
                <Icon className={`h-5 w-5 transition-transform duration-120 group-hover:scale-105 ${isActive ? 'text-white' : 'text-zinc-400 group-hover:text-white'}`} />
                <span className="flex-1 text-start">{item.text}</span>
                {isActive && (
                  <span className={`absolute inset-y-0 w-1 bg-amber-400 ${isRTL ? 'right-0' : 'left-0'}`} />
                )}
              </button>
            );
          })}
        </nav>

        {/* Dynamic Log Out Section */}
        <div className="border-t border-white/5 p-4 shrink-0">
          <button
            id="sidebar-logout-btn"
            onClick={() => {
              if (onLogout) onLogout();
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 font-sans text-sm font-bold text-rose-450 hover:bg-rose-500/10 hover:text-rose-400 transition-all duration-150 cursor-pointer"
          >
            <LogOut className="h-5 w-5 text-rose-400 shrink-0" />
            <span className="flex-1 text-start">{isRTL ? "تسجيل الخروج" : "Log Out"}</span>
          </button>
        </div>

      </aside>
    </>
  );
}
