import React, { useState, useRef } from 'react';
import { translations } from '../translations';
import { 
  User, RefreshCw, Volume2, Save, Upload, Image, 
  Settings, Database, Palette, Terminal, Globe, Sliders
} from 'lucide-react';

interface SettingsViewProps {
  language: 'ar' | 'en';
  webhookUrl: string;
  setWebhookUrl: (url: string) => void;
  playNotificationSound: boolean;
  setPlayNotificationSound: (play: boolean) => void;
  autoRefreshDuration: number;
  setAutoRefreshDuration: (val: number) => void;
  adminName: string;
  setAdminName: (name: string) => void;
  adminAvatar: string;
  setAdminAvatar: (avatar: string) => void;
  adminRole: string;
  setAdminRole: (role: string) => void;
  appName: string;
  setAppName: (name: string) => void;
  marketingWebhookUrl: string;
  setMarketingWebhookUrl: (url: string) => void;
  supabaseUrl: string;
  setSupabaseUrl: (url: string) => void;
  supabaseKey: string;
  setSupabaseKey: (key: string) => void;
  sidebarColor: 'navy' | 'noir' | 'indigo' | 'green' | 'charcoal';
  setSidebarColor: (color: 'navy' | 'noir' | 'indigo' | 'green' | 'charcoal') => void;
  appLogo: string;
  setAppLogo: (logo: string) => void;
}

export default function SettingsView({
  language,
  webhookUrl,
  setWebhookUrl,
  playNotificationSound,
  setPlayNotificationSound,
  autoRefreshDuration,
  setAutoRefreshDuration,
  adminName,
  setAdminName,
  adminAvatar,
  setAdminAvatar,
  adminRole,
  setAdminRole,
  appName,
  setAppName,
  marketingWebhookUrl,
  setMarketingWebhookUrl,
  supabaseUrl,
  setSupabaseUrl,
  supabaseKey,
  setSupabaseKey,
  sidebarColor,
  setSidebarColor,
  appLogo,
  setAppLogo,
}: SettingsViewProps) {
  const t = translations[language];
  const isRTL = language === 'ar';

  // Sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'general' | 'server'>('general');

  // Local temporary states for general settings
  const [tempName, setTempName] = useState(adminName);
  const [tempRole, setTempRole] = useState(adminRole);
  const [tempAvatar, setTempAvatar] = useState(adminAvatar);
  const [tempAppName, setTempAppName] = useState(appName);
  const [tempAppLogo, setTempAppLogo] = useState(appLogo);
  const [tempSidebarColor, setTempSidebarColor] = useState(sidebarColor);
  const [tempPlaySound, setTempPlaySound] = useState(playNotificationSound);
  const [tempRefreshDuration, setTempRefreshDuration] = useState(autoRefreshDuration);

  // Local temporary states for server & database connections
  const [tempWebhookUrl, setTempWebhookUrl] = useState(webhookUrl);
  const [tempMarketingWebhookUrl, setTempMarketingWebhookUrl] = useState(marketingWebhookUrl);
  const [tempSupabaseUrl, setTempSupabaseUrl] = useState(supabaseUrl);
  const [tempSupabaseKey, setTempSupabaseKey] = useState(supabaseKey);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorText, setErrorText] = useState("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Handle avatar upload via file reader
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorText(isRTL ? "الرجاء اختيار ملف صورة صالح فقط" : "Please select a valid image file only");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorText(isRTL ? "حجم الصورة كبير جداً (الأقصى 2 ميجابايت)" : "Image size is too large (max 2MB)");
      return;
    }

    setErrorText("");
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result && typeof event.target.result === "string") {
        setTempAvatar(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle logo file change reader
  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorText(isRTL ? "الرجاء اختيار ملف صورة صالح للوجو فقط" : "Please select a valid logo image file only");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorText(isRTL ? "حجم اللوجو كبير جداً (الأقصى 2 ميجابايت)" : "Logo image size is too large (max 2MB)");
      return;
    }

    setErrorText("");
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result && typeof event.target.result === "string") {
        setTempAppLogo(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveGeneral = () => {
    setIsSaving(true);
    setErrorText("");
    
    setTimeout(() => {
      // Commit states
      setAdminName(tempName);
      setAdminRole(tempRole);
      setAdminAvatar(tempAvatar);
      setAppName(tempAppName);
      setAppLogo(tempAppLogo);
      setSidebarColor(tempSidebarColor);
      setPlayNotificationSound(tempPlaySound);
      setAutoRefreshDuration(tempRefreshDuration);

      // Save to localStorage
      localStorage.setItem('adminName', tempName);
      localStorage.setItem('adminRole', tempRole);
      localStorage.setItem('adminAvatar', tempAvatar);
      localStorage.setItem('appName', tempAppName);
      localStorage.setItem('appLogo', tempAppLogo);
      localStorage.setItem('sidebarColor', tempSidebarColor);
      localStorage.setItem('playNotificationSound', String(tempPlaySound));
      localStorage.setItem('autoRefreshDuration', String(tempRefreshDuration));

      setIsSaving(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }, 450);
  };

  const handleSaveServer = () => {
    setIsSaving(true);
    setErrorText("");

    setTimeout(() => {
      // Commit server states
      setWebhookUrl(tempWebhookUrl);
      setMarketingWebhookUrl(tempMarketingWebhookUrl);
      setSupabaseUrl(tempSupabaseUrl);
      setSupabaseKey(tempSupabaseKey);

      // Save to localStorage
      localStorage.setItem('webhookUrl', tempWebhookUrl);
      localStorage.setItem('marketingWebhookUrl', tempMarketingWebhookUrl);
      localStorage.setItem('supabaseUrl', tempSupabaseUrl);
      localStorage.setItem('supabaseKey', tempSupabaseKey);

      setIsSaving(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }, 450);
  };

  return (
    <div className="space-y-6 max-w-4xl text-start">
      
      {/* Tab Heading */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 dark:border-gray-800/40 pb-5">
        <div>
          <h2 className="font-sans text-xl font-extrabold text-[#0c0f17] dark:text-white">
            {t.settingsTitle}
          </h2>
          <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500">
            {isRTL 
              ? "قم بضبط المعلمات العامة للتطبيق وإدارة اتصالات الويب هوك وقاعدة البيانات اللحظية." 
              : "Manage dynamic administrator bio, customize interface visuals, database links and background options."}
          </p>
        </div>

        {/* Beautiful Segmented Tab Selector */}
        <div className="flex bg-gray-100 dark:bg-gray-900/60 p-1.5 rounded-2xl w-fit border border-gray-200/5 shadow-inner">
          <button
            onClick={() => { setActiveSubTab('general'); setErrorText(''); }}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer
              ${activeSubTab === 'general'
                ? 'bg-orange-500 text-white shadow-md'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{isRTL ? "إعدادات عامة" : "General Settings"}</span>
          </button>

          <button
            onClick={() => { setActiveSubTab('server'); setErrorText(''); }}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer
              ${activeSubTab === 'server'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
          >
            <Database className="h-3.5 w-3.5" />
            <span>{isRTL ? "إعدادات السيرفر والبيانات" : "Server & Database"}</span>
          </button>
        </div>
      </div>

      <div className="max-w-3xl space-y-6">

        {activeSubTab === 'general' ? (
          /* =========================================
             1. GENERAL SETTINGS SUBSECTION
             ========================================= */
          <div className="space-y-6">
            
            {/* CARD A: App & Store Properties */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-500">
                  <Globe className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "خصائص هوية التطبيق والمتجر" : "Application Identity & Retail Branding"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                    {isRTL 
                      ? "غير اسم وشعار المتجر الرسمي ليظهر للزبائن والموظفين على واجهات النظام وفي القائمة الجانبية." 
                      : "Modify global store name and application logo branding across structural page templates."}
                  </p>
                </div>
              </div>

              {/* Store Name custom input */}
              <div className="space-y-1.5 pt-2">
                <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                  {isRTL ? "اسم المتجر / اسم التطبيق" : "Store Name / Application Text"}
                </label>
                <input
                  id="app-name-input"
                  type="text"
                  value={tempAppName}
                  onChange={(e) => setTempAppName(e.target.value)}
                  placeholder={isRTL ? "سوق برو" : "SouqPro"}
                  className="w-full h-11 rounded-xl border border-gray-200 bg-gray-50/50 px-4 text-xs font-semibold outline-none transition-all focus:border-orange-500/80 dark:border-gray-800/60 dark:bg-gray-900/40 text-gray-900 dark:text-gray-200 focus:ring-1 focus:ring-orange-500/20"
                />
              </div>

              {/* Store Logo control section */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center pt-3 border-t border-gray-100 dark:border-gray-800/20">
                <div className="relative shrink-0 mx-auto sm:mx-0">
                  {tempAppLogo ? (
                    <img
                      src={tempAppLogo}
                      alt="Temp App Logo"
                      className="h-14 w-14 rounded-xl object-contain border-2 border-orange-500/40 bg-gray-50 dark:bg-gray-900/40 p-1 shadow-sm"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-750 flex items-center justify-center text-gray-400 text-xs font-bold bg-gray-50 dark:bg-gray-900/40">
                      {isRTL ? "لا شعار" : "No Logo"}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 p-1 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow transition-all scale-90 cursor-pointer"
                    title={isRTL ? "رفع شعار" : "Upload Logo"}
                  >
                    <Upload className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoInputRef}
                      id="app-logo-file-input"
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 px-3 text-[11px] font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                    >
                      <Image className="h-3 w-3 text-orange-500" />
                      <span>{isRTL ? "رفع شعار المتجر..." : "Upload store logo..."}</span>
                    </button>
                    {tempAppLogo && (
                      <button
                        type="button"
                        onClick={() => setTempAppLogo('')}
                        className="text-[10px] text-rose-500 hover:underline font-bold"
                      >
                        {isRTL ? "إعادة تعيين للافتراضي" : "Reset to Default"}
                      </button>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="font-sans text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                      {isRTL ? "أو ضع رابطاً مباشراً لشعار المتجر" : "Or enter direct store logo URL"}
                    </label>
                    <input
                      id="app-logo-url-input"
                      type="text"
                      value={tempAppLogo}
                      onChange={(e) => setTempAppLogo(e.target.value)}
                      placeholder="https://example.com/logo.png"
                      className="w-full h-8 rounded-xl border border-gray-200/80 dark:border-gray-850 bg-gray-50/50 dark:bg-gray-900/40 px-3 text-xs text-gray-900 dark:text-white outline-none transition-all focus:border-orange-500/85 focus:ring-1 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* CARD B: Profile picture & Bio details */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-6">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-500">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "تعديل الملف الشخصي لمدير النظام" : "Admin Profile Properties"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 max-w-lg leading-relaxed">
                    {isRTL 
                      ? "غير صورة وبيانات المدير لعرضها في القائمة الجانبية والشريط العلوي للتطبيق." 
                      : "Update the manager profile details, change biological photo or roles shown on sidebar and header."}
                  </p>
                </div>
              </div>

              {/* Avatar picker container */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center pt-3 border-t border-gray-100 dark:border-gray-800/40">
                {/* Dynamic Live Preview avatar */}
                <div className="relative shrink-0 mx-auto sm:mx-0">
                  <img
                    src={tempAvatar}
                    alt="Temp Admin Avatar"
                    className="h-20 w-20 rounded-full object-cover border-4 border-orange-500 bg-gray-100 shadow-md"
                    onError={() => {
                      setTempAvatar("https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop");
                    }}
                  />
                  <button
                    id="trigger-file-upload"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 p-1.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow transition-all scale-95 cursor-pointer"
                    title={isRTL ? "رفع صورة" : "Upload File"}
                  >
                    <Upload className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Upload actions and input triggers */}
                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      id="admin-image-file-input"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      id="trigger-file-text"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-9 items-center gap-1.5 rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 px-3.5 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                    >
                      <Image className="h-3.5 w-3.5 text-orange-500" />
                      <span>{isRTL ? "اختيار صورة من جهازك..." : "Upload administrative image file..."}</span>
                    </button>
                    {tempAvatar.startsWith("data:") && (
                      <button
                        id="reset-avatar"
                        type="button"
                        onClick={() => setTempAvatar("https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop")}
                        className="text-[10px] text-rose-500 hover:underline font-bold"
                      >
                        {isRTL ? "إعادة تعيين للافتراضي" : "Reset to Default"}
                      </button>
                    )}
                  </div>

                  {/* Paste URL option */}
                  <div className="space-y-1">
                    <label className="font-sans text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                      {isRTL ? "أو ضع رابطاً مباشراً للصورة البديلة" : "Or enter direct image URL"}
                    </label>
                    <input
                      id="admin-image-url-input"
                      type="text"
                      value={tempAvatar}
                      onChange={(e) => setTempAvatar(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full h-9 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-3 text-xs text-gray-900 dark:text-white outline-none transition-all focus:border-orange-500/85 focus:ring-1 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Inputs: Profile Name and job position */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                    {isRTL ? "اسم الأدمن / المدير" : "Admin Dashboard Name"}
                  </label>
                  <input
                    id="admin-name-input"
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold text-gray-900 dark:text-white outline-none transition-all focus:border-orange-500/80 focus:ring-1 focus:ring-orange-500/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                    {isRTL ? "المسمى الوظيفي" : "Operational Team Role"}
                  </label>
                  <input
                    id="admin-role-input"
                    type="text"
                    value={tempRole}
                    onChange={(e) => setTempRole(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold text-gray-900 dark:text-white outline-none transition-all focus:border-orange-500/80 focus:ring-1 focus:ring-orange-500/20"
                  />
                </div>
              </div>
            </div>

            {/* CARD C: Palette Customizer (Sidebar Background color chooser) */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-500">
                  <Palette className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "تخصيص مظهر ولون القائمة الجانبية" : "Customize Sidebar Theme & Visuals"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                    {isRTL 
                      ? "اختر لون الخلفية الملائم لشخصية شركتك للتطبيق على القائمة الجانبية فوراً." 
                      : "Update structural sidebar backplate backgrounds to align with corporate branding visual guides."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5 pt-2">
                {/* 1. Navy Color */}
                <button
                  onClick={() => setTempSidebarColor('navy')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'navy' 
                      ? 'border-orange-500 bg-orange-50/5 dark:bg-orange-500/5 shadow-md ring-2 ring-orange-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#242f56] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "كحلي لوجستي" : "Default Navy"}</span>
                </button>

                {/* 2. Noir Black Color */}
                <button
                  onClick={() => setTempSidebarColor('noir')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'noir' 
                      ? 'border-orange-500 bg-orange-50/5 dark:bg-orange-500/5 shadow-md ring-2 ring-orange-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#0a0d14] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "أسود فخم" : "Midnight Noir"}</span>
                </button>

                {/* 3. Electric Indigo Color */}
                <button
                  onClick={() => setTempSidebarColor('indigo')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'indigo' 
                      ? 'border-orange-500 bg-orange-50/5 dark:bg-orange-500/5 shadow-md ring-2 ring-orange-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#1b254a] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "أزرق ملكي" : "Electric Navy"}</span>
                </button>

                {/* 4. Deep Forest Green Color */}
                <button
                  onClick={() => setTempSidebarColor('green')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'green' 
                      ? 'border-orange-500 bg-orange-50/5 dark:bg-orange-500/5 shadow-md ring-2 ring-orange-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#11241a] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "أخضر زمردي" : "Forest Green"}</span>
                </button>

                {/* 5. Bronze / Charcoal Color */}
                <button
                  onClick={() => setTempSidebarColor('charcoal')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'charcoal' 
                      ? 'border-orange-500 bg-orange-50/5 dark:bg-orange-500/5 shadow-md ring-2 ring-orange-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#1e1a18] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "رمادي فحمي" : "Deep Charcoal"}</span>
                </button>
              </div>
            </div>

            {/* CARD D: Interactive sound & speed properties */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-500">
                  <Sliders className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {t.systemProps}
                  </h3>
                </div>
              </div>

              {/* Chime Sound Toggle */}
              <div className="flex items-center justify-between py-3 border-b border-gray-100/55 dark:border-gray-800/30">
                <div className="flex items-center gap-3">
                  <Volume2 className="h-4 w-4 text-gray-400" />
                  <span className="font-sans text-xs font-bold text-gray-700 dark:text-gray-300">
                    {t.soundNotification}
                  </span>
                </div>
                <button
                  id="toggle-chime-sound"
                  type="button"
                  onClick={() => setTempPlaySound(!tempPlaySound)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ring-offset-2 focus:ring-2 focus:ring-orange-500
                    ${tempPlaySound ? 'bg-orange-500' : 'bg-gray-200 dark:bg-gray-700'}
                  `}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
                      ${tempPlaySound 
                        ? (language === 'ar' ? '-translate-x-5' : 'translate-x-5') 
                        : 'translate-x-0'
                      }
                    `}
                  />
                </button>
              </div>

              {/* Polling speed selector */}
              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-3">
                  <RefreshCw className="h-4 w-4 text-gray-400" />
                  <span className="font-sans text-xs font-bold text-gray-700 dark:text-gray-300">
                    {t.autoFetchDuration}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <select
                    id="auto-fetch-duration-select"
                    value={tempRefreshDuration}
                    onChange={(e) => setTempRefreshDuration(Number(e.target.value))}
                    className="rounded-xl border border-gray-200 bg-gray-50/50 px-3 py-1.5 text-xs font-bold text-gray-700 outline-none hover:bg-gray-100 dark:border-gray-800/50 dark:bg-gray-900/40 dark:text-gray-300 dark:hover:bg-gray-800"
                  >
                    <option value="5">5 {t.seconds}</option>
                    <option value="10">10 {t.seconds}</option>
                    <option value="15">15 {t.seconds}</option>
                    <option value="30">30 {t.seconds}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Error alerts */}
            {errorText && (
              <p className="font-sans text-xs font-semibold text-rose-500 animate-pulse">
                {errorText}
              </p>
            )}

            {/* Save Button for General Settings */}
            <div className="flex items-center gap-3 justify-end">
              {saveSuccess && (
                <span className="font-sans text-xs font-semibold text-emerald-600 dark:text-emerald-400 animate-pulse">
                  {isRTL ? '🎉 تم حفظ التعديلات والملف الشخصي بنجاح!' : 'Profile and settings applied successfully!'}
                </span>
              )}
              <button
                id="save-settings-btn"
                onClick={handleSaveGeneral}
                disabled={isSaving}
                className="flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-6 text-xs font-bold text-white shadow-lg shadow-orange-500/15 hover:bg-orange-600 disabled:opacity-50 transition-all cursor-pointer"
              >
                {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{t.saveBtn}</span>
              </button>
            </div>

          </div>
        ) : (
          /* =========================================
             2. SERVER & DATABASE SETTINGS SUBSECTION
             ========================================= */
          <div className="space-y-6">

            {/* CARD E: System Webhooks Configuration */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500">
                  <Terminal className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {t.webhookConfig}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                    {t.webhookDesc}
                  </p>
                </div>
              </div>

              {/* Webhook 1: Order Status Webhook */}
              <div className="space-y-1.5 pt-2">
                <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                  {isRTL ? 'رابط الـ Webhook الخاص بأحداث حالات الطلبات' : 'Order Status Webhook URL'}
                </label>
                <input
                  id="order-webhook-url-input"
                  type="text"
                  value={tempWebhookUrl}
                  onChange={(e) => setTempWebhookUrl(e.target.value)}
                  placeholder="https://example.com/status-webhook"
                  className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-mono text-gray-900 dark:text-white outline-none transition-all focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>

              {/* Webhook 2: Marketing Campaign Webhook */}
              <div className="space-y-1.5 pt-3 border-t border-gray-100 dark:border-gray-800/30">
                <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                  {isRTL ? 'رابط الـ Webhook لإرسال حملات المراسلة التسويقية (نظام المراسلات المباشرة)' : 'Marketing Campaign Campaign Webhook URL'}
                </label>
                <p className="font-sans text-[10px] text-gray-400 dark:text-gray-500 leading-none">
                  {isRTL 
                    ? "عند الضغط على إطلاق حملة في قسم التسويق، ترسل تفاصيل العملاء لهذا الرابط لتوليد المراسلات الجماعية." 
                    : "When launching customized ad lists in the marketing section, database rows are instantly posted here."}
                </p>
                <input
                  id="marketing-campaign-webhook-url"
                  type="text"
                  value={tempMarketingWebhookUrl}
                  onChange={(e) => setTempMarketingWebhookUrl(e.target.value)}
                  placeholder="https://example.com/campaign-channel"
                  className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-mono text-gray-900 dark:text-white outline-none transition-all focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* CARD F: Database Credentials Overrides (Supabase settings) */}
            <div className="backdrop-blur-md rounded-3xl border border-white bg-white/70 p-6 dark:border-gray-800/40 dark:bg-gray-950/40 shadow-sm space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "منظومة ربط وتكامل قاعدة البيانات اللحظية (Supabase)" : "Live Database Link & Sync (Supabase Credentials)"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                    {isRTL 
                      ? "اضبط بيانات وتفاصيل سيرفر قاعدة بيانات Supabase الخارجية للبدء بمزامنة الطلبات الحية في الحساب." 
                      : "Control custom database integration. Changing these details links your live tables transparently."}
                  </p>
                </div>
              </div>

              {/* Supabase URL */}
              <div className="space-y-1.5 pt-2">
                <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                  {isRTL ? 'رابط خادم قاعدة البيانات (Supabase URL)' : 'Supabase Server / Project URL'}
                </label>
                <input
                  id="supabase-url-input"
                  type="text"
                  value={tempSupabaseUrl}
                  onChange={(e) => setTempSupabaseUrl(e.target.value)}
                  placeholder="https://project-id.supabase.co"
                  className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-mono text-gray-900 dark:text-white outline-none transition-all focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>

              {/* Supabase Key */}
              <div className="space-y-1.5 pt-2">
                <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block">
                  {isRTL ? 'مفتاح الحماية للاستدعاء المستمر (Supabase Anon IP/JSON API Key)' : 'Supabase Anonymous / Public API Key'}
                </label>
                <textarea
                  id="supabase-key-input"
                  rows={2}
                  value={tempSupabaseKey}
                  onChange={(e) => setTempSupabaseKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI..."
                  className="w-full rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 p-3 text-xs font-mono text-gray-900 dark:text-white outline-none transition-all focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* Error alerts */}
            {errorText && (
              <p className="font-sans text-xs font-semibold text-rose-500 animate-pulse">
                {errorText}
              </p>
            )}

            {/* Save Button for Server & Connection Settings */}
            <div className="flex items-center gap-3 justify-end">
              {saveSuccess && (
                <span className="font-sans text-xs font-semibold text-emerald-600 dark:text-emerald-400 animate-pulse">
                  {isRTL ? '🎉 تم حفظ قنوات السيرفر وتوصيل السوبابيس بنجاح!' : 'Server and Database channels stored successfully!'}
                </span>
              )}
              <button
                id="save-server-settings-btn"
                onClick={handleSaveServer}
                disabled={isSaving}
                className="flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-6 text-xs font-bold text-white shadow-lg shadow-indigo-600/15 hover:bg-indigo-700 disabled:opacity-50 transition-all cursor-pointer"
              >
                {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{isRTL ? "مزامنة وحفظ السيرفر" : "Sync & Test Channels"}</span>
              </button>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
