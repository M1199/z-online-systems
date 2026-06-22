/**
 * ==========================================
 * هـيـكـل قـاعـدة الـبـيـانـات ومـخـطـط الـجـداول
 * DATABASE SCHEMAS & TABLES DOCUMENTATION
 * ==========================================
 * 
 * هذا الملف يحتوي على هياكل الجداول (SQL Schemas) الخاصة بقواعد بيانات التطبيق 
 * لتسهيل نسخها، مراجعتها، أو إنشائها مباشرة في لوحة تحكم قاعدة البيانات (Supabase/PostgreSQL).
 */

/**
 * 1. جدول الطلبات (orders)
 * يحتوي على كافة بيانات المشتريات، سلة المشتريات، والعناوين ومصادر الزيارة والربط مع شركات الشحن.
 */
export const ORDERS_SQL_SCHEMA = `-- 1. إنشاء جدول الطلبات في قاعدة البيانات
CREATE TABLE public.orders (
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

-- 2. تفعيل صلاحيات الوصول العام لضمان الاتصال وقراءة وتحديث البيانات بنجاح في التطبيق
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read" ON orders FOR SELECT USING (true);
CREATE POLICY "Allow public insert" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update" ON orders FOR UPDATE USING (true);
CREATE POLICY "Allow public delete" ON orders FOR DELETE USING (true);

-- 3. تفعيل البث المباشر الفوري (Realtime / Replication) لتحديث التطبيق فوراً عند أي تعديل بالخلفية
ALTER publication supabase_realtime ADD TABLE orders;

-- 4. إنشاء فهارس (Indexes) مخصصة لتسريع الفرز والبحث المركب والتقارير عند وجود آلاف السجلات
CREATE INDEX IF NOT EXISTS idx_orders_customer_name ON public.orders (customer_name);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders (phone);
CREATE INDEX IF NOT EXISTS idx_orders_address ON public.orders (address);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_product_name ON public.orders (product_name);`;

/**
 * 2. جدول المنتجات (products)
 * يحتوي على قائمة بجميع منتجات المستودع، الأسعار (الجملة والتجزئة)، مستوى المخزون، والحد الأدنى للتنبيه.
 */
export const PRODUCTS_SQL_SCHEMA = `-- 1. إنشاء جدول المنتجات (إذا لم يكن موجوداً)
CREATE TABLE IF NOT EXISTS products (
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

-- 2. إيقاف جدار الأمان (RLS) للسماح بالكتابة والقراءة من التطبيق مباشرة دون شروط
ALTER TABLE products DISABLE ROW LEVEL SECURITY;`;

/**
 * 3. جدول حركات المستودع اليدوية (manual_movements)
 * يسجل حركات الإيداع والصرف أو الجرد الفوري للمنتجات داخل المستودع.
 */
export const MOVEMENTS_SQL_SCHEMA = `-- 2. إنشاء جدول حركات المستودع اليدوية (إذا لم يكن موجوداً)
CREATE TABLE IF NOT EXISTS manual_movements (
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
);`;

/**
 * 4. جدول سجل حركة المخزون التلقائي والربط (inventory_history)
 * يربط بين حركة المخزون وتغيرات الطلب (خصم عند الشحن / إرجاع للمستودع عند إلغاء أو حذف الطلبية).
 */
export const INVENTORY_HISTORY_SQL_SCHEMA = `-- 3. إنشاء جدول سجل حركة المخزون التلقائي والربط (إذا لم يكن موجوداً)
CREATE TABLE IF NOT EXISTS inventory_history (
  id SERIAL PRIMARY KEY,
  product_id VARCHAR(100) REFERENCES products(id) ON DELETE CASCADE,
  order_id VARCHAR(100),
  movement_type VARCHAR(50), -- 'deduction' | 'refund' | 'manual'
  quantity INT NOT NULL,
  note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);`;

/**
 * 5. جدول العملاء المحتملين (potential_customers)
 * لإدارة جهات الاتصال، الصفقات، وحملات التسويق وإدارة علاقات العملاء (CRM).
 */
export const POTENTIAL_CUSTOMERS_SQL_SCHEMA = `-- ملاحظة: لتغيير نوع حقل المعرّف (ID) ليصبح تلقائياً، يجب حذف الجدول القديم أولاً إن وجد:
DROP TABLE IF EXISTS potential_customers CASCADE;

-- 1. إنشاء جدول العملاء المحتملين (Leads Table) مع توليد الرقم التلقائي (ID) لسلسلة سوبابيس
CREATE TABLE potential_customers (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(100) NOT NULL,
  source_channel VARCHAR(100) DEFAULT 'Other',
  notes TEXT,
  status VARCHAR(100) DEFAULT 'contacted',
  interested_product VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. إيقاف جدار الأمان (RLS) للسماح بالكتابة والقراءة المباشرة من التطبيق دون تعقيدات
ALTER TABLE potential_customers DISABLE ROW LEVEL SECURITY;`;
