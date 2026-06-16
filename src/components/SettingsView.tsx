import React, { useState, useRef } from 'react';
import { translations } from '../translations';
import { dbClient } from '../dbClient';
import { 
  User, RefreshCw, Volume2, Save, Upload, Image, 
  Settings, Database, Palette, Terminal, Globe, Sliders, AlertTriangle, Lock,
  Download, FileSpreadsheet, FileJson, Check
} from 'lucide-react';
import { Order } from '../types';

interface SettingsViewProps {
  language: 'ar' | 'en';
  webhookUrl: string;
  setWebhookUrl: (url: string) => void;
  playNotificationSound: boolean;
  setTempPlaySound?: any; // kept for backwards compatibility if needed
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
  dataSource: 'local' | 'sheets' | 'supabase';
  setDataSource: (val: 'local' | 'sheets' | 'supabase') => void;
  loginUsername: string;
  setLoginUsername: (u: string) => void;
  loginPassword: string;
  setLoginPassword: (p: string) => void;
  orders: Order[];
  onRestoreBackup?: (orders: Order[]) => void;
}

const SettingsView = React.memo(function SettingsView({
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
  dataSource,
  setDataSource,
  loginUsername,
  setLoginUsername,
  loginPassword,
  setLoginPassword,
  orders,
  onRestoreBackup,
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
  const [tempLoginUsername, setTempLoginUsername] = useState(loginUsername);
  const [tempLoginPassword, setTempLoginPassword] = useState(loginPassword);

  // Local temporary states for server & database connections
  const [tempWebhookUrl, setTempWebhookUrl] = useState(webhookUrl);
  const [tempMarketingWebhookUrl, setTempMarketingWebhookUrl] = useState(marketingWebhookUrl);
  const [tempSupabaseUrl, setTempSupabaseUrl] = useState(supabaseUrl);
  const [tempSupabaseKey, setTempSupabaseKey] = useState(supabaseKey);
  const [tempDataSource, setTempDataSource] = useState(dataSource);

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

  const handleExportCSV = () => {
    if (!orders || orders.length === 0) return;
    const headers = ['ID', 'Customer Name', 'Phone', 'Province', 'Product', 'Price', 'Status', 'Date', 'Email', 'Segment', 'Source'];
    const headersAr = ['الرقم التعريفي', 'اسم العميل', 'رقم الهاتف', 'المحافظة/الولاية', 'اسم المنتج', 'السعر', 'الحالة', 'التاريخ', 'البريد الإلكتروني', 'التصنيف التسويقي', 'قناة الجذب'];
    const finalHeaders = language === 'ar' ? headersAr : headers;
    
    const csvRows = orders.map(order => [
      order.id,
      order.customerName,
      order.phone,
      order.province,
      order.product,
      order.price,
      order.status,
      order.rawDate || order.date,
      order.email || '',
      order.marketingSegment || 'New',
      order.customerSource || 'WhatsApp'
    ].map(field => `"${String(field || '').replace(/"/g, '""')}"`).join(','));

    // UTF-8 BOM to support arabic inside Excel
    const csvContent = "\uFEFF" + [finalHeaders.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `orders_records_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJSON = () => {
    if (!orders || orders.length === 0) return;
    const jsonContent = JSON.stringify(orders, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `orders_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const backupInputRef = useRef<HTMLInputElement>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        
        if (!Array.isArray(parsed)) {
          throw new Error(isRTL ? "صيغة الملف غير صالحة. تأكد من تحميل ملف نسخة احتياطية صحيح" : "Invalid backup file format. Make sure it is a valid JSON array");
        }

        // Quick structural validation
        const isValid = parsed.length === 0 || parsed.every((item: any) => item && typeof item === 'object' && ('customerName' in item || 'customer_name' in item));
        if (!isValid) {
          throw new Error(isRTL ? "محتوى الملف لا يتطابق مع نموذج البيانات المطلوب لوحة التحكم" : "File content does not match the dashboard data scheme");
        }

        if (onRestoreBackup) {
          onRestoreBackup(parsed);
          localStorage.setItem('localOrders', JSON.stringify(parsed));
          setRestoreSuccess(true);
          setRestoreError(null);
          setTimeout(() => setRestoreSuccess(false), 5000);
        } else {
          throw new Error(isRTL ? "لوحة التوجيه غير مهيأة لاستعادة البيانات" : "State routing callback not bound");
        }
      } catch (err: any) {
        setRestoreError(err.message || (isRTL ? "حدث خطأ غير متوقع أثناء تفريغ محتوى الملف" : "Unexpected error parsing the file"));
        setRestoreSuccess(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveGeneral = async () => {
    setIsSaving(true);
    setErrorText("");

    const newUsername = tempLoginUsername.trim();
    const newPassword = tempLoginPassword.trim();

    if (!newUsername || !newPassword) {
      setErrorText(isRTL ? "اسم المستخدم وكلمة المرور مطلوبة لأمان التطبيق!" : "Username and password are required for app security!");
      setIsSaving(false);
      return;
    }
    
    // Database credentials sync logic
    try {
      // 1. Try to find if there is an existing database user matching the original local state loginUsername
      const { data: rowByOldName } = await dbClient
        .from('system_users')
        .select('*')
        .eq('username', loginUsername)
        .maybeSingle();

      if (rowByOldName) {
        // Update both username and password for this record
        const { error: updateError } = await dbClient
          .from('system_users')
          .update({ username: newUsername, password: newPassword })
          .eq('id', rowByOldName.id);
        
        if (updateError) {
          console.warn("Could not update credentials for old user name inside system_users table:", updateError);
        }
      } else {
        // 2. Otherwise check if there is a user with the new username
        const { data: rowByNewName } = await dbClient
          .from('system_users')
          .select('*')
          .eq('username', newUsername)
          .maybeSingle();

        if (rowByNewName) {
          // Keep same username but update its password
          const { error: updateError } = await dbClient
            .from('system_users')
            .update({ password: newPassword })
            .eq('id', rowByNewName.id);
          
          if (updateError) {
            console.warn("Could not update password for new username inside system_users table:", updateError);
          }
        } else {
          // 3. Otherwise treat it as a new profile and insert a corresponding row in system_users
          const { error: insertError } = await dbClient
            .from('system_users')
            .insert([{ username: newUsername, password: newPassword }]);
          
          if (insertError) {
            console.warn("Could not insert new login user inside system_users table:", insertError);
          }
        }
      }
    } catch (dbErr) {
      console.warn("Cloud credentials sync had a network/connection failure, falling back to local storage:", dbErr);
    }

    // Commit state changes locally
    setAdminName(tempName);
    setAdminRole(tempRole);
    setAdminAvatar(tempAvatar);
    setAppName(tempAppName);
    setAppLogo(tempAppLogo);
    setSidebarColor(tempSidebarColor);
    setPlayNotificationSound(tempPlaySound);
    setAutoRefreshDuration(tempRefreshDuration);
    setLoginUsername(newUsername);
    setLoginPassword(newPassword);

    // Save to localStorage as redundancy configuration
    localStorage.setItem('adminName', tempName);
    localStorage.setItem('adminRole', tempRole);
    localStorage.setItem('adminAvatar', tempAvatar);
    localStorage.setItem('appName', tempAppName);
    localStorage.setItem('appLogo', tempAppLogo);
    localStorage.setItem('sidebarColor', tempSidebarColor);
    localStorage.setItem('playNotificationSound', String(tempPlaySound));
    localStorage.setItem('autoRefreshDuration', String(tempRefreshDuration));
    localStorage.setItem('loginUsername', newUsername);
    localStorage.setItem('loginPassword', newPassword);

    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSaveServer = () => {
    setIsSaving(true);
    setErrorText("");
    
    setTimeout(() => {
      // Commit states
      setWebhookUrl(tempWebhookUrl);
      setMarketingWebhookUrl(tempMarketingWebhookUrl);
      setSupabaseUrl(tempSupabaseUrl);
      setSupabaseKey(tempSupabaseKey);
      setDataSource(tempDataSource);

      // Save to localStorage
      localStorage.setItem('webhookUrl', tempWebhookUrl);
      localStorage.setItem('marketingWebhookUrl', tempMarketingWebhookUrl);
      localStorage.setItem('supabaseUrl', tempSupabaseUrl);
      localStorage.setItem('supabaseKey', tempSupabaseKey);
      localStorage.setItem('dbUrl', tempSupabaseUrl);
      localStorage.setItem('dbKey', tempSupabaseKey);
      localStorage.setItem('dataSource', tempDataSource);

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
          <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-200">
            {isRTL 
              ? "قم بضبط المعلمات العامة للتطبيق وتخصيص الملف الشخصي وتوصيلات الـ Webhooks وقاعدة البيانات." 
              : "Manage dynamic administrator bio, customize interface visuals, webhooks, and background cloud options."}
          </p>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex gap-2 border-b border-gray-100 dark:border-gray-800/40 pb-px">
        <button
          type="button"
          onClick={() => setActiveSubTab('general')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'general' 
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-extrabold' 
              : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          {isRTL ? "إعدادات الهوية والعامة" : "General & Identity Branding"}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('server')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'server' 
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-extrabold' 
              : 'border-transparent text-gray-400 hover:text-gray-650 dark:hover:text-gray-300'
          }`}
        >
          {isRTL ? "روابط الـ Webhooks والمزامنة" : "API Webhooks & Cloud Databases"}
        </button>
      </div>

      <div className="max-w-3xl space-y-6">
        {activeSubTab === 'general' ? (
          <div className="space-y-6">
            
            {/* CARD A: App & Store Properties */}
          <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                  {isRTL ? "خصائص هوية التطبيق والمتجر" : "Application Identity & Retail Branding"}
                </h3>
                <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white leading-relaxed">
                  {isRTL 
                    ? "غير اسم وشعار المتجر الرسمي ليظهر للزبائن والموظفين على واجهات النظام وفي القائمة الجانبية." 
                    : "Modify global store name and application logo branding across structural page templates."}
                </p>
              </div>
            </div>

            {/* Store Name custom input */}
            <div className="space-y-1.5 pt-2">
              <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider">
                {isRTL ? "اسم المتجر / اسم التطبيق" : "Store Name / Application Text"}
              </label>
              <input
                id="app-name-input"
                type="text"
                value={tempAppName}
                onChange={(e) => setTempAppName(e.target.value)}
                placeholder={isRTL ? "سوق برو" : "SouqPro"}
                className="w-full h-11 rounded-xl border border-gray-200 bg-gray-50/50 px-4 text-xs font-semibold outline-none transition-all focus:border-emerald-500/80 dark:border-gray-800/60 dark:bg-gray-900/40 text-gray-900 dark:text-gray-200 focus:ring-1 focus:ring-emerald-500/20"
              />
            </div>

            {/* Store Logo control section */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center pt-3 border-t border-gray-100 dark:border-gray-800/25">
              <div className="relative shrink-0 mx-auto sm:mx-0">
                {tempAppLogo ? (
                  <img
                    src={tempAppLogo}
                    alt="Temp App Logo"
                    className="h-14 w-14 rounded-full object-cover border-2 border-emerald-500/40 bg-gray-50 dark:bg-gray-900/40 p-1 shadow-sm"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full border-2 border-dashed border-gray-300 dark:border-gray-750 flex items-center justify-center text-gray-400 text-xs font-bold bg-gray-50 dark:bg-gray-900/40">
                    {isRTL ? "لا شعار" : "No Logo"}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 p-1 rounded-full bg-emerald-650 hover:bg-emerald-700 text-white shadow transition-all scale-90 cursor-pointer"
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
                    <Image className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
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
                  <label className="font-sans text-[10px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                    {isRTL ? "أو ضع رابطاً مباشراً لشعار المتجر" : "Or enter direct store logo URL"}
                  </label>
                  <input
                    id="app-logo-url-input"
                    type="text"
                    value={tempAppLogo}
                    onChange={(e) => setTempAppLogo(e.target.value)}
                    placeholder="https://example.com/logo.png"
                    className="w-full h-8 rounded-xl border border-gray-200/80 dark:border-gray-850 bg-gray-50/50 dark:bg-gray-900/40 px-3 text-xs text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/85 focus:ring-1 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            </div>
          </div>

            {/* CARD B: Profile picture & Bio details */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-6">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "تعديل الملف الشخصي لمدير النظام" : "Admin Profile Properties"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white max-w-lg leading-relaxed">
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
                    className="h-20 w-20 rounded-full object-cover border-4 border-emerald-500 bg-gray-100 shadow-md"
                    onError={() => {
                      setTempAvatar("https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop");
                    }}
                  />
                  <button
                    id="trigger-file-upload"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 p-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow transition-all scale-95 cursor-pointer"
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
                      <Image className="h-3.5 w-3.5 text-emerald-550" />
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
                    <label className="font-sans text-[10px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                      {isRTL ? "أو ضع رابطاً مباشراً للصورة البديلة" : "Or enter direct image URL"}
                    </label>
                    <input
                      id="admin-image-url-input"
                      type="text"
                      value={tempAvatar}
                      onChange={(e) => setTempAvatar(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full h-9 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-3 text-xs text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/85 focus:ring-1 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Inputs: Profile Name and job position */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider">
                    {isRTL ? "اسم الأدمن / المدير" : "Admin Dashboard Name"}
                  </label>
                  <input
                    id="admin-name-input"
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider">
                    {isRTL ? "المسمى الوظيفي" : "Operational Team Role"}
                  </label>
                  <input
                    id="admin-role-input"
                    type="text"
                    value={tempRole}
                    onChange={(e) => setTempRole(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            </div>

            {/* CARD E: System Security & Authentication Credentials */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "أمان النظام وبيانات الدخول للوحة التحكم" : "System Security & Dashboard Credentials"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white leading-relaxed">
                    {isRTL 
                      ? "قم بتغيير اسم المستخدم وكلمة المرور لتأمين لوحة مبيعات متجرك ومزامنة البيانات اللحظية." 
                      : "Modify the administrator username and password to secure your store analytics area and real-time syncing."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider">
                    {isRTL ? "اسم المستخدم للوحة" : "Login Username"}
                  </label>
                  <input
                    id="settings-username-input"
                    type="text"
                    value={tempLoginUsername}
                    onChange={(e) => setTempLoginUsername(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/20"
                    placeholder="admin"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                    {isRTL ? "كلمة المرور الجديدة" : "New Secure Password"}
                  </label>
                  <input
                    id="settings-password-input"
                    type="text"
                    value={tempLoginPassword}
                    onChange={(e) => setTempLoginPassword(e.target.value)}
                    className="w-full h-11 rounded-xl border border-gray-200/80 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/40 px-4 text-xs font-semibold font-mono text-gray-900 dark:text-white outline-none transition-all focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/20 text-start"
                    placeholder="Enter new password"
                  />
                </div>
              </div>
            </div>

            {/* CARD C: Palette Customizer (Sidebar Background color chooser) */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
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
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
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
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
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
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-350'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#1b254a] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "أزرق ملكي" : "Electric Navy"}</span>
                </button>

                {/* 4. Deep Forest Green Color */}
                <button
                  onClick={() => setTempSidebarColor('green')}
                  className={`flex flex-col items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer
                    ${tempSidebarColor === 'green' 
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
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
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-300'}`}
                >
                  <div className="h-8 w-8 rounded-full bg-[#1e1a18] shadow-inner mb-2 border border-white/10" />
                  <span className="font-sans text-[11px] font-bold text-gray-700 dark:text-gray-300">{isRTL ? "رمادي فحمي" : "Deep Charcoal"}</span>
                </button>
              </div>
            </div>

            {/* CARD D: Interactive sound & speed properties */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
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
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ring-offset-2 focus:ring-2 focus:ring-emerald-500
                    ${tempPlaySound ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-gray-700'}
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

            {/* CARD F: Secure Data Backup & Export */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-205 dark:border-[#1e293b]/50 space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <Database className="h-5 w-5" />
                </div>
                <div className="text-start">
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "النسخ الاحتياطي وتصدير البيانات الآمن" : "Secure Data Backup & Local Export"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                    {isRTL 
                      ? "قم بتصدير بيانات جميع الطلبات المسجلة محلياً في متناول يدك لضمان توافر البيانات وأمّان متجرك الدائم." 
                      : "Export all registered orders to local files to maintain full physical data backups and offline safety."}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gray-50/50 dark:bg-gray-900/10 border border-gray-100 dark:border-gray-800/10 flex flex-col sm:flex-row justify-between items-center gap-4 text-start">
                <div>
                  <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    {isRTL ? "مجموع سجلات الطلبات المتاحة" : "Total Ready Order Records"}
                  </div>
                  <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                    {orders?.length || 0} <span className="text-xs font-normal text-gray-500">{isRTL ? "طلب مسجل" : "records"}</span>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
                  {/* Export EXCEL/CSV */}
                  <button
                    id="export-csv-btn"
                    onClick={handleExportCSV}
                    disabled={!orders || orders.length === 0}
                    type="button"
                    className="flex-1 sm:flex-none h-11 px-4 flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-[#181f33] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 dark:hover:border-emerald-500/60 transition-all text-xs font-bold text-gray-750 dark:text-gray-200 cursor-pointer disabled:opacity-40"
                  >
                    <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-500" />
                    <span>{isRTL ? "تصدير Excel (CSV)" : "Export CSV (Excel)"}</span>
                  </button>

                  {/* Export JSON Backup */}
                  <button
                    id="export-json-btn"
                    onClick={handleExportJSON}
                    disabled={!orders || orders.length === 0}
                    type="button"
                    className="flex-1 sm:flex-none h-11 px-4 flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-[#181f33] border border-gray-200 dark:border-gray-800 hover:border-indigo-500 dark:hover:border-indigo-500/60 transition-all text-xs font-bold text-gray-750 dark:text-gray-200 cursor-pointer disabled:opacity-40"
                  >
                    <FileJson className="h-4.5 w-4.5 text-indigo-500" />
                    <span>{isRTL ? "نسخة احتياطية (JSON)" : "System Backup (JSON)"}</span>
                  </button>
                </div>
              </div>

              {/* Restore/Upload Backup block */}
              <div className="p-4 rounded-2xl border border-dashed border-gray-200 dark:border-zinc-800 bg-gray-50/25 dark:bg-zinc-900/5 space-y-3 text-start">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-sans text-xs font-black text-gray-800 dark:text-white uppercase tracking-wide">
                      {isRTL ? "استيراد واستعادة نسخة احتياطية للفواتير والبيانات" : "Import & Restore System Backup"}
                    </h4>
                    <p className="font-sans text-[10px] text-gray-400 dark:text-gray-300 mt-1 leading-relaxed">
                      {isRTL 
                        ? "اختر ملف النسخة الاحتياطية بصيغة JSON التي قمت بتصديرها مسبقاً لاستعادتها فوراً لتحديث قاعدة البيانات المتاحة بالنظام."
                        : "Upload a valid JSON backup file that was previously exported to instantly recover your dashboard system database."}
                    </p>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="h-10 px-4.5 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white font-sans text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-indigo-500/10 shrink-0 select-none"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{isRTL ? "رفع واستعادة البيانات" : "Upload JSON"}</span>
                  </button>
                  
                  <input
                    type="file"
                    ref={backupInputRef}
                    onChange={handleImportBackup}
                    accept=".json"
                    className="hidden"
                  />
                </div>

                {/* Success Alert */}
                {restoreSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-4 w-4 shrink-0 animate-bounce" />
                    <span className="font-sans text-[11px] font-bold">
                      {isRTL ? "🎉 تم استيراد واستعادة البيانات والطلبات بنجاح وتحديث كافة السجلات بالكامل!" : "🎉 Backup successfully parsed & all orders restored!"}
                    </span>
                  </div>
                )}

                {/* Error Alert */}
                {restoreError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center gap-2 text-rose-500">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="font-sans text-[11px] font-semibold">
                      {restoreError}
                    </span>
                  </div>
                )}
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
                className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/15 px-6 text-xs font-bold disabled:opacity-50 transition-all cursor-pointer"
              >
                {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{t.saveBtn}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Card 1: Data Connection Mode Selection */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md border border-gray-100 dark:border-[#1e293b]/50 space-y-5 text-start">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "مكان ومصدر مزامنة البيانات" : "Data Connection & Local Sync Engine"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white leading-relaxed">
                    {isRTL 
                      ? "اختر ما إذا كنت ترغب بتخزين فواتير الطلبات وحفظها محلياً بمتصفحك فقط، أو ربطها بقاعدة بيانات سحابية متقدمة لمزامنة الموظفين فوراً." 
                      : "Choose whether to persist order records within local browser memory or integrate with Supabase cloud."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* Local Demo */}
                <button
                  type="button"
                  onClick={() => setTempDataSource('local')}
                  className={`flex items-start p-4 rounded-2xl border transition-all text-start cursor-pointer group ${
                    tempDataSource === 'local' 
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-250'
                  }`}
                >
                  <div className="space-y-1">
                    <span className="font-sans text-xs font-black text-gray-800 dark:text-white block">
                      {isRTL ? "📁 تخزين محلي وتصدير يدوي" : "📁 Local Browser Storage Only"}
                    </span>
                    <span className="font-sans text-[11px] text-gray-400 dark:text-white block leading-relaxed">
                      {isRTL 
                        ? "سرعة فائقة مخصصة للتجربة دون خوادم خارجية وقابلة للتصدير للنسخ الاحتياطي اليدوي بملفات ملموسة."
                        : "Ultra-fast response stored totally in your browser Cache. Safe for offline or manual spreadsheet exports."}
                    </span>
                  </div>
                </button>

                {/* Supabase */}
                <button
                  type="button"
                  onClick={() => setTempDataSource('supabase')}
                  className={`flex items-start p-4 rounded-2xl border transition-all text-start cursor-pointer group ${
                    tempDataSource === 'supabase' 
                      ? 'border-emerald-500 bg-emerald-50/5 dark:bg-emerald-500/5 shadow-md ring-2 ring-emerald-400/20' 
                      : 'border-gray-100 bg-gray-50/50 dark:border-gray-800/40 dark:bg-gray-900/10 hover:border-gray-250'
                  }`}
                >
                  <div className="space-y-1">
                    <span className="font-sans text-xs font-black text-gray-800 dark:text-white block">
                      {isRTL ? "⚡ قاعدة بيانات Supabase السحابية" : "⚡ Supabase Real-Time Cloud Engine"}
                    </span>
                    <span className="font-sans text-[11px] text-gray-400 dark:text-white block leading-relaxed">
                      {isRTL 
                        ? "ربط فوري يربط الموظفين واللوجستيات ليروا كافة التعديلات على الشحنات وحالة التوصيل لحظة بلحظة."
                        : "Connect dynamic Cloud instances to let active team members and agents view live status updates instantly."}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Card 2: Supabase Credentials */}
            {tempDataSource === 'supabase' && (
              <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md border border-gray-100 dark:border-[#1e293b]/50 space-y-5 text-start animate-slideDown">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400">
                    <Terminal className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                      {isRTL ? "معلمات الاتصال بقاعدة البيانات السحابية" : "Supabase Connection Credentials"}
                    </h3>
                    <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white leading-relaxed">
                      {isRTL 
                        ? "أنت متصل الآن بالمزود السحابي الرسمي. يمكنك تغيير المعلمات للاتصال بمستودعك أو حساب مخصص." 
                        : "Provide your API boundaries for the PostgreSQL Cloud service. Please secure these secrets in runtime."}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                      {isRTL ? "رابط خادم Supabase URL" : "Supabase Access API Endpoint (URL)"}
                    </label>
                    <input
                      type="text"
                      value={tempSupabaseUrl}
                      onChange={(e) => setTempSupabaseUrl(e.target.value)}
                      placeholder="https://your-project.supabase.co"
                      className="w-full h-11 rounded-xl border border-gray-200 bg-white dark:bg-gray-900 px-4 text-xs font-mono outline-none transition-all focus:border-purple-550 dark:border-gray-800/60 dark:text-gray-200"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                      {isRTL ? "المفتاح العام Anon Key" : "Supabase Public Access Key (Anon Key)"}
                    </label>
                    <input
                      type="password"
                      value={tempSupabaseKey}
                      onChange={(e) => setTempSupabaseKey(e.target.value)}
                      placeholder="eyJhbGciOiJIUzI1NiIs..."
                      className="w-full h-11 rounded-xl border border-gray-200 bg-white dark:bg-gray-900 px-4 text-xs font-mono outline-none transition-all focus:border-purple-550 dark:border-gray-800/60 dark:text-gray-200"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Card 3: Webhooks Integration urls */}
            <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md border border-gray-100 dark:border-[#1e293b]/50 space-y-5 text-start font-sans">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                  <Globe className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-sans text-sm font-bold text-gray-800 dark:text-white leading-none">
                    {isRTL ? "روابط الـ Webhooks والتكامل مع n8n" : "Operational & SMS Marketing Webhooks"}
                  </h3>
                  <p className="mt-2 font-sans text-xs text-gray-400 dark:text-white leading-relaxed">
                    {isRTL 
                      ? "قم بتغذية روابط n8n بالمنافذ النشطة لمعالجة الطلبات وإطلاق حملات رسائل العملاء." 
                      : "Define targeted API webhook pipelines to trigger operational order state and bulk SMS campaigns from n8n panels."}
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-2 font-sans">
                {/* Order update webhook */}
                <div className="space-y-1.5">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                    {isRTL ? "رابط الـ Webhook للطلبات وتحديث الحالات" : "Primary Orders Webhook URL (Operational)"}
                  </label>
                  <input
                    type="text"
                    value={tempWebhookUrl}
                    onChange={(e) => setTempWebhookUrl(e.target.value)}
                    placeholder="https://your-n8n.cloud/webhook/orders"
                    className="w-full h-11 rounded-xl border border-gray-200 bg-white dark:bg-gray-900 px-4 text-xs font-semibold outline-none transition-all focus:border-blue-500 dark:border-gray-800/60 dark:text-gray-200"
                  />
                  <p className="font-sans text-[10px] text-gray-400 dark:text-gray-200 leading-snug">
                    {isRTL 
                      ? "يقوم النظام بإرسال تفاصيل الفاتورة فورياً لهذا الرابط عند تحديث حالة أي شحنة (مثال: من 'قيد المعالجة' إلى 'تم الرفض')."
                      : "Triggered instantly by the dashboard system when order statuses are toggled/updated in real-time."}
                  </p>
                </div>

                {/* Marketing Campaign SMS webhook */}
                <div className="space-y-1.5 pt-2 border-t border-gray-100/35 dark:border-gray-800/30">
                  <label className="font-sans text-[11px] font-bold text-gray-400 dark:text-gray-300 uppercase tracking-wider block">
                    {isRTL ? "رابط الـ Webhook لحملات الرسائل التسويقية (Bulk SMS)" : "Marketing SMS/WhatsApp Campaign Webhook URL"}
                  </label>
                  <input
                    type="text"
                    value={tempMarketingWebhookUrl}
                    onChange={(e) => setTempMarketingWebhookUrl(e.target.value)}
                    placeholder="https://your-n8n.cloud/webhook/marketing"
                    className="w-full h-11 rounded-xl border border-gray-200 bg-white dark:bg-gray-900 px-4 text-xs font-semibold outline-none transition-all focus:border-blue-500 dark:border-gray-800/60 dark:text-gray-200"
                  />
                  <p className="font-sans text-[10px] text-gray-400 dark:text-gray-200 leading-snug">
                    {isRTL 
                      ? "يتم إرسال أرقام الهواتف والرسائل المستهدفة لهذا الرابط عند إطلاق حملة تسويقية ترويجية للعملاء."
                      : "Receives raw customer arrays and SMS content templates when triggering text campaigns from the Customers tab."}
                  </p>
                </div>
              </div>
            </div>

            {/* Error alerts */}
            {errorText && (
              <p className="font-sans text-xs font-semibold text-rose-500 animate-pulse text-start">
                {errorText}
              </p>
            )}

            {/* Save Button for Server Settings */}
            <div className="flex items-center gap-3 justify-end">
              {saveSuccess && (
                <span className="font-sans text-xs font-semibold text-emerald-600 dark:text-emerald-400 animate-pulse">
                  {isRTL ? '🎉 تم حفظ وتحديث معلمات المزامنة والسيرفر بنجاح!' : 'Server & integration settings applied successfully!'}
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveServer}
                disabled={isSaving}
                className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/15 px-6 text-xs font-bold disabled:opacity-50 transition-all cursor-pointer"
              >
                {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{t.saveBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default SettingsView;
