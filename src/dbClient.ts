import { createClient } from '@supabase/supabase-js';
import { ENV } from './config/env';

// ==========================================
// ضع بيانات ربط قاعدة البيانات الخاصة بك هنا
// DATABASE CONNECTION CONFIGURATION INDEX
// ==========================================
const DIRECT_DATABASE_URL = ENV.SUPABASE_URL;
const DIRECT_DATABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY;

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
