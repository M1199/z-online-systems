/**
 * ==========================================
 * مـلف إعـدادات الـبيـئة والـمفاتـيح الـسريـة
 * ENVIRONMENT CONFIGURATION & SECRETS MANAGER
 * ==========================================
 * 
 * هذا الملف يقوم بتجميع وتنظيم كافة المفاتيح البرمجية (API Keys) والروابط الخارجية 
 * والويب هوك (Webhooks) في مكان واحد وموحد ليسهل الوصول والتعديل عليها دون تكرار في الكود.
 */

// الروابط الافتراضية وقيم الاحتياط لحماية التطبيق من الانهيار في حالة غياب مفاتيح البيئة
const DEFAULT_SUPABASE_URL = 'https://pnvyqyocpabnjaicwxsm.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBudnlxeW9jcGFibmphaWN3eHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjY2MzEsImV4cCI6MjA5NTY0MjYzMX0.Twv7HHFUQZOFEtW91OjeuO8GOOmBtMiAMBbXqkdLa2A';
const DEFAULT_N8N_WEBHOOK = 'https://zonline49.app.n8n.cloud/webhook/datam';

export const ENV = {
  /**
   * رابط اتصال السيرفر مع Supabase Database
   */
  SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,

  /**
   * المفتاح العام (Anon Key/Public Key) للتخاطب الآمن مع قواعد بيانات Supabase
   */
  SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,

  /**
   * رابط الويب هوك (Webhook) للربط مع n8n أو أدوات الأتمتة لإرسال الإشعارات وحملات التسويق
   */
  N8N_WEBHOOK: import.meta.env.VITE_N8N_WEBHOOK || DEFAULT_N8N_WEBHOOK,

  /**
   * رابط الاستضافة الأساسي للتطبيق
   */
  APP_URL: import.meta.env.VITE_APP_URL || '',
  
  /**
   * التحقق مما إذا كان التطبيق يعمل في وضع التطوير المحلي أو الإنتاج
   */
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
};

export default ENV;
