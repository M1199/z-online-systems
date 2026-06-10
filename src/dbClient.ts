import { createClient } from '@supabase/supabase-js';

// ==========================================
// ضع بيانات ربط قاعدة البيانات الخاصة بك هنا
// DATABASE CONNECTION CONFIGURATION INDEX
// ==========================================
const DIRECT_DATABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://pnvyqyocpabnjaicwxsm.supabase.co';
const DIRECT_DATABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBudnlxeW9jcGFibmphaWN3eHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjY2MzEsImV4cCI6MjA5NTY0MjYzMX0.Twv7HHFUQZOFEtW91OjeuO8GOOmBtMiAMBbXqkdLa2A';

let cachedClient: any = null;
let cachedUrl = '';
let cachedKey = '';

const getClient = () => {
  const url = localStorage.getItem('supabaseUrl') || localStorage.getItem('dbUrl') || DIRECT_DATABASE_URL;
  const key = localStorage.getItem('supabaseKey') || localStorage.getItem('dbKey') || DIRECT_DATABASE_ANON_KEY;
  
  if (!cachedClient || cachedUrl !== url || cachedKey !== key) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    cachedUrl = url;
    cachedKey = key;
  }
  return cachedClient;
};

// We export a white-labeled database client proxy
export const dbClient = new Proxy({} as any, {
  get(target, prop) {
    const client = getClient();
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  }
});

// For backwards compatibility and white-labeling
export const supabase = dbClient;
