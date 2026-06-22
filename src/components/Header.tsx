import { useState, useRef, useEffect } from 'react';
import { Search, Bell, Sun, Moon, Globe, Menu, RefreshCw, Layers } from 'lucide-react';
import { translations } from '../translations';
import { NotificationItem } from '../types';

interface HeaderProps {
  language: 'ar' | 'en';
  setLanguage: (lang: 'ar' | 'en') => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  notifications: NotificationItem[];
  markNotificationsAsRead: () => void;
  manualRefreshTrigger: () => void;
  isRefreshing: boolean;
  onOpenSidebar: () => void;
  autoRefresh: boolean;
  setAutoRefresh: (b: boolean) => void;
  autoRefreshDuration: number;
  adminName: string;
  adminAvatar: string;
  adminRole: string;
}

export default function Header({
  language,
  setLanguage,
  theme,
  setTheme,
  searchQuery,
  setSearchQuery,
  notifications,
  markNotificationsAsRead,
  manualRefreshTrigger,
  isRefreshing,
  onOpenSidebar,
  autoRefresh,
  setAutoRefresh,
  autoRefreshDuration,
  adminName,
  adminAvatar,
  adminRole
}: HeaderProps) {
  const t = translations[language];
  const isRTL = language === 'ar';
  
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close notifications dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleLanguage = () => {
    const nextLang = language === 'ar' ? 'en' : 'ar';
    setLanguage(nextLang);
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-20 w-full items-center justify-between border-b border-gray-100 bg-white/80 px-4 backdrop-blur-md dark:border-gray-800/40 dark:bg-[#090d14]/80 sm:px-6 md:px-8">
      
      {/* Search Input & Mobile/Desktop Menu Toggle */}
      <div className="flex flex-1 items-center gap-4">
        <button
          id="sidebar-toggle-mobile"
          onClick={onOpenSidebar}
          aria-label={isRTL ? 'فتح القائمة الجانبية' : 'Open sidebar'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-100 text-gray-700 hover:bg-gray-100 dark:border-gray-800/40 dark:text-gray-300 dark:hover:bg-gray-800 shrink-0"
          title={isRTL ? "إظهار/إخفاء القائمة الجانبية" : "Toggle Sidebar"}
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative w-full max-w-md hidden md:block">
          <div className={`pointer-events-none absolute inset-y-0 flex items-center ${isRTL ? 'right-4' : 'left-4'}`}>
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className={`w-full h-11 rounded-xl border border-gray-200 bg-gray-50/50 py-2.5 text-sm outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:border-gray-800/60 dark:bg-gray-900/40 dark:text-gray-200 dark:focus:border-indigo-500 dark:focus:bg-[#0d121f] dark:focus:ring-indigo-950/40
              ${isRTL ? 'pr-11 pl-4 text-right' : 'pl-11 pr-4 text-left'}
            `}
          />
        </div>
      </div>

      {/* Header Utilities */}
      <div className="flex items-center gap-2 sm:gap-3.5">
        
        {/* Polling / AutoRefresh state & manual button */}
        <div className="hidden sm:flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50/40 p-1 dark:border-gray-800/20 dark:bg-gray-900/20">
          <button
            id="toggle-auto-refresh"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold tracking-tight transition-all
              ${autoRefresh 
                ? 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400' 
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }
            `}
          >
            <span className={`h-1.5 w-1.5 rounded-full bg-current ${autoRefresh ? 'animate-pulse' : ''}`} />
            {language === 'ar' ? `مزامنة (${autoRefreshDuration}ث)` : `Sync (${autoRefreshDuration}s)`}
          </button>
          
          <button
            id="manual-refresh-btn"
            onClick={manualRefreshTrigger}
            disabled={isRefreshing}
            aria-label={isRTL ? 'تحديث البيانات يدوياً' : 'Manual refresh'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-gray-800"
            title={t.manualRefresh}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-indigo-500' : ''}`} />
          </button>
        </div>

        {/* Language switch */}
        <button
          id="language-switch"
          onClick={toggleLanguage}
          aria-label={language === 'ar' ? 'Switch to English' : 'التحويل للعربية'}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 border border-gray-100 text-gray-700 hover:bg-gray-100 dark:bg-gray-900/40 dark:border-gray-800/40 dark:text-gray-300 dark:hover:bg-gray-800"
          title={language === 'ar' ? 'Switch to English' : 'التحويل للعربية'}
        >
          <Globe className="h-4.5 w-4.5" />
          <span className="sr-only">Toggle Language</span>
        </button>

        {/* Dark/Light mode toggle */}
        <button
          id="theme-switch"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'تفعيل الوضع الليلي' : 'تفعيل الوضع النهاري'}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 border border-gray-100 text-gray-700 hover:bg-gray-100 dark:bg-gray-900/40 dark:border-gray-800/40 dark:text-gray-300 dark:hover:bg-gray-800"
          title={theme === 'light' ? t.themeDark : t.themeLight}
        >
          {theme === 'light' ? <Moon className="h-4.5 w-4.5" /> : <Sun className="h-4.5 w-4.5" />}
          <span className="sr-only">Toggle Theme</span>
        </button>

        {/* Notifications Center */}
        <div className="relative" ref={notifRef}>
          <button
            id="notifications-bell"
            onClick={() => {
              setIsNotifOpen(!isNotifOpen);
              if (unreadCount > 0) {
                markNotificationsAsRead();
              }
            }}
            aria-label={`${isRTL ? 'الإشعارات' : 'Notifications'}${unreadCount > 0 ? ` - ${unreadCount} ${isRTL ? 'غير مقروءة' : 'unread'}` : ''}`}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 border border-gray-100 text-gray-700 hover:bg-gray-100 dark:bg-gray-900/40 dark:border-gray-800/40 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500"></span>
              </span>
            )}
            <span className="sr-only">Notifications</span>
          </button>

          {/* Notifications Dropdown Panel */}
          {isNotifOpen && (
            <div
              id="notifications-panel"
              className={`absolute mt-2.5 w-80 rounded-2xl border border-gray-100 bg-white p-2 shadow-2xl dark:border-gray-800 dark:bg-gray-950
                ${isRTL ? 'left-0 origin-top-left' : 'right-0 origin-top-right'}
              `}
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-gray-800/60">
                <h3 className="font-sans text-xs font-bold text-gray-800 dark:text-gray-100">
                  {t.notificationTitle}
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-sans text-[10px] font-bold text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                    {unreadCount} {language === 'ar' ? 'جديد' : 'new'}
                  </span>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {notifications.length === 0 ? (
                  <p className="py-8 text-center font-sans text-xs text-gray-400 dark:text-gray-500">
                    {t.noNotifications}
                  </p>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`flex flex-col gap-1 rounded-xl p-3 text-start transition-all duration-150 hover:bg-gray-50 dark:hover:bg-gray-900/30
                        ${!notif.read ? 'bg-indigo-50/20 dark:bg-indigo-950/10' : ''}
                      `}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full
                          ${notif.type === 'success' ? 'bg-emerald-500' : ''}
                          ${notif.type === 'warning' ? 'bg-amber-500' : ''}
                          ${notif.type === 'error' ? 'bg-rose-500' : ''}
                          ${notif.type === 'info' ? 'bg-blue-500' : ''}
                        `} />
                        <p className="font-sans text-xs font-medium text-gray-800 dark:text-gray-200">
                          {isRTL ? notif.textAr : notif.textEn}
                        </p>
                      </div>
                      <span className="px-3.5 font-mono text-[9px] text-gray-400 dark:text-gray-500">
                        {isRTL ? notif.timeAr : notif.timeEn}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

         {/* User Profile Badge */}
        <div className="flex items-center gap-2 border-l border-gray-100 pl-2 dark:border-gray-800/60 sm:gap-3.5 sm:border-l sm:pl-0 sm:rtl:border-r sm:rtl:border-l-0 sm:rtl:pr-3.5 sm:rtl:pl-0">
          <div className="relative">
            <img
              src={adminAvatar}
              alt="Manager Avatar"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-indigo-500/10 dark:ring-indigo-500/20"
              referrerPolicy="no-referrer"
            />
            <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0c0f17]" />
          </div>
          <div className="hidden lg:block text-start leading-none">
            <h4 className="font-sans text-xs font-bold text-gray-800 dark:text-gray-100">
              {adminName}
            </h4>
            <span className="font-sans text-[10px] text-gray-400 dark:text-gray-500 font-medium">
              {adminRole}
            </span>
          </div>
        </div>

      </div>
    </header>
  );
}
