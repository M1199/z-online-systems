-- ==========================================
-- هـيـكـل قـاعـدة الـبـيـانـات ومـخـطـط الـجـداول الـمـوحّـد
-- UNIFIED DATABASE SCHEMA & TABLES (PostgreSQL / Supabase)
-- ==========================================
-- هذا الملف مخصص للنسخ المباشر واللصق داخل محرر الاستعلامات (SQL Editor) 
-- الخاص بـ Supabase أو أي سيرفر PostgreSQL خارجي لتهيئة الجداول بنجاح.

-- ------------------------------------------------------------------
-- 1. جدول الطلبات (orders)
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price NUMERIC NOT NULL DEFAULT 0,
  visit_source TEXT,
  customer_type TEXT,
  payment_method TEXT,
  notes TEXT,
  status TEXT DEFAULT 'new',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- حقول الفواتير وتفاصيل السلة الإضافية لمساعدة التقارير والتحليلات
  shipping_cost NUMERIC DEFAULT 0,
  subtotal NUMERIC DEFAULT 0,
  total_price NUMERIC DEFAULT 0,
  order_items_json JSONB,
  order_summary TEXT,
  stock_deducted BOOLEAN DEFAULT FALSE,
  product_id VARCHAR(100)
);

-- إدارة الحماية والأمان (RLS-Row Level Security) لجدول الطلبات
ALTER TABLE public.orders DISABLE ROW LEVEL SECURITY;

-- الفهارس لتسريع البحث والفرز في جدول الطلبات
CREATE INDEX IF NOT EXISTS idx_orders_customer_name ON public.orders (customer_name);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders (phone);
CREATE INDEX IF NOT EXISTS idx_orders_address ON public.orders (address);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_product_name ON public.orders (product_name);

-- ------------------------------------------------------------------
-- 2. جدول المنتجات المستودعية (products)
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  sku VARCHAR(100) UNIQUE NOT NULL,
  wholesale_price NUMERIC(10, 2) DEFAULT 0.00, -- سعر الجملة
  retail_price NUMERIC(10, 2) DEFAULT 0.00,    -- سعر القطاعي (التجزئة)
  price NUMERIC(10, 2) DEFAULT 0.00,           -- الحقل الأساسي للمطابقة
  stock INT DEFAULT 0,
  min_stock INT DEFAULT 10,
  category_ar VARCHAR(100),
  category_en VARCHAR(100),
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إلغاء RLS لتبسيط الاتصال من بيئات العميل والـ Front-end
ALTER TABLE public.products DISABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------
-- 3. جدول حركات المستودع اليدوية (manual_movements)
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.manual_movements (
  id VARCHAR(100) PRIMARY KEY,
  product_name VARCHAR(255),
  sku VARCHAR(100),
  wholesale_price NUMERIC(10, 2) DEFAULT 0.00,
  retail_price NUMERIC(10, 2) DEFAULT 0.00,
  date VARCHAR(100),
  raw_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  quantity INT DEFAULT 0,
  type VARCHAR(50) DEFAULT 'manual',
  text_ar VARCHAR(255),
  text_en VARCHAR(255),
  badge_color VARCHAR(100)
);

-- إلغاء RLS لحركات المخزن
ALTER TABLE public.manual_movements DISABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------
-- 4. جدول سجل حركة المخزون التلقائي والربط (inventory_history)
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_history (
  id SERIAL PRIMARY KEY,
  product_id VARCHAR(100) REFERENCES public.products(id) ON DELETE CASCADE,
  order_id VARCHAR(100),
  movement_type VARCHAR(50), -- 'deduction' | 'refund' | 'manual'
  quantity INT NOT NULL,
  note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إلغاء RLS لسجل حركة المخازن
ALTER TABLE public.inventory_history DISABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------
-- 5. جدول العملاء المحتملين (potential_customers)
-- ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.potential_customers (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(100) NOT NULL,
  source_channel VARCHAR(100) DEFAULT 'Other',
  notes TEXT,
  status VARCHAR(100) DEFAULT 'contacted',
  interested_product VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- إلغاء RLS لحملات العملاء المحتملين لضمان استقرار الإدخال المباشر
ALTER TABLE public.potential_customers DISABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------
-- 6. تفعيل البث المباشر الفوري (Replication) للجداول المستهدفة بالتزامن الفوري
-- ------------------------------------------------------------------
ALTER publication supabase_realtime ADD TABLE public.orders;
-- ALTER publication supabase_realtime ADD TABLE public.potential_customers; -- (اختياري)
