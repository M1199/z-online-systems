import { createClient } from '@supabase/supabase-js';

const getClient = () => {
  const url = localStorage.getItem('supabaseUrl') || 'https://nyijjorepefyrqpxyvfv.supabase.co';
  const key = localStorage.getItem('supabaseKey') || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im55aWpqb3JlcGVmeXJxcHh5dmZ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0ODYzOTIsImV4cCI6MjA5NTA2MjM5Mn0.sFR7J1ZXbVS_CEVVh8dm5lEo_poofX4MJQpYaMT5mrc';
  return createClient(url, key, {
    auth: {
      persistSession: false
    }
  });
};

// We export a Proxy that forwards everything to the dynamic client
export const supabase = new Proxy({} as any, {
  get(target, prop) {
    const client = getClient();
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  }
});
