import React, { useState, useMemo, useEffect } from 'react';
import { dbClient as database } from '../dbClient';
import { Order, OrderStatus } from '../types';
import { 
  Users, Search, Filter, Download, FileText, Phone, MapPin, 
  Sparkles, Coins, ShoppingBag, SlidersHorizontal, UserCheck, 
  Smile, AlertCircle, X, ChevronRight, Check, Send, Sparkle, Activity,
  ChevronLeft, ChevronsLeft, ChevronsRight, Zap, Receipt,
  Plus, Trash2, Edit, MessageSquare, Clock, MessageCircle, Compass, RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ShippingInvoiceModal from './ShippingInvoiceModal';
import PrintOrdersReportModal from './PrintOrdersReportModal';

interface CustomersViewProps {
  language: 'ar' | 'en';
  orders: Order[];
  marketingWebhookUrl?: string;
  dataSource?: 'local' | 'sheets' | 'supabase';
}

export interface CustomerProfile {
  id: string; // Phone or computed ID
  name: string;
  phone: string;
  province: string;
  totalOrders: number;
  totalSpent: number;
  favoriteProduct: string;
  lastOrderDate: string;
  lastOrderRawDate?: string;
  statusHistory: OrderStatus[];
  ordersList: Order[];
  marketingTag: 'VIP' | 'Regular' | 'Idle' | 'Winback' | 'New';
  customerSource: string;
}

// Robust cross-browser Arabic-English compliant date parser helper
export const parseSafeDate = (dateStr: any): Date | null => {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;

  let cleanStr = String(dateStr).trim();
  
  // 1. Clear out common unicode bidirectional control characters often injected by Localized strings (e.g., \u200E)
  cleanStr = cleanStr.replace(/[\u200E\u200F\u202A\u202B\u202C]/g, '').trim();
  
  // 2. Map Arabic numerals to English numerals
  const arabicDigits = /[٠١٢٣٤٥٦٧٨٩]/g;
  const arabicMap = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  cleanStr = cleanStr.replace(arabicDigits, (m) => arabicMap['٠١٢٣٤٥٦٧٨٩'.indexOf(m)] || m);

  // 3. If it's already in ISO style starting with Year, it's safe to parse directly
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(cleanStr)) {
    const d = new Date(cleanStr);
    if (!isNaN(d.getTime())) return d;
    // Try with T instead of space
    const dWithT = new Date(cleanStr.replace(' ', 'T'));
    if (!isNaN(dWithT.getTime())) return dWithT;
  }

  // 4. Try parsing custom slashes / dashes format where Year is at the end (e.g. "D/M/YYYY" or "DD/MM/YYYY")
  const parts = cleanStr.match(/(\d+)/g);
  if (parts && parts.length >= 3) {
    const p1 = parseInt(parts[0], 10);
    const p2 = parseInt(parts[1], 10);
    const p3 = parseInt(parts[2], 10);
    const hour = parts[3] ? parseInt(parts[3], 10) : 0;
    const minute = parts[4] ? parseInt(parts[4], 10) : 0;
    const second = parts[5] ? parseInt(parts[5], 10) : 0;

    // Handle AM/PM for 12-hour format
    let isPM = /م|PM/i.test(cleanStr);
    let isAM = /ص|AM/i.test(cleanStr);
    let adjustedHour = hour;
    if (isPM && adjustedHour < 12) {
      adjustedHour += 12;
    } else if (isAM && adjustedHour === 12) {
      adjustedHour = 0;
    }

    // If third segment is 4 digits (e.g. 10/6/2026 -> June 10)
    if (p3 >= 1000) {
      // In Arabic and European default toLocaleString, dates are Day/Month/Year.
      // Day = p1, Month = p2, Year = p3.
      const testDate = new Date(p3, p2 - 1, p1, adjustedHour, minute, second);
      if (!isNaN(testDate.getTime())) return testDate;
    } else if (p1 >= 1000) {
      // Year/Month/Day
      const testDate = new Date(p1, p2 - 1, p3, adjustedHour, minute, second);
      if (!isNaN(testDate.getTime())) return testDate;
    }
  }

  // 5. Fallback as a last resort
  const fallback = new Date(cleanStr);
  if (!isNaN(fallback.getTime())) return fallback;
  
  const fallbackT = new Date(cleanStr.replace(' ', 'T'));
  if (!isNaN(fallbackT.getTime())) return fallbackT;

  return null;
};

export const getProvinceOnly = (province: string): string => {
  if (!province) return '';
  const govMap = [
    { key: 'القاهرة', display: 'القاهرة' },
    { key: 'cairo', display: 'القاهرة' },
    { key: 'الجيزة', display: 'الجيزة' },
    { key: 'giza', display: 'الجيزة' },
    { key: 'الإسكندرية', display: 'الإسكندرية' },
    { key: 'الاسكندرية', display: 'الإسكندرية' },
    { key: 'alexandria', display: 'الإسكندرية' },
    { key: 'alex', display: 'الإسكندرية' },
    { key: 'القليوبية', display: 'القليوبية' },
    { key: 'qalyubia', display: 'القليوبية' },
    { key: 'المنوفية', display: 'المنوفية' },
    { key: 'menofia', display: 'المنوفية' },
    { key: 'monufia', display: 'المنوفية' },
    { key: 'الشرقية', display: 'الشرقية' },
    { key: 'sharqia', display: 'الشرقية' },
    { key: 'الدقهلية', display: 'الدقهلية' },
    { key: 'dakahlia', display: 'الدقهلية' },
    { key: 'الغربية', display: 'الغربية' },
    { key: 'gharbia', display: 'الغربية' },
    { key: 'البحيرة', display: 'البحيرة' },
    { key: 'beheira', display: 'البحيرة' },
    { key: 'دمياط', display: 'دمياط' },
    { key: 'damietta', display: 'دمياط' },
    { key: 'بورسعيد', display: 'بورسعيد' },
    { key: 'port said', display: 'بورسعيد' },
    { key: 'الإسماعيلية', display: 'الإسماعيلية' },
    { key: 'الاسماعيلية', display: 'الإسماعيلية' },
    { key: 'ismailia', display: 'الإسماعيلية' },
    { key: 'السويس', display: 'السويس' },
    { key: 'suez', display: 'السويس' },
    { key: 'كفر الشيخ', display: 'كفر الشيخ' },
    { key: 'kafr', display: 'كفر الشيخ' },
    { key: 'الفيوم', display: 'الفيوم' },
    { key: 'fayoum', display: 'الفيوم' },
    { key: 'بني سويف', display: 'بني سويف' },
    { key: 'بنى سويف', display: 'بني سويف' },
    { key: 'beni suef', display: 'بني سويف' },
    { key: 'المنيا', display: 'المنيا' },
    { key: 'minya', display: 'المنيا' },
    { key: 'أسيوط', display: 'أسيوط' },
    { key: 'اسيوط', display: 'أسيوط' },
    { key: 'asyut', display: 'أسيوط' },
    { key: 'سوهاج', display: 'سوهاج' },
    { key: 'sohag', display: 'سوهاج' },
    { key: 'قنا', display: 'قنا' },
    { key: 'qena', display: 'قنا' },
    { key: 'الأقصر', display: 'الأقصر' },
    { key: 'الاقصر', display: 'الأقصر' },
    { key: 'luxor', display: 'الأقصر' },
    { key: 'أسوان', display: 'أسوان' },
    { key: 'اسوان', display: 'أسوان' },
    { key: 'aswan', display: 'أسوان' },
    { key: 'البحر الأحمر', display: 'البحر الأحمر' },
    { key: 'البحر الاحمر', display: 'البحر الأحمر' },
    { key: 'red sea', display: 'البحر الأحمر' },
    { key: 'الوادي الجديد', display: 'الوادي الجديد' },
    { key: 'الوادى الجديد', display: 'الوادي الجديد' },
    { key: 'new valley', display: 'الوادي الجديد' },
    { key: 'مطروح', display: 'مطروح' },
    { key: 'matrouh', display: 'مطروح' },
    { key: 'شمال سيناء', display: 'شمال سيناء' },
    { key: 'north sinai', display: 'شمال سيناء' },
    { key: 'جنوب سيناء', display: 'جنوب سيناء' },
    { key: 'south sinai', display: 'جنوب سيناء' }
  ];

  const trimmed = province.trim();
  const lower = trimmed.toLowerCase();
  
  for (const gov of govMap) {
    if (lower.includes(gov.key)) {
      return gov.display;
    }
  }

  const parts = trimmed.split(/[\s,،-]+/);
  if (parts.length > 0 && parts[0].length >= 3) {
    return parts[0];
  }
  
  return trimmed;
};

const CustomersView = React.memo(function CustomersView({ language, orders, marketingWebhookUrl, dataSource = 'local' }: CustomersViewProps) {
  const isRTL = language === 'ar';
  
  // Custom Filter States
  const [search, setSearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [minSpent, setMinSpent] = useState<number>(0);
  const [maxSpent, setMaxSpent] = useState<number | ''>('');
  const [minOrders, setMinOrders] = useState<number>(0);
  const [maxOrders, setMaxOrders] = useState<number | ''>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [activeAudience, setActiveAudience] = useState<string>('all'); // Prefetched Marketing Filters
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [marketingTagFilter, setMarketingTagFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<string>('spent_desc');
  const [selectedProduct, setSelectedProduct] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [datePreset, setDatePreset] = useState<string>('all');

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Reset page to 1 when filters are changed
  useEffect(() => {
    setCurrentPage(1);
  }, [
    search, selectedProvince, minSpent, maxSpent, minOrders, maxOrders, 
    statusFilter, activeAudience, selectedSource, marketingTagFilter, 
    sortOption, selectedProduct, datePreset, startDate, endDate
  ]);

  // Print PDF Preview Modal layout
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isPrintOrdersReportOpen, setIsPrintOrdersReportOpen] = useState(false);

  // Multi-select for sending dynamic SMS / WhatsApp campaign
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [campaignMessage, setCampaignMessage] = useState('');

  // Customer Profile History details modal
  const [selectedCustomerProfile, setSelectedCustomerProfile] = useState<any | null>(null);
  const [isCustomerProfileModalOpen, setIsCustomerProfileModalOpen] = useState(false);
  const [customerOrderSearch, setCustomerOrderSearch] = useState('');

  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [campaignMethod, setCampaignMethod] = useState<'POST' | 'GET'>('GET');
  const [useTestWebhook, setUseTestWebhook] = useState(false);
  const [isSendingCampaign, setIsSendingCampaign] = useState(false);
  const [campaignSuccess, setCampaignSuccess] = useState(false);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  // States for targeting third-party customer spreadsheets (Excel/CSV) outside of database
  const [isExternalCampaignMode, setIsExternalCampaignMode] = useState(false);
  const [externalCustomers, setExternalCustomers] = useState<{ name: string; phone: string }[]>([]);
  const [externalFileName, setExternalFileName] = useState('');
  const [manualRawText, setManualRawText] = useState('');
  const [manualInputActive, setManualInputActive] = useState(false);
  const [csvParseError, setCsvParseError] = useState<string | null>(null);

  // Webhook Tester Module State
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<{
    success: boolean;
    status: number;
    message: string;
  } | null>(null);

  // --- POTENTIAL CUSTOMERS (LEADS) SYSTEM ---
  const [segmentMode, setSegmentMode] = useState<'purchased' | 'conversational'>('purchased');
  
  // Custom Filter & Selections for Leads
  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('all');
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>('all');
  const [leadOrderFilter, setLeadOrderFilter] = useState<string>('all');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  
  // Lead Form & Modals States
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any | null>(null);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadSource, setLeadSource] = useState<'WhatsApp' | 'Messenger' | 'Instagram' | 'TikTok' | 'Other'>('WhatsApp');
  const [leadNotes, setLeadNotes] = useState('');
  const [leadStatus, setLeadStatus] = useState<'contacted' | 'interested' | 'not_interested' | 'followed_up'>('contacted');
  const [leadInterestedProduct, setLeadInterestedProduct] = useState('');

  // Default initial leads list
  const DEFAULT_POTENTIAL_CUSTOMERS = useMemo(() => [
    {
      id: 'lead-1',
      name: 'منى أحمد',
      phone: '+201023456789',
      sourceChannel: 'WhatsApp' as const,
      notes: 'تسأل عن سعر القلم الذكي وتكلفة الشحن للإسكندرية، أخبرتها بخصم 10% قيد الانتظار',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'interested' as const,
      interestedProduct: 'قلم ذكي للشاشات بلوتوث'
    },
    {
      id: 'lead-2',
      name: 'أحمد محمود العشري',
      phone: '+201198765432',
      sourceChannel: 'Messenger' as const,
      notes: 'يريد شراء حقيبة السفر المقاومة للماء عند نزول مرتبه في نهاية الشهر (25 يونيو)',
      createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'followed_up' as const,
      interestedProduct: 'حقيبة سفر مقاومة للماء'
    },
    {
      id: 'lead-3',
      name: 'سارة خالد المنصوري',
      phone: '+201276543210',
      sourceChannel: 'Instagram' as const,
      notes: 'استفسرت عن مدى الرؤية الليلية لكاميرا المراقبة، مترددة بسبب السعر وبحاجة لمتابعة بخصم إضافي',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'contacted' as const,
      interestedProduct: 'كاميرا مراقبة ذكية لاسلكية'
    },
    {
      id: 'lead-4',
      name: 'يوسف سليم الجيار',
      phone: '+201551234567',
      sourceChannel: 'TikTok' as const,
      notes: 'علق على فيديو ماكينة قهوة إسبريسو ويريد تفاصيل الشراء، تم إرسال رسالة ترحيبية ولم يرد بعد',
      createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'not_interested' as const,
      interestedProduct: 'ماكينة قهوة إسبريسو محمولة'
    }
  ], []);

  // Potential Customers List state
  const [potentialCustomers, setPotentialCustomers] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('localPotentialCustomers');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed loading local potential/conversational customers:", e);
    }
    return DEFAULT_POTENTIAL_CUSTOMERS;
  });

  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [copiedLeadsSql, setCopiedLeadsSql] = useState(false);

  const mapLeadRow = (row: any) => ({
    id: row.id ? String(row.id) : `lead-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: row.name || 'عميل محتمل',
    phone: row.phone || 'غير متوفر',
    sourceChannel: (row.source_channel || row.sourceChannel || 'Other') as 'WhatsApp' | 'Messenger' | 'Instagram' | 'TikTok' | 'Other',
    notes: row.notes || '',
    createdAt: row.created_at || row.createdAt || new Date().toISOString().split('T')[0],
    status: (row.status || 'contacted') as 'contacted' | 'interested' | 'not_interested' | 'followed_up',
    interestedProduct: row.interested_product || row.interestedProduct || ''
  });

  const mapLeadToDb = (lead: any) => ({
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    source_channel: lead.sourceChannel,
    notes: lead.notes,
    created_at: lead.createdAt || new Date().toISOString().split('T')[0],
    status: lead.status,
    interested_product: lead.interestedProduct
  });

  const fetchLeadsFromSupabase = async () => {
    setIsLoadingLeads(true);
    setLeadsError(null);
    try {
      const { data, error } = await database
        .from('potential_customers')
        .select('*')
        .order('id', { ascending: false });

      if (error) {
        if (error.code === 'PGRST116' || error.message?.includes('not found') || error.message?.includes('does not exist')) {
          setLeadsError('table_not_found');
        } else {
          setLeadsError(error.message);
        }
      } else if (data) {
        if (data.length === 0) {
          // Auto-seed Supabase database table with default conversational leads
          const seeded = DEFAULT_POTENTIAL_CUSTOMERS.map(lead => ({
            name: lead.name,
            phone: lead.phone,
            source_channel: lead.sourceChannel,
            notes: lead.notes,
            created_at: lead.createdAt || new Date().toISOString().split('T')[0],
            status: lead.status,
            interested_product: lead.interestedProduct
          }));
          const { error: insertError } = await database
            .from('potential_customers')
            .insert(seeded);
          
          if (!insertError) {
            const { data: refetchedData } = await database
              .from('potential_customers')
              .select('*')
              .order('id', { ascending: false });
            if (refetchedData) {
              setPotentialCustomers(refetchedData.map(mapLeadRow));
              return;
            }
          }
        }
        setPotentialCustomers(data.map(mapLeadRow));
      }
    } catch (err: any) {
      console.error('Error fetching leads:', err);
      setLeadsError(err.message || 'Error occurred');
    } finally {
      setIsLoadingLeads(false);
    }
  };

  useEffect(() => {
    if (dataSource === 'supabase') {
      fetchLeadsFromSupabase();
    } else {
      // Load local fallback
      setLeadsError(null);
      try {
        const saved = localStorage.getItem('localPotentialCustomers');
        if (saved) {
          setPotentialCustomers(JSON.parse(saved));
        } else {
          setPotentialCustomers(DEFAULT_POTENTIAL_CUSTOMERS);
        }
      } catch (e) {
        console.error("Failed loading local potential/conversational customers:", e);
      }
    }
  }, [dataSource]);

  // Backup persist local potential customers when not using Supabase
  useEffect(() => {
    if (dataSource !== 'supabase') {
      localStorage.setItem('localPotentialCustomers', JSON.stringify(potentialCustomers));
    }
  }, [potentialCustomers, dataSource]);

  // Copy SQL script for creating potential_customers table helper
  const handleCopyLeadsSql = () => {
    const sql = `-- ملاحظة: لتغيير نوع حقل المعرّف (ID) ليصبح تلقائياً، يجب حذف الجدول القديم أولاً إن وجد:
DROP TABLE IF EXISTS potential_customers CASCADE;

-- 1. إنشاء جدول العملاء المحتملين (Leads Table) مع توليد الرقم التلقائي (ID) لسلسلة سوبا بيس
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
ALTER TABLE potential_customers DISABLE ROW LEVEL SECURITY;

-- 3. إضافة البث المباشر (تلقائي بالتطبيق) لتزامن فوري متقاطع
-- ALTER publication supabase_realtime ADD TABLE potential_customers;`;
    navigator.clipboard.writeText(sql);
    setCopiedLeadsSql(true);
    setTimeout(() => setCopiedLeadsSql(false), 2000);
  };

  // Lead CRUD handlers
  const handleOpenLeadForm = (lead?: any) => {
    if (lead) {
      setEditingLead(lead);
      setLeadName(lead.name || '');
      setLeadPhone(lead.phone || '');
      setLeadSource(lead.sourceChannel || 'WhatsApp');
      setLeadNotes(lead.notes || '');
      setLeadStatus(lead.status || 'contacted');
      setLeadInterestedProduct(lead.interestedProduct || '');
    } else {
      setEditingLead(null);
      setLeadName('');
      setLeadPhone('');
      setLeadSource('WhatsApp');
      setLeadNotes('');
      setLeadStatus('contacted');
      setLeadInterestedProduct('');
    }
    setIsLeadModalOpen(true);
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName?.trim() || !leadPhone?.trim()) {
      alert(isRTL ? "يرجى كتابة الاسم ورقم الهاتف !" : "Please enter both name and phone!");
      return;
    }

    const leadData = {
      id: editingLead ? editingLead.id : `lead-${Date.now()}`,
      name: leadName.trim(),
      phone: leadPhone.trim(),
      sourceChannel: leadSource,
      notes: leadNotes.trim(),
      createdAt: editingLead ? editingLead.createdAt : new Date().toISOString().split('T')[0],
      status: leadStatus,
      interestedProduct: leadInterestedProduct.trim() || undefined,
    };

    if (dataSource === 'supabase') {
      try {
        if (editingLead) {
          // Update existing row
          const dbRow = {
            name: leadName.trim(),
            phone: leadPhone.trim(),
            source_channel: leadSource,
            notes: leadNotes.trim(),
            created_at: editingLead.createdAt || new Date().toISOString().split('T')[0],
            status: leadStatus,
            interested_product: leadInterestedProduct.trim() || null
          };

          const targetId = isNaN(Number(editingLead.id)) ? editingLead.id : Number(editingLead.id);
          const { error } = await database
            .from('potential_customers')
            .update(dbRow)
            .eq('id', targetId);

          if (error) {
            alert((isRTL ? "حدث خطأ أثناء التحديث في قاعدة البيانات: " : "Error updating Supabase DB: ") + error.message);
            return;
          }
        } else {
          // Insert a new row (Do NOT send 'id' field to let BIGSERIAL sequence work)
          const dbRow = {
            name: leadName.trim(),
            phone: leadPhone.trim(),
            source_channel: leadSource,
            notes: leadNotes.trim(),
            status: leadStatus,
            interested_product: leadInterestedProduct.trim() || null
          };

          const { error } = await database
            .from('potential_customers')
            .insert([dbRow]);

          if (error) {
            alert((isRTL ? "حدث خطأ أثناء إدراج العميل بقاعدة البيانات: " : "Error inserting to Supabase DB: ") + error.message);
            return;
          }
        }

        await fetchLeadsFromSupabase();
      } catch (err: any) {
        console.error("Error saving lead:", err);
        alert(err.message || "Database connection error");
        return;
      }
    } else {
      if (editingLead) {
        setPotentialCustomers(prev =>
          prev.map(item => (item.id === editingLead.id ? leadData : item))
        );
      } else {
        setPotentialCustomers(prev => [leadData, ...prev]);
      }
    }
    setIsLeadModalOpen(false);
  };

  const handleDeleteLead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (window.confirm(isRTL ? "هل أنت متأكد من حذف هذا العميل المتفاعل؟" : "Are you sure you want to delete this lead?")) {
      if (dataSource === 'supabase') {
        try {
          const targetId = isNaN(Number(id)) ? id : Number(id);
          const { error } = await database
            .from('potential_customers')
            .delete()
            .eq('id', targetId);

          if (error) {
            alert((isRTL ? "عذراً تعذر الحذف من سوبا بيس: " : "Failed to delete from Supabase: ") + error.message);
            return;
          }
          await fetchLeadsFromSupabase();
        } catch (err: any) {
          console.error("Error deleting lead:", err);
          alert(err.message || "Database error");
          return;
        }
      } else {
        setPotentialCustomers(prev => prev.filter(item => item.id !== id));
      }
      setSelectedLeadIds(prev => prev.filter(leadId => leadId !== id));
    }
  };

  // Conversational Leads statistics calculator
  const leadStats = useMemo(() => {
    const totalLeads = potentialCustomers.length;
    if (totalLeads === 0) return { interestedCount: 0, hoverRate: 0, topChannel: '-' };
    const interestedCount = potentialCustomers.filter(c => c.status === 'interested' || c.status === 'followed_up').length;
    const hoverRate = Math.round((interestedCount / totalLeads) * 100);
    
    // Find top channel
    const channelCounts: Record<string, number> = {};
    potentialCustomers.forEach(c => {
      channelCounts[c.sourceChannel] = (channelCounts[c.sourceChannel] || 0) + 1;
    });
    let topChannel = '-';
    let maxCount = 0;
    Object.entries(channelCounts).forEach(([channel, count]) => {
      if (count > maxCount) {
        maxCount = count;
        topChannel = channel;
      }
    });

    // Handle names translation
    const channelNamesAr: Record<string, string> = {
      WhatsApp: 'واتساب WhatsApp',
      Messenger: 'فيسبوك Messenger',
      Instagram: 'إنستجرام Instagram',
      TikTok: 'تيك توك TikTok',
      Other: 'أخرى Other'
    };
    const translatedChannel = isRTL ? (channelNamesAr[topChannel] || topChannel) : topChannel;

    return { interestedCount, hoverRate, topChannel: translatedChannel };
  }, [potentialCustomers, isRTL]);

  // Lead target segment filters compiler
  const filteredLeads = useMemo(() => {
    let result = potentialCustomers;

    if (search) {
      const q = normalizeArabic(search);
      result = result.filter(lead => 
        normalizeArabic(lead.name || '').includes(q) || 
        normalizeArabic(lead.phone || '').includes(q) || 
        normalizeArabic(lead.notes || '').includes(q) ||
        normalizeArabic(lead.interestedProduct || '').includes(q)
      );
    }

    if (leadSourceFilter !== 'all') {
      result = result.filter(lead => lead.sourceChannel === leadSourceFilter);
    }

    if (leadStatusFilter !== 'all') {
      result = result.filter(lead => lead.status === leadStatusFilter);
    }

    if (leadOrderFilter !== 'all') {
      const cleanPhone = (p: string) => {
        if (!p) return '';
        let digits = p.replace(/\D/g, '');
        if (digits.startsWith('20') && digits.length > 10) {
          digits = digits.slice(2);
        }
        if (digits.startsWith('0')) {
          digits = digits.slice(1);
        }
        return digits;
      };

      const cleanOrderedPhones = new Set(
        orders.map(order => cleanPhone(order.phone)).filter(Boolean)
      );

      if (leadOrderFilter === 'no_orders') {
        result = result.filter(lead => {
          const cleaned = cleanPhone(lead.phone);
          return !cleanOrderedPhones.has(cleaned);
        });
      } else if (leadOrderFilter === 'has_orders') {
        result = result.filter(lead => {
          const cleaned = cleanPhone(lead.phone);
          return cleanOrderedPhones.has(cleaned);
        });
      }
    }

    return result;
  }, [potentialCustomers, search, leadSourceFilter, leadStatusFilter, leadOrderFilter, orders]);

  // Dynamic derivation of Customer Profiles from the entire orders history received as props
  const customerProfiles = useMemo(() => {
    const profilesMap: Record<string, any> = {};

    orders.forEach(order => {
      // Clean phone or name defensively to prevent clustering different customers under generic placeholder names or "غير متوفر"
      const trimmedPhone = order.phone ? order.phone.trim() : '';
      const isPlaceholderPhone = !trimmedPhone || 
                                 trimmedPhone.length < 7 ||
                                 /^[^\d\+\u0660-\u0669]+$/.test(trimmedPhone) || // doesn't contain any English or Arabic digits
                                 trimmedPhone === 'غير متوفر' || 
                                 trimmedPhone === 'غير مسجل' || 
                                 trimmedPhone === '-' ||
                                 trimmedPhone === '.' ||
                                 trimmedPhone === '0' ||
                                 trimmedPhone.toLowerCase() === 'n/a' ||
                                 trimmedPhone.toLowerCase() === 'unknown' ||
                                 trimmedPhone.toLowerCase() === 'null' ||
                                 trimmedPhone.includes('لا يوجد') ||
                                 trimmedPhone.includes('بدون');
      
      const trimmedName = order.customerName ? order.customerName.trim() : '';
      const isPlaceholderName = !trimmedName ||
                                trimmedName.length < 2 ||
                                trimmedName === 'عميل السحابة' ||
                                trimmedName === 'Active Client' ||
                                trimmedName === 'عميل نشط' ||
                                trimmedName === 'غير متوفر' ||
                                trimmedName === 'غير مسجل' ||
                                trimmedName === 'لا يوجد' ||
                                trimmedName === 'بدون اسم' ||
                                trimmedName === '-' ||
                                trimmedName === '.' ||
                                trimmedName.toLowerCase() === 'all' ||
                                trimmedName.toLowerCase() === 'unknown' ||
                                trimmedName.toLowerCase() === 'null' ||
                                trimmedName === 'عميل' ||
                                trimmedName === 'عميل جديد' ||
                                trimmedName === 'زائر' ||
                                trimmedName === 'مجهول';

      // Group primarily by BOTH name and phone if both are valid, or by phone if phone is valid, or name, to avoid merging separate clients
      let key = '';
      if (!isPlaceholderName && !isPlaceholderPhone) {
        key = `cust-${trimmedName.toLowerCase()}-${trimmedPhone}`;
      } else if (!isPlaceholderName) {
        key = `name-${trimmedName.toLowerCase()}`;
      } else if (!isPlaceholderPhone) {
        key = `phone-${trimmedPhone}`;
      } else {
        key = `order-${order.id}`;
      }
      
      if (!profilesMap[key]) {
        profilesMap[key] = {
          id: key,
          name: order.customerName,
          phone: order.phone,
          province: getProvinceOnly(order.province),
          totalOrders: 0,
          totalSpent: 0,
          favoriteProduct: order.product,
          lastOrderDate: order.date,
          lastOrderRawDate: order.rawDate || order.date,
          statusHistory: [],
          ordersList: []
        };
      }

      const profile = profilesMap[key];
      profile.totalOrders += 1;
      
      // Update phone if the existing phone is empty/placeholder or if order has a better phone
      if (order.phone && !isPlaceholderPhone) {
        profile.phone = order.phone;
      }
      
      // Update last order date if this order is newer
      const orderDateObj = parseSafeDate(order.rawDate || order.date);
      const lastOrderDateObj = parseSafeDate(profile.lastOrderRawDate || profile.lastOrderDate);
      if (orderDateObj && (!lastOrderDateObj || orderDateObj > lastOrderDateObj)) {
        profile.lastOrderDate = order.date;
        profile.lastOrderRawDate = order.rawDate || order.date;
        profile.province = getProvinceOnly(order.province); // update to latest known province
        if (order.phone && !isPlaceholderPhone) {
          profile.phone = order.phone;
        }
      }

      // Sum spent for successful packages (all non-cancelled) using overall total_price (fallback to price)
      if (order.status !== 'cancelled') {
        profile.totalSpent += (order.total_price !== undefined && order.total_price !== null ? order.total_price : order.price);
      }

      profile.statusHistory.push(order.status);
      profile.ordersList.push(order);
    });

    // Compute favorite product and tags
    return Object.values(profilesMap).map(profile => {
      // Find mode of products
      const productCounts: Record<string, number> = {};
      profile.ordersList.forEach((o: any) => {
        productCounts[o.product] = (productCounts[o.product] || 0) + 1;
      });
      
      let favProduct = profile.favoriteProduct;
      let maxCount = 0;
      Object.entries(productCounts).forEach(([prod, count]) => {
        if (count > maxCount) {
          maxCount = count;
          favProduct = prod;
        }
      });

      // Determine Marketing Tag
      let marketingTag: CustomerProfile['marketingTag'] = 'Regular';
      const hasCancelled = profile.statusHistory.includes('cancelled');
      const hasDelivered = profile.statusHistory.includes('delivered');
      
      if (profile.totalSpent > 2500 || profile.totalOrders >= 3) {
        marketingTag = 'VIP';
      } else if (hasCancelled && !hasDelivered && profile.totalOrders <= 2) {
        marketingTag = 'Winback';
      } else if (profile.totalOrders === 1 && profile.statusHistory.includes('new')) {
        marketingTag = 'New';
      } else if (profile.totalOrders === 1 && hasCancelled) {
        marketingTag = 'Idle';
      }

      // Deterministic acquisition source
      const sourcesList = ['WhatsApp', 'Facebook Ads', 'Snapchat Ads', 'TikTok Shop', 'Organic Google'];
      let val = 0;
      const cleanKey = profile.id;
      for (let c = 0; c < cleanKey.length; c++) {
        val += cleanKey.charCodeAt(c);
      }
      const customerSource = sourcesList[val % sourcesList.length];

      return {
        ...profile,
        favoriteProduct: favProduct,
        marketingTag,
        customerSource
      } as CustomerProfile;
    });
  }, [orders]);

  // List of all unique provinces/governorates for filtering (always derived from all orders to prevent select shrinkage)
  const uniqueProvinces = useMemo(() => {
    const provinces = new Set<string>();
    orders.forEach(o => {
      if (o.province) {
        const cleaned = getProvinceOnly(o.province);
        if (cleaned) provinces.add(cleaned);
      }
    });
    return Array.from(provinces);
  }, [orders]);

  // List of all unique favorite products for filtering (always derived from all orders to prevent select shrinkage)
  const uniqueProducts = useMemo(() => {
    const products = new Set<string>();
    orders.forEach(o => {
      if (o.product) products.add(o.product.trim());
    });
    return Array.from(products);
  }, [orders]);

  // Calculate extreme bounds for dynamic filter indicators
  const maxCustomerSpending = useMemo(() => {
    if (customerProfiles.length === 0) return 1000;
    return Math.max(...customerProfiles.map(c => c.totalSpent));
  }, [customerProfiles]);

  // Helper to normalize Arabic strings for robust search matches
  const normalizeArabic = (text: string): string => {
    if (!text) return '';
    return text
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىي]/g, 'ي')
      .replace(/[\u064B-\u0652]/g, ''); // Tashkeel (diacritics)
  };

  // Apply filters and sorting to compile matched leads
  const filteredCustomers = useMemo(() => {
    const normalizedQuery = normalizeArabic(search);

    const filtered = customerProfiles.filter(customer => {
      // Search matching details (Robust Arabic + English normalized search)
      if (normalizedQuery) {
        const nameNorm = normalizeArabic(customer.name || '');
        const phoneNorm = normalizeArabic(customer.phone || '');
        const productNorm = normalizeArabic(customer.favoriteProduct || '');
        const provinceNorm = normalizeArabic(customer.province || '');
        const idNorm = normalizeArabic(customer.id || '');
        
        const match = 
          nameNorm.includes(normalizedQuery) ||
          phoneNorm.includes(normalizedQuery) ||
          productNorm.includes(normalizedQuery) ||
          provinceNorm.includes(normalizedQuery) ||
          idNorm.includes(normalizedQuery);
          
        if (!match) return false;
      }

      // Province match
      if (selectedProvince !== 'all' && String(customer.province || '').trim().toLowerCase() !== selectedProvince.trim().toLowerCase()) {
        return false;
      }

      // Status match
      if (statusFilter !== 'all') {
        let hasMatchingStatus = false;
        if (statusFilter === 'pending') {
          hasMatchingStatus = customer.statusHistory.some((s: string) => s === 'new' || s === 'confirmed' || s === 'shipped');
        } else {
          hasMatchingStatus = customer.statusHistory.some((s: string) => String(s).toLowerCase() === statusFilter.toLowerCase());
        }
        if (!hasMatchingStatus) return false;
      }

      // Product match
      if (selectedProduct !== 'all') {
        const hasProduct = customer.ordersList.some((o: any) => String(o.product || '').trim().toLowerCase() === selectedProduct.trim().toLowerCase());
        if (!hasProduct) return false;
      }

      // Traffic source match
      if (selectedSource !== 'all' && String(customer.customerSource || '').trim().toLowerCase() !== selectedSource.trim().toLowerCase()) {
        return false;
      }

      // Highly precise date filters matching CloudDatabaseView
      if (datePreset !== 'all' || startDate || endDate) {
        const hasOrderInDateRange = customer.ordersList.some((order: any) => {
          const orderDate = new Date(order.rawDate || order.date);
          if (isNaN(orderDate.getTime())) return false;

          const orderTime = orderDate.getTime();
          const now = new Date();
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
          const startOf7DaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

          if (datePreset === 'today') {
            if (orderTime < startOfToday) return false;
          } else if (datePreset === 'yesterday') {
            if (orderTime < startOfYesterday || orderTime >= startOfToday) return false;
          } else if (datePreset === 'week') {
            if (orderTime < startOf7DaysAgo) return false;
          } else if (datePreset === 'month') {
            if (orderTime < startOfMonth) return false;
          } else if (datePreset === 'custom') {
            if (startDate) {
              const startLimit = new Date(startDate);
              startLimit.setHours(0, 0, 0, 0);
              if (orderTime < startLimit.getTime()) return false;
            }
            if (endDate) {
              const endLimit = new Date(endDate);
              endLimit.setHours(23, 59, 59, 999);
              if (orderTime > endLimit.getTime()) return false;
            }
          }
          return true;
        });

        if (!hasOrderInDateRange) return false;
      }

      // Min spending match
      if (customer.totalSpent < minSpent) return false;

      // Max spending match
      if (maxSpent !== '' && customer.totalSpent > Number(maxSpent)) return false;

      // Min Orders match
      if (customer.totalOrders < minOrders) return false;

      // Max Orders match
      if (maxOrders !== '' && customer.totalOrders > Number(maxOrders)) return false;

      // Manual Category Tag filter
      if (marketingTagFilter !== 'all' && String(customer.marketingTag || '').trim().toLowerCase() !== marketingTagFilter.trim().toLowerCase()) return false;

      // Marketing Audiences presets (tabs)
      let matchesAudience = true;
      if (activeAudience === 'vip') {
        matchesAudience = String(customer.marketingTag || '').toLowerCase() === 'vip';
      } else if (activeAudience === 'winback') {
        matchesAudience = String(customer.marketingTag || '').toLowerCase() === 'winback' || (customer.statusHistory || []).includes('cancelled' as OrderStatus);
      } else if (activeAudience === 'new_leads') {
        matchesAudience = String(customer.marketingTag || '').toLowerCase() === 'new' || customer.totalOrders === 1;
      } else if (activeAudience === 'loyal') {
        matchesAudience = customer.totalOrders >= 2 && customer.totalSpent > 1200;
      }
      if (!matchesAudience) return false;

      return true;
    });

    // Sort results based on sortOption
    return [...filtered].sort((a, b) => {
      if (sortOption === 'spent_desc') {
        return b.totalSpent - a.totalSpent;
      }
      if (sortOption === 'spent_asc') {
        return a.totalSpent - b.totalSpent;
      }
      if (sortOption === 'orders_desc') {
        return b.totalOrders - a.totalOrders;
      }
      if (sortOption === 'orders_asc') {
        return a.totalOrders - b.totalOrders;
      }
      if (sortOption === 'name_asc') {
        return a.name.localeCompare(b.name, isRTL ? 'ar' : 'en');
      }
      if (sortOption === 'date_desc') {
        const dateB = parseSafeDate(b.lastOrderRawDate || b.lastOrderDate)?.getTime() || 0;
        const dateA = parseSafeDate(a.lastOrderRawDate || a.lastOrderDate)?.getTime() || 0;
        return dateB - dateA;
      }
      return 0;
    });
  }, [customerProfiles, search, minSpent, maxSpent, minOrders, maxOrders, marketingTagFilter, activeAudience, sortOption, isRTL, selectedProvince, statusFilter, selectedProduct, selectedSource, datePreset, startDate, endDate]);

  // Dynamically compute the corresponding orders list of all filtered customers for the PDF report export
  const filteredCustomerOrders = useMemo(() => {
    const ordersMapByOrderId = new Map<string, Order>();
    filteredCustomers.forEach(customer => {
      if (Array.isArray(customer.ordersList)) {
        customer.ordersList.forEach((order: Order) => {
          ordersMapByOrderId.set(order.id, order);
        });
      }
    });
    return Array.from(ordersMapByOrderId.values());
  }, [filteredCustomers]);

  // Paginated calculations
  const effectiveItemsPerPage = itemsPerPage === 999999 ? Math.max(1, filteredCustomers.length) : itemsPerPage;
  const totalPages = Math.ceil(filteredCustomers.length / effectiveItemsPerPage);
  const safeCurrentPage = Math.max(1, Math.min(currentPage, totalPages || 1));
  const startIndex = (safeCurrentPage - 1) * effectiveItemsPerPage;
  const endIndex = Math.min(startIndex + effectiveItemsPerPage, filteredCustomers.length);

  const paginatedCustomers = useMemo(() => {
    return filteredCustomers.slice(startIndex, endIndex);
  }, [filteredCustomers, startIndex, endIndex]);

  // Handle single customer select toggle
  const toggleSelectCustomer = (id: string) => {
    setSelectedCustomerIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Select all filtered customers
  const toggleSelectAll = () => {
    if (selectedCustomerIds.length === filteredCustomers.length) {
      setSelectedCustomerIds([]);
    } else {
      setSelectedCustomerIds(filteredCustomers.map(c => c.id));
    }
  };

  // Reset all filters in one click
  const handleResetFilters = () => {
    setSearch('');
    setSelectedProvince('all');
    setMinSpent(0);
    setMaxSpent('');
    setMinOrders(0);
    setMaxOrders('');
    setStatusFilter('all');
    setActiveAudience('all');
    setSelectedSource('all');
    setMarketingTagFilter('all');
    setSelectedProduct('all');
    setStartDate('');
    setEndDate('');
    setDatePreset('all');
    setSelectedCustomerIds([]);
    setIsExternalCampaignMode(false);
    setCurrentPage(1);
  };

  // Reset filters automatically on mount (each time section is opened)
  useEffect(() => {
    handleResetFilters();
  }, []);

  // Export filtered list to standard CSV format
  const handleExportCSV = () => {
    if (filteredCustomers.length === 0) return;

    // Define CSV headers
    const headers = isRTL 
      ? ['اسم العميل', 'رقم الهاتف', 'المحافظة', 'إجمالي الطلبات', 'إجمالي المشتريات (ج.م)', 'المنتج المفضل', 'تاريخ آخر طلب', 'الفئة التسويقية']
      : ['Customer Name', 'Phone', 'Governorate', 'Total Orders', 'Total Spent (EGP)', 'Favorite Product', 'Last Order Date', 'Marketing Tag'];

    // Map customer rows
    const rows = filteredCustomers.map(c => [
      c.name,
      `'${c.phone}`, // Escape phone leading zero in spreadsheet software
      c.province,
      c.totalOrders,
      c.totalSpent,
      c.favoriteProduct,
      c.lastOrderDate,
      c.marketingTag
    ]);

    // Build standard CSV payload with BOM for Arabic characters representation
    const csvContent = "\uFEFF" + [
      headers.join(','),
      ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `marketing_customers_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Launch a realistic Print layout styled as a High-Density PDF document
  const handlePrintPDF = () => {
    window.print();
  };

  // Clean and parse CSV / pasted spreadsheet cell text dynamically
  const parseCSVText = (text: string) => {
    try {
      setCsvParseError(null);
      
      // Normalize Arabic and Persian numeral digits to standard 0-9 characters
      const normalizeArabicNumerals = (str: string): string => {
        const arabicReplacements = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
        const persianReplacements = [/۰/g, /۱/g, /۲/g, /۳/g, /۴/g, /۵/g, /۶/g, /۷/g, /۸/g, /۹/g];
        let res = str;
        for (let i = 0; i < 10; i++) {
          res = res.replace(arabicReplacements[i], String(i));
          res = res.replace(persianReplacements[i], String(i));
        }
        return res;
      };
      
      const normalizedText = normalizeArabicNumerals(text);
      const isLikelyPhoneValue = (val: string): boolean => {
        const clean = val.replace(/[^\d]/g, '');
        return clean.length >= 7 && clean.length <= 16;
      };

      // Split lines, filter empty rows
      const lines = normalizedText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length === 0) {
        throw new Error(isRTL ? "النص المدخل فارغ أو غير صالح" : "The entered text is empty or invalid");
      }

      // 1. Detect separator
      // We can count separator occurrences across the first few lines to find the best delimiter
      let separator = '';
      const delimiters = ['\t', ';', ',', '|'];
      const delimiterCounts = delimiters.map(d => {
        let count = 0;
        // Scan up to 5 lines
        const linesToScan = lines.slice(0, 5);
        linesToScan.forEach(line => {
          count += (line.split(d).length - 1);
        });
        return { d, count };
      });
      
      // Sort by frequency
      delimiterCounts.sort((a, b) => b.count - a.count);
      if (delimiterCounts[0].count > 0) {
        separator = delimiterCounts[0].d;
      }

      // Safe CSV/Delimited row split respecting quotes
      const splitLine = (line: string, sep: string) => {
        if (!sep) {
          // For space-separated or single values, split by multiple whitespaces
          return line.split(/\s+/).map(v => v.trim()).filter(Boolean);
        }
        
        const result: string[] = [];
        let curVal = '';
        let inQuotes = false;
        
         for (let i = 0; i < line.length; i++) {
           const char = line[i];
           if (char === '"') {
             inQuotes = !inQuotes;
           } else if (char === sep && !inQuotes) {
             result.push(curVal.trim());
             curVal = '';
           } else {
             curVal += char;
           }
         }
         result.push(curVal.trim());
         return result.map(v => v.replace(/^"|"$/g, '').trim());
      };

      const parsedRows = lines.map(line => splitLine(line, separator));
      if (parsedRows.length === 0) {
        throw new Error(isRTL ? "تنسيق البيانات غير صحيح" : "Malformed content");
      }

      // 2. Identify phone column and name column dynamically
      // We can scan parsedRows to find the best phone and name columns
      let maxCols = 0;
      parsedRows.forEach(row => {
        if (row.length > maxCols) maxCols = row.length;
      });

      const columnPhoneCounts = Array(maxCols).fill(0);
      parsedRows.forEach(row => {
        row.forEach((cell, idx) => {
          if (isLikelyPhoneValue(cell)) {
            columnPhoneCounts[idx]++;
          }
        });
      });

      // phoneIdx is the column with the most phone numbers
      let phoneIdx = -1;
      let maxPhoneCount = -1;
      columnPhoneCounts.forEach((count, idx) => {
        if (count > maxPhoneCount) {
          maxPhoneCount = count;
          phoneIdx = idx;
        }
      });

      // If we found a clear phone column, let's find the best name column
      let nameIdx = -1;
      if (phoneIdx !== -1 && maxPhoneCount > 0 && maxCols > 1) {
        // Look for name keyword in headers of other columns
        const nameKeywords = ['name', 'اسم', 'الاسم', 'عميل', 'زبون', 'client', 'customer', 'full name', 'كامل'];
        const headerRow = parsedRows[0];
        
        headerRow.forEach((cell, idx) => {
          if (idx !== phoneIdx && nameIdx === -1) {
            const clean = cell.toLowerCase();
            if (nameKeywords.some(kw => clean.includes(kw))) {
              nameIdx = idx;
            }
          }
        });

        // If still no name index, pick first non-phone column
        if (nameIdx === -1) {
          for (let idx = 0; idx < maxCols; idx++) {
            if (idx !== phoneIdx) {
              nameIdx = idx;
              break;
            }
          }
        }
      }

      // Let's check if the first row is actually a header row or has data.
      // If the first row's phoneIdx column is a valid phone number, then first row is data!
      let startRow = 0;
      if (phoneIdx !== -1 && maxPhoneCount > 0) {
        const firstRowValue = parsedRows[0][phoneIdx] || '';
        if (!isLikelyPhoneValue(firstRowValue)) {
          startRow = 1; // It's a header line, skip it
        }
      }

      const list: { name: string; phone: string }[] = [];
      const seenPhones = new Set<string>();

      // Process rows
      for (let i = startRow; i < parsedRows.length; i++) {
        const row = parsedRows[i];
        if (!row || row.length === 0) continue;

        let phone = '';
        let name = '';

        if (phoneIdx !== -1 && maxPhoneCount > 0) {
          // Standard structured columns
          phone = (row[phoneIdx] || '').trim();
          if (nameIdx !== -1) {
            name = (row[nameIdx] || '').trim();
          }
        } else {
          // Space-separated or unstructured copy-paste fallbacks:
          // Hunt down any phone-like token in the row
          const cleanTokens = row.map(v => v.trim()).filter(Boolean);
          const pIdx = cleanTokens.findIndex(tok => isLikelyPhoneValue(tok));
          if (pIdx !== -1) {
            phone = cleanTokens[pIdx];
            const nameTokens = cleanTokens.filter((_, idx) => idx !== pIdx);
            name = nameTokens.join(' ');
          }
        }

        // Clean phone format: strip non-digit and non-plus
        const cleanPhone = phone.replace(/[^\d+]/g, '');

        if (cleanPhone) {
          if (!name) {
            name = (isRTL ? "عميل خارجي" : "External Contact") + " " + (list.length + 1);
          }
          if (!seenPhones.has(cleanPhone)) {
            list.push({ name, phone: cleanPhone });
            seenPhones.add(cleanPhone);
          }
        }
      }

      if (list.length === 0) {
        throw new Error(isRTL 
          ? "لم يتم العثور على أرقام هواتف صالحة! تأكد من كتابة الأرقام بشكل صحيح." 
          : "No valid phone numbers parsed. Inspect your layout cells."
        );
      }

      setExternalCustomers(list);
      setCsvParseError(null);
    } catch (err: any) {
      console.error(err);
      setCsvParseError(err.message || String(err));
    }
  };

  // Import file triggered
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExternalFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        parseCSVText(text);
      }
    };
    reader.onerror = () => {
      setCsvParseError(isRTL ? "خلل أثناء قراءة الملف" : "Failed to read file.");
    };
    reader.readAsText(file);
  };

  // Manual copy-paste trigger
  const handleManualPasteParse = () => {
    if (!manualRawText.trim()) return;
    parseCSVText(manualRawText);
  };

  // Execute an instant bulk SMS/WhatsApp campaign by sending target customers to n8n webhook
  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Helper to format phone numbers for WhatsApp safely (+966 standard)
    const formatToWhatsAppPhone = (phoneNum: string): string => {
      let cleaned = (phoneNum || '').trim().replace(/[^\d+]/g, ''); // leave only digits and +
      if (cleaned.startsWith('00')) {
        cleaned = cleaned.substring(2);
      }
      if (cleaned.startsWith('+')) {
        cleaned = cleaned.substring(1);
      }
      // If starts with 05 and has 10 digits (Saudi local number)
      if (cleaned.startsWith('05') && cleaned.length === 10) {
        return '966' + cleaned.substring(1); // Convert 05xxxxx to 9665xxxxx
      }
      // If starts with 5 and has 9 digits
      if (cleaned.startsWith('5') && cleaned.length === 9) {
        return '966' + cleaned;
      }
      return cleaned;
    };

    const activeRecipients = isExternalCampaignMode
      ? []
      : (segmentMode === 'conversational'
          ? (selectedLeadIds.length > 0
              ? filteredLeads.filter(c => selectedLeadIds.includes(c.id))
              : filteredLeads)
          : (selectedCustomerIds.length > 0 
              ? filteredCustomers.filter(c => selectedCustomerIds.includes(c.id))
              : filteredCustomers)
        );

    const isTargetEmpty = isExternalCampaignMode 
      ? externalCustomers.length === 0 
      : activeRecipients.length === 0;

    if (isTargetEmpty || !campaignMessage.trim()) return;

    setIsSendingCampaign(true);
    setCampaignError(null);
    setCampaignSuccess(false);

    const payload = {
      message: campaignMessage,
      timestamp: new Date().toISOString(),
      recipientCount: isExternalCampaignMode ? externalCustomers.length : activeRecipients.length,
      isExternalCampaign: isExternalCampaignMode,
      // Global flags letting n8n know we explicitly want to bypass checks and force send to all
      bypass_whatsapp_check: true,
      skip_whatsapp_verification: true,
      force_send_all: true,
      whatsapp_only_validation: false,
      recipients: isExternalCampaignMode
        ? externalCustomers.map((c, idx) => {
            const clean = formatToWhatsAppPhone(c.phone);
            return {
              id: `ext-${idx}-${c.phone}`,
              name: c.name,
              phone: clean || c.phone, // Send formatted number to prevent API rejections
              raw_phone: c.phone,
              province: isRTL ? 'خارجي' : 'External',
              totalOrders: 0,
              totalSpent: 0,
              favoriteProduct: '',
              lastOrderDate: new Date().toISOString().slice(0, 10),
              marketingTag: 'External',
              // Set explicit pass-through keys so custom n8n filters don't drop these numbers
              has_whatsapp: true,
              whatsapp_active: true,
              whatsapp_valid: true,
              bypass_whatsapp: true
            };
          })
        : activeRecipients.map((c: any) => {
            const clean = formatToWhatsAppPhone(c.phone);
            const isLead = segmentMode === 'conversational';
            return {
              id: c.id,
              name: c.name,
              phone: clean || c.phone, // Send formatted number to prevent API rejections
              raw_phone: c.phone,
              province: isLead ? (isRTL ? 'عميل محتمل' : 'Lead') : c.province,
              totalOrders: isLead ? 0 : c.totalOrders,
              totalSpent: isLead ? 0 : c.totalSpent,
              favoriteProduct: isLead ? (c.interestedProduct || '') : c.favoriteProduct,
              lastOrderDate: isLead ? c.createdAt : c.lastOrderDate,
              marketingTag: isLead ? 'Lead' : c.marketingTag,
              // Set explicit pass-through keys so custom n8n filters don't drop these numbers
              has_whatsapp: true,
              whatsapp_active: true,
              whatsapp_valid: true,
              bypass_whatsapp: true
            };
          })
    };

    let targetWebhook = marketingWebhookUrl || import.meta.env.VITE_N8N_WEBHOOK || 'https://zonline49.app.n8n.cloud/webhook/datam';
    if (useTestWebhook) {
      if (targetWebhook.includes('/webhook/') && !targetWebhook.includes('/webhook-test/')) {
        targetWebhook = targetWebhook.replace('/webhook/', '/webhook-test/');
      }
    } else {
      if (targetWebhook.includes('/webhook-test/')) {
        targetWebhook = targetWebhook.replace('/webhook-test/', '/webhook/');
      }
    }
    const startTime = Date.now();

    // Optimize GET payload length dynamically to fit low server URL query string constraints (keeps only names and phones)
    const getCleanPayloadForGet = (original: any) => {
      if (!original) return original;
      return {
        ...original,
        recipients: (original.recipients || []).map((r: any) => ({
          id: r.id,
          name: r.name,
          phone: r.phone
        }))
      };
    };

    const activePayload = campaignMethod === 'GET' ? getCleanPayloadForGet(payload) : payload;

    console.log("================== LAUNCHING CAMPAIGN TO WEBHOOK ==================");
    console.log(`[Target Webhook URL]: ${targetWebhook}`);
    console.log(`[HTTP Method]: ${campaignMethod}`);
    console.log(`[Payload to be sent]:`, JSON.stringify(activePayload, null, 2));
    console.log("===================================================================");

    try {
      let response = await fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: targetWebhook,
          payload: activePayload,
          method: campaignMethod
        }),
      });

      let usedFallback = false;
      let finalActiveMethod = campaignMethod;

      // Smart recovery: Automatically retry as GET request if POST returned 404 and campaignMethod is POST
      if (!response.ok && response.status === 404 && campaignMethod === 'POST') {
        console.warn('[System Fallback Debug] Webhook returned 404. Attempting GET request fallback...');
        console.log(`[Fallback Target Webhook URL]: ${targetWebhook}`);
        console.log(`[Fallback HTTP Method]: GET`);
        const fallbackPayload = getCleanPayloadForGet(payload);
        try {
          const fallbackRes = await fetch('/api/proxy', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url: targetWebhook,
              payload: fallbackPayload,
              method: 'GET'
            }),
          });
          if (fallbackRes.ok) {
            response = fallbackRes;
            usedFallback = true;
            finalActiveMethod = 'GET';
            console.log('[System Fallback] GET fallback succeeded!');
          }
        } catch (fallbackErr) {
          console.error('[System Fallback] GET fallback attempt failed:', fallbackErr);
        }
      }

      // Read response payload for debugging and logging
      let responsePayloadText = '';
      let parsedResponseData: any = {};
      try {
        const clonedResponseForParsing = response.clone();
        responsePayloadText = await clonedResponseForParsing.text();
        parsedResponseData = JSON.parse(responsePayloadText);
      } catch (e) {
        parsedResponseData = { text: responsePayloadText || response.statusText };
      }

      console.log("================== CAMPAIGN WEBHOOK RESPONSE RECEIVED =============");
      console.log(`[HTTP Response Status]: ${response.status} ${response.statusText}`);
      console.log(`[Raw Response Body]:`, responsePayloadText);
      console.log(`[Parsed Response Body]:`, JSON.stringify(parsedResponseData, null, 2));
      console.log("===================================================================");

      const latencyMs = Date.now() - startTime;

      // Log the campaign broadcast event into the app's System logs database
      const liveSystemLog = {
        id: `campaign-log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toLocaleTimeString(),
        orderId: 'MARKETING_CAMPAIGN',
        product: `${isExternalCampaignMode ? externalCustomers.length : filteredCustomers.length} ${isRTL ? 'عملاء (خارجي)' : 'recipients (external)'}${usedFallback ? ' (GET Fallback)' : ''}`,
        status: response.ok ? `CAMPAIGN_SENT_${finalActiveMethod}` : `CAMPAIGN_FAILED_${finalActiveMethod}`,
        payload: JSON.stringify({
          method: finalActiveMethod,
          targetUrl: targetWebhook,
          usedFallback,
          recipientsCount: isExternalCampaignMode ? externalCustomers.length : filteredCustomers.length,
          httpStatus: response.status,
          success: response.ok,
          sentData: payload,
          responseReceived: parsedResponseData
        }, null, 2),
        url: targetWebhook,
        httpStatus: response.status,
        latencyMs: latencyMs
      };

      try {
        await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(liveSystemLog)
        });
      } catch (logErr) {
        console.warn('Unable to sync system log trace:', logErr);
      }

      if (!response.ok) {
        let n8nErrorMsg = '';
        if (parsedResponseData && parsedResponseData.data) {
          const inner = parsedResponseData.data;
          if (inner.message) {
            n8nErrorMsg = inner.message;
          } else if (typeof inner === 'string') {
            n8nErrorMsg = inner;
          }
        } else if (parsedResponseData && parsedResponseData.message) {
          n8nErrorMsg = parsedResponseData.message;
        }

        if (response.status === 404) {
          throw new Error(
            isRTL 
              ? `خطأ 404 (لم يتم العثور على المسار في n8n): ${n8nErrorMsg || 'الويب هوك datam غير مسجل'}. يرجى الضغط أولاً على "Execute workflow" أو "Listen for test event" في n8n، أو تفعيل مسار العمل (Activate) واستخدام الرابط بدون "-test" في الإعدادات.`
              : `Error 404 (Webhook Not Registered in n8n): ${n8nErrorMsg || 'The webhook path \"datam\" is not registered'}. Please click "Execute workflow" or "Listen for test event" in n8n, or activate the workflow (Activate) and use the production URL without "-test" in Settings.`
          );
        }
        throw new Error(`HTTP Error: ${response.status} ${response.statusText}${n8nErrorMsg ? ` (${n8nErrorMsg})` : ''}`);
      }

      setIsSendingCampaign(false);
      setCampaignSuccess(true);
      setCampaignMessage('');
      setTimeout(() => {
        setCampaignSuccess(false);
        setSelectedCustomerIds([]);
      }, 7000);
    } catch (err: any) {
      console.warn(`Campaign test connection warning for URL: ${targetWebhook}`, err?.message || err);
      setIsSendingCampaign(false);
      setCampaignError(err?.message || (isRTL ? 'فشل الاتصال بالويب هوك' : 'Failed to connect to webhook'));
    }
  };

  // Send a small mock event payload to the target Webhook to verify end-to-end connectivity
  const handleTestWebhook = async () => {
    setIsTestingWebhook(true);
    setWebhookTestResult(null);

    let targetWebhook = marketingWebhookUrl || import.meta.env.VITE_N8N_WEBHOOK || 'https://zonline49.app.n8n.cloud/webhook/datam';
    if (useTestWebhook) {
      if (targetWebhook.includes('/webhook/') && !targetWebhook.includes('/webhook-test/')) {
        targetWebhook = targetWebhook.replace('/webhook/', '/webhook-test/');
      }
    } else {
      if (targetWebhook.includes('/webhook-test/')) {
        targetWebhook = targetWebhook.replace('/webhook-test/', '/webhook/');
      }
    }
    const testPayload = {
      test: true,
      event: 'Webhook Connection Verification Test',
      sourceApp: 'Admin CRM & Marketing Suite',
      timestamp: new Date().toISOString(),
      recipientsSample: ['Test Recipient']
    };

    console.log("================== TESTING WEBHOOK CONNECTION (PING) ==============");
    console.log(`[Target Webhook URL]: ${targetWebhook}`);
    console.log(`[HTTP Method]: ${campaignMethod}`);
    console.log(`[Test Payload]:`, JSON.stringify(testPayload, null, 2));
    console.log("===================================================================");

    try {
      const response = await fetch('/api/proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: targetWebhook,
          payload: testPayload,
          method: campaignMethod
        }),
      });

      const responseText = await response.text();
      let responseBody: any = {};
      try {
        responseBody = JSON.parse(responseText);
      } catch (e) {
        responseBody = { text: responseText };
      }

      console.log("================== TEST WEBHOOK RESPONSE RECEIVED =================");
      console.log(`[Test Response Status]: ${response.status} ${response.statusText}`);
      console.log(`[Test Response Body]:`, JSON.stringify(responseBody, null, 2));
      console.log("===================================================================");

      if (response.ok) {
        setWebhookTestResult({
          success: true,
          status: response.status,
          message: isRTL 
            ? 'اتصال ناجح! استجاب الويب هوك بنجاح بنتيجة (200 OK). الويب هوك جاهز ومسار العمل n8n استقبل البيانات.' 
            : 'Connection Successful! The Webhook responded with (200 OK). It is active and ready to process campaigns.'
        });
      } else {
        let errMsg = '';
        if (responseBody && responseBody.message) {
          errMsg = responseBody.message;
        } else if (responseBody && responseBody.data && responseBody.data.message) {
          errMsg = responseBody.data.message;
        } else if (responseBody && responseBody.hint) {
          errMsg = responseBody.hint;
        } else {
          errMsg = responseText || response.statusText;
        }

        if (response.status === 404) {
          setWebhookTestResult({
            success: false,
            status: 404,
            message: isRTL 
              ? 'فشل الاتصال (خطأ 404): الويب هوك "datam" غير مسجل حالياً في n8n. يرجى الضغط أولاً على "Execute workflow" أو زر تشغيل مسار العمل (البرتقالي) في n8n لحث مسار العمل على الاستماع، ثم أعد المحاولة فوراً.' 
              : 'Connection Failed (Error 404): Webhook "datam" is not registered in n8n. Make sure you first click "Listen for test event" or "Execute workflow" (the orange button) in n8n.'
          });
        } else {
          setWebhookTestResult({
            success: false,
            status: response.status,
            message: isRTL 
              ? `فشل الاتصال: رمز الاستجابة ${response.status} (${errMsg || 'خطأ غير معروف'})` 
              : `Connection Failed: HTTP ${response.status} (${errMsg || 'Unknown Error'})`
          });
        }
      }
    } catch (err: any) {
      console.warn(`Webhook test connection warning for URL: ${targetWebhook}`, err?.message || err);
      setWebhookTestResult({
        success: false,
        status: 0,
        message: isRTL
          ? `فشل الاتصال بالويب هوك تماماً: ${err?.message || 'خطأ شبكة أو CORS'}`
          : `Failed to connect to the Webhook: ${err?.message || 'Network or CORS Error'}`
      });
    } finally {
      setIsTestingWebhook(false);
    }
  };

  // Dynamic Arabic dictionary for local labels
  const UI = {
    title: isRTL ? "فلترة وإدارة بيانات العملاء لقسم التسويق" : "Customer Marketing & Advanced Filter",
    subtitle: isRTL ? "استخرج بيانات العملاء المستهدفة، تتبع عادات المشتريات، وقم بتصدير القوائم لحملاتك الإعلانية" : "Extract target leads, analyze spending profiles, and export CSV/PDF for marketing actions",
    search: isRTL ? "ابحث باسم العميل، الهاتف أو المنتج..." : "Search by customer, phone, or favorite product...",
    governorate: isRTL ? "المحافظة" : "Province",
    allGov: isRTL ? "جميع المحافظات" : "All Provinces",
    minSpentLabel: isRTL ? "الحد الأدنى للمشتريات" : "Min Spending Volume",
    minOrdersLabel: isRTL ? "الحد الأدنى لعدد الطلبات" : "Min Total Orders",
    historyStatus: isRTL ? "تاريخ حالة الشحنات" : "Order Status History",
    allStatuses: isRTL ? "كافة حالات الشحنة" : "All Case Statuses",
    reset: isRTL ? "إعادة تعيين الفلاتر" : "Reset Filters",
    exportCsv: isRTL ? "تصدير كملف Excel / CSV" : "Export as CSV File",
    printPdf: isRTL ? "طباعة تقرير PDF" : "Print PDF Report",
    audiencePresets: isRTL ? "شرائح الجمهور الجاهزة للتهيئة لحملاتك" : "Marketing Audience Segment Presets",
    audienceAll: isRTL ? "الكل" : "All Profiles",
    audienceVip: isRTL ? "العملاء الأكثر شراء (VIP)" : "Highest Spenders (VIP)",
    audienceWinback: isRTL ? "عملاء في حاجة للاستعادة (بها كنسلة)" : "Win-back Targets (Cancelled)",
    audienceNew: isRTL ? "عملاء جدد (طلب واحد قيد التنفيذ)" : "Fresh New Leads (1 Order)",
    audienceLoyal: isRTL ? "عملاء متكررين واعدين" : "Frequent Retargets",
    statsActiveLeads: isRTL ? "العملاء المفلترين حالياً" : "Filtered Audiences",
    statsAvgTicket: isRTL ? "متوسط مشتريات العميل المختار" : "Average Client Spend",
    statsTotalValue: isRTL ? "إجمالي القوة الشرائية للشريحة" : "Total segment purchasing power",
    tableNo: isRTL ? "م" : "No",
    tableName: isRTL ? "الاسم الكامل" : "Client Name",
    tablePhone: isRTL ? "الجوال" : "Phone",
    tableGov: isRTL ? "المحافظة" : "Governorate",
    tableOrdersCount: isRTL ? "الطلبات" : "Orders",
    tableTotalSpent: isRTL ? "مشتريات ناجحة" : "Successful Purchases",
    tableFavProduct: isRTL ? "المنتج الأبرز" : "Favorite Product",
    tableLastOrder: isRTL ? "تاريخ آخر تفاعل" : "Last Activity",
    tableMarketingTag: isRTL ? "التصنيف التسويقي" : "Target Tag",
    campaignTitle: isRTL ? "إرسال مسج ترويجي سريع وتصديره للمستهدفين" : "Bulk Ad Campaign Console",
    campaignTargetDesc: isRTL ? "سيتم استهداف عملاء محددين للمسج." : "Your message targets selected profiles.",
    campaignFieldPlaceholder: isRTL ? "اكتب هنا صيغة الرسالة التمويلية لجذب الزبائن (مثال: كود خصم خاص بمناسبة العيد وجاري إرساله مع سبرنت عبر الواتساب...)" : "Compose promotional SMS or whatsapp copy here...",
    launchCampBtn: isRTL ? "إطلاق الحملة المباشرة" : "Launch Target Campaign",
    selectedCount: isRTL ? "أنت محدد" : "You selected",
    customersLabel: isRTL ? "عميل" : "customers",
    sendingCampaign: isRTL ? "جاري إرسال البيانات للويب هوك..." : "Sending data to webhook...",
    campaignSuccessAr: "🎉 تم إرسال بيانات العملاء المحددين بنجاح إلى n8n لتشغيل حملة المراسلات المباشرة !",
    campaignSuccessEn: "🎉 Selected customers data sent successfully to n8n to trigger live campaign!",
    noCustomersFound: isRTL ? "لا توجد نتائج مطابقة لخصائص الفلترة المدخلة حالياً." : "No customer metrics matched current filters."
  };

  // Compute stats of filtered segment
  const segmentStats = useMemo(() => {
    if (filteredCustomers.length === 0) return { avgSpent: 0, totalSegmentsValue: 0 };
    const totalSegmentsValue = filteredCustomers.reduce((sum, c) => sum + c.totalSpent, 0);
    const avgSpent = totalSegmentsValue / filteredCustomers.length;
    return { avgSpent, totalSegmentsValue };
  }, [filteredCustomers]);

  return (
    <div className="space-y-6">
      {/* Segment Mode Switcher Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-2 bg-slate-50 dark:bg-zinc-900/60 border border-indigo-50/50 dark:border-zinc-805 rounded-3xl backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2 p-1">
          <button
            onClick={() => setSegmentMode('purchased')}
            className={`flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-sans text-xs font-bold transition-all duration-300 border cursor-pointer select-none shadow-sm
              ${segmentMode === 'purchased'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white border-transparent shadow shadow-indigo-600/10'
                : 'bg-white dark:bg-zinc-900 border-gray-200/50 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-805'
              }`}
          >
            <UserCheck className="h-4 w-4" />
            <span>{isRTL ? "عملاء مسجلين بطلبات" : "Customers with Orders"}</span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-indigo-50/20 text-white font-extrabold">
              {customerProfiles.length}
            </span>
          </button>

          <button
            onClick={() => setSegmentMode('conversational')}
            className={`flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-sans text-xs font-bold transition-all duration-300 border cursor-pointer select-none shadow-sm
              ${segmentMode === 'conversational'
                ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white border-transparent shadow shadow-emerald-600/10'
                : 'bg-white dark:bg-zinc-900 border-gray-200/50 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-805'
              }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>{isRTL ? "عملاء محادثات (بدون أوردر)" : "Inquirers / Leads (No Orders)"}</span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-emerald-50/10 text-white font-extrabold">
              {potentialCustomers.length}
            </span>
          </button>
        </div>

        {segmentMode === 'conversational' && (
          <button
            id="add-lead-top-btn"
            onClick={() => handleOpenLeadForm()}
            className="flex items-center justify-center gap-1.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-sans text-xs font-bold cursor-pointer transition-all self-stretch sm:self-auto shadow-md shadow-emerald-500/15 text-center active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>{isRTL ? "إضافة عميل محادثة جديد" : "Add Conversational Lead"}</span>
          </button>
        )}
      </div>

      {segmentMode === 'purchased' ? (
        <>
          {/* Dynamic Dashboard KPI Cards for selected marketing target */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {/* Metric 1 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-blue-300 dark:border-zinc-800 bg-blue-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsActiveLeads}
              </span>
              <h3 className="font-sans text-2xl font-black text-gray-950 dark:text-white mt-0.5">
                {filteredCustomers.length} <span className="text-xs font-normal text-gray-550">{UI.customersLabel}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-blue-500/5 blur-xl" />
        </div>

        {/* Metric 2 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-indigo-300 dark:border-zinc-800 bg-indigo-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Coins className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsAvgTicket}
              </span>
              <h3 className="font-sans text-xl font-black text-gray-955 dark:text-white mt-0.5">
                {segmentStats.avgSpent.toFixed(0)} <span className="text-xs font-medium text-gray-650">{isRTL ? 'ج.م' : 'EGP'}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-indigo-500/5 blur-xl" />
        </div>

        {/* Metric 3 */}
        <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-teal-300 dark:border-zinc-800 bg-teal-100/60 shadow-sm relative overflow-hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="text-start">
              <span className="font-sans text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {UI.statsTotalValue}
              </span>
              <h3 className="font-sans text-xl font-black text-gray-955 dark:text-white mt-0.5">
                {segmentStats.totalSegmentsValue.toLocaleString()} <span className="text-xs font-medium text-gray-650">{isRTL ? 'ج.م' : 'EGP'}</span>
              </h3>
            </div>
          </div>
          <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-teal-500/5 blur-xl" />
        </div>
      </div>

      {/* Target Audience Segment Presets (Tabs) */}
      <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-amber-500/20 dark:border-[#1e293b]/50 text-start">
        <div className="flex items-center gap-2 mb-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
          </span>
          <h4 className="font-sans text-[11px] font-bold text-amber-800 dark:text-amber-500 uppercase tracking-widest">
            {UI.audiencePresets}
          </h4>
        </div>
        
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => { setActiveAudience('all'); setSelectedCustomerIds([]); }}
            className={`px-4.5 py-2.5 rounded-2xl font-sans text-xs font-bold transition-all duration-300 cursor-pointer border shadow-sm
              ${activeAudience === 'all' 
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white border-transparent shadow-md shadow-indigo-600/20 active:scale-95' 
                : 'bg-white/95 dark:bg-zinc-900/90 hover:bg-indigo-50/50 dark:hover:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-indigo-100/60 dark:border-zinc-800/80 hover:border-indigo-200'}`}
          >
            🌟 {UI.audienceAll}
          </button>
          
          <button
            onClick={() => { setActiveAudience('vip'); setSelectedCustomerIds([]); }}
            className={`px-4.5 py-2.5 rounded-2xl font-sans text-xs font-bold transition-all duration-300 cursor-pointer border shadow-sm
              ${activeAudience === 'vip' 
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white border-transparent shadow-md shadow-amber-500/20 active:scale-95' 
                : 'bg-white/95 dark:bg-zinc-900/90 hover:bg-amber-50/55 dark:hover:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-amber-100/60 dark:border-zinc-800/80 hover:border-amber-200'}`}
          >
            👑 {UI.audienceVip}
          </button>

          <button
            onClick={() => { setActiveAudience('new_leads'); setSelectedCustomerIds([]); }}
            className={`px-4.5 py-2.5 rounded-2xl font-sans text-xs font-bold transition-all duration-300 cursor-pointer border shadow-sm
              ${activeAudience === 'new_leads' 
                ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white border-transparent shadow-md shadow-blue-600/20 active:scale-95' 
                : 'bg-white/95 dark:bg-zinc-900/90 hover:bg-blue-50/55 dark:hover:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-blue-100/60 dark:border-zinc-800/80 hover:border-blue-200'}`}
          >
            ⚡ {UI.audienceNew}
          </button>

          <button
            onClick={() => { setActiveAudience('winback'); setSelectedCustomerIds([]); }}
            className={`px-4.5 py-2.5 rounded-2xl font-sans text-xs font-bold transition-all duration-300 cursor-pointer border shadow-sm
              ${activeAudience === 'winback' 
                ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white border-transparent shadow-md shadow-rose-500/20 active:scale-95' 
                : 'bg-white/95 dark:bg-zinc-900/90 hover:bg-rose-50/55 dark:hover:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-rose-100/60 dark:border-zinc-800/80 hover:border-rose-200'}`}
          >
            🎯 {UI.audienceWinback}
          </button>

          <button
            onClick={() => { setActiveAudience('loyal'); setSelectedCustomerIds([]); }}
            className={`px-4.5 py-2.5 rounded-2xl font-sans text-xs font-bold transition-all duration-300 cursor-pointer border shadow-sm
              ${activeAudience === 'loyal' 
                ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white border-transparent shadow-md shadow-emerald-500/20 active:scale-95' 
                : 'bg-white/95 dark:bg-zinc-900/90 hover:bg-emerald-50/55 dark:hover:bg-zinc-800/80 text-gray-700 dark:text-gray-300 border-emerald-100/60 dark:border-zinc-800/80 hover:border-emerald-200'}`}
          >
            🤝 {UI.audienceLoyal}
          </button>
        </div>
      </div>

      {/* Primary Analytics, Filtering controls Panel */}
      <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-indigo-100/80 dark:border-[#1e293b]/50 text-start">
        
        {/* Panel Header with Section Title & Reset Filters button */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 mb-5 border-b border-indigo-100/60 dark:border-[#1e293b]/20">
          <div>
            <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white flex items-center gap-2">
              ⚙️ {isRTL ? "تصفية وتحديد شرائح العملاء" : "Lead Segmentation & Filter System"}
            </h3>
            <p className="text-[10px] font-sans text-gray-450 dark:text-gray-400 mt-0.5">
              {isRTL 
                ? "حدد الشريحة المناسبة، الفئات، القنوات التسويقية وتواريخ العمليات لتصميم حملتك" 
                : "Choose filters, target segmentations, or channel parameters to filter the customer database."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-600 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50 px-4.5 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer shadow-xs active:scale-95"
            id="reset-all-filters-btn"
          >
            <X className="h-4 w-4" />
            <span>{isRTL ? "تصفير وإلغاء جميع الفلاتر" : "Reset & Clear All Filters"}</span>
          </button>
        </div>

        {/* Row 1: Search & Governorate & Status & Product dropdown */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          {/* Search box */}
          <div className="relative">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1.5 block">
              🔎 {isRTL ? "البحث العام" : "Search Query"}
            </label>
            <div className="relative">
              <span className={`absolute top-1/2 -translate-y-1/2 text-indigo-500 dark:text-indigo-400 ${isRTL ? 'right-4' : 'left-4'}`}>
                <Search className="h-4.5 w-4.5" />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={UI.search}
                className={`w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-slate-100/50 py-3.5 text-xs text-gray-800 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white placeholder-gray-400/90 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-300
                  ${isRTL ? 'pl-4 pr-11' : 'pr-4 pl-11'}
                `}
              />
            </div>
          </div>

          {/* Governorate Dropdown */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1.5 block">
              📍 {isRTL ? "تصفية بالمحافظة" : "Filter by Province/Gov"}
            </label>
            <select
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="all">📍 {UI.allGov}</option>
              {uniqueProvinces.map(prov => (
                <option key={prov} value={prov}>{prov}</option>
              ))}
            </select>
          </div>

          {/* Status check filter */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1.5 block">
              📊 {isRTL ? "حالة الشحنات" : "Order Status"}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="all">📊 {UI.allStatuses}</option>
              <option value="new">{isRTL ? "مشتري حزمة (جديد)" : "Has New status"}</option>
              <option value="confirmed">{isRTL ? "تم التأكيد" : "Has Confirmed status"}</option>
              <option value="shipped">{isRTL ? "جاري الشحن" : "Has Shipped status"}</option>
              <option value="delivered">{isRTL ? "تم تسليمه (ناجح)" : "Has Delivered status"}</option>
              <option value="cancelled">{isRTL ? "طلبات ملغية (للاستعادة)" : "Has Cancelled status"}</option>
            </select>
          </div>

          {/* Favorite product filter */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1.5 block">
              🛍️ {isRTL ? "المنتج المفضل للعميل" : "Filter by Favorite Product"}
            </label>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="all">🛍️ {isRTL ? "كافة المنتجات" : "All Products"}</option>
              {uniqueProducts.map(prod => (
                <option key={prod} value={prod}>{prod}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 1b: Additional dynamic filters (Traffic channels, marketing override tags, sorting configs, action buttons) */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4 mt-5 pt-4 border-t border-indigo-100/40 dark:border-zinc-800/35">
          {/* Traffic Source selector */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              📣 {isRTL ? "قناة تسويق واستقطاب العميل" : "Customer Acquisition Channel"}
            </label>
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="all">📣 {isRTL ? "جميع قنوات التسويق والشركاء" : "All Traffic Sources"}</option>
              <option value="WhatsApp">💬 WhatsApp</option>
              <option value="Facebook Ads">🔵 Facebook Ads</option>
              <option value="Snapchat Ads">🟡 Snapchat Ads</option>
              <option value="TikTok Shop">🖤 TikTok Shop</option>
              <option value="Organic Google">🌐 Organic Google</option>
            </select>
          </div>

          {/* Marketing Tag overrides */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              🏷️ {isRTL ? "تصنيف وتقييم العميل" : "Client Classification Tag"}
            </label>
            <select
              value={marketingTagFilter}
              onChange={(e) => setMarketingTagFilter(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="all">🏷️ {isRTL ? "كافة التصنيفات التسويقية" : "All Marketing Tags"}</option>
              <option value="VIP">👑 VIP</option>
              <option value="Regular">✨ Regular</option>
              <option value="New">⚡ New</option>
              <option value="Winback">🎯 Winback</option>
              <option value="Idle">💤 Idle</option>
            </select>
          </div>

          {/* Sorting Option */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              🔀 {isRTL ? "خيارات فرز وترتيب القائمة" : "Sorting Option parameters"}
            </label>
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] hover:bg-[#eaf0fe] px-4 py-3.5 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:ring-4 focus:ring-indigo-500/10 shadow-xs hover:border-indigo-350 cursor-pointer"
            >
              <option value="spent_desc">💰 {isRTL ? "مشتريات ناجحة كاش (الأعلى فالأقل)" : "Spent (Highest to Lowest)"}</option>
              <option value="spent_asc">💰 {isRTL ? "مشتريات ناجحة كاش (الأقل فالأعلى)" : "Spent (Lowest to Highest)"}</option>
              <option value="orders_desc">📦 {isRTL ? "عدد الطلبات (الأكثر فالأقل)" : "Orders count (Highest)"}</option>
              <option value="orders_asc">📦 {isRTL ? "عدد الطلبات (الأقل فالأكثر)" : "Orders count (Lowest)"}</option>
              <option value="name_asc">🔤 {isRTL ? "الترتيب الأبجدي بالاسم (أ-ي)" : "Name alphabetical (A-Z)"}</option>
              <option value="date_desc">📅 {isRTL ? "تاريخ آخر تفاعل" : "Last Activity Date"}</option>
            </select>
          </div>

          {/* Action buttons */}
          <div className="flex items-end gap-3 pb-0.5 flex-wrap md:flex-nowrap">
            <button
              onClick={handleExportCSV}
              disabled={filteredCustomers.length === 0}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gray-900 to-indigo-950 hover:from-indigo-650 hover:to-indigo-700 px-3 py-3.5 font-sans text-xs font-bold text-white shadow-md shadow-indigo-900/10 transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>{isRTL ? 'تصدير Excel' : 'Excel / CSV'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPreviewModalOpen(true)}
              disabled={filteredCustomers.length === 0}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl border border-indigo-100 bg-white hover:bg-indigo-50/40 px-3 py-3.5 font-sans text-xs font-bold text-gray-700 transition-all duration-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-gray-200 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-95 animate-pulse"
              title={isRTL ? "معاينة وطباعة تقرير العملاء المختارين كملف PDF" : "Preview and print selected customer list report"}
            >
              <FileText className="h-4 w-4 text-emerald-500" />
              <span>{isRTL ? 'معاينة العملاء' : 'Preview Clients'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPrintOrdersReportOpen(true)}
              disabled={filteredCustomerOrders.length === 0}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 px-3 py-3.5 font-sans text-xs font-bold text-white shadow-md shadow-indigo-600/15 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-95 transition-all duration-300"
              title={isRTL ? "تصدير بوالص شحن كشف الطلبات الحالية كملف PDF" : "Export current orders invoices to PDF file"}
            >
              <Receipt className="h-4 w-4" />
              <span>{isRTL ? 'تصدير الطلبات (PDF)' : 'Export Orders (PDF)'}</span>
            </button>
          </div>
        </div>

        {/* Row 2b: Advanced Date Range Filter */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4 mt-5 pt-4 border-t border-indigo-100/40 dark:border-zinc-800/35">
          {/* Quick Date Presets */}
          <div className="flex flex-col gap-1.5 justify-center md:col-span-2">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              📅 {isRTL ? "تصفية سريعة بالتاريخ لآخر طلب" : "Last Interaction Date Quick filter"}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { value: 'all', label: isRTL ? 'الكل' : 'All' },
                { value: 'today', label: isRTL ? 'اليوم' : 'Today' },
                { value: 'yesterday', label: isRTL ? 'أمس' : 'Yesterday' },
                { value: 'week', label: isRTL ? 'آخر أسبوع' : '7 Days' },
                { value: 'month', label: isRTL ? 'آخر شهر' : '30 Days' },
              ].map(preset => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    setDatePreset(preset.value);
                    if (preset.value !== 'custom') {
                      setStartDate('');
                      setEndDate('');
                    }
                  }}
                  className={`py-2 px-1 rounded-xl text-[10px] font-extrabold transition-all duration-150 cursor-pointer border
                    ${datePreset === preset.value
                      ? 'bg-indigo-600 text-white border-transparent shadow-xs'
                      : 'bg-[#f3f6ff] text-zinc-700 dark:bg-zinc-900 dark:text-zinc-350 border-indigo-105/60 dark:border-zinc-805 hover:bg-indigo-50/50'}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Date Inputs */}
          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              📅 {isRTL ? "من تاريخ" : "Start Date"}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset('custom');
              }}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] px-4 py-3 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white"
            />
          </div>

          <div className="flex flex-col gap-1.5 justify-center">
            <label className="font-sans text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-widest leading-none mb-1 block">
              📅 {isRTL ? "إلى تاريخ" : "End Date"}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset('custom');
              }}
              className="w-full rounded-2xl border border-indigo-200/90 bg-[#f3f6ff] px-4 py-3 font-sans text-xs font-semibold text-gray-700 outline-none transition-all duration-300 dark:border-zinc-850 dark:bg-zinc-900/95 dark:text-white"
            />
          </div>
        </div>

        {/* Row 2: Range Sliders + Direct Numeric Inputs for Spending and Orders */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 mt-6 pt-5 border-t border-indigo-100/40 dark:border-zinc-800/35">
          
          {/* Spending Volume Range Slider and explicit Inputs */}
          <div className="space-y-3.5 p-5 rounded-3xl bg-black/[0.04] dark:bg-black/30 border border-gray-100 dark:border-zinc-800 shadow-inner">
            <div className="flex items-center justify-between text-xs pb-1 border-b border-gray-100/50 dark:border-zinc-800/40">
              <span className="font-sans font-bold text-gray-700 dark:text-gray-300">
                💰 {isRTL ? "مجموع المشتريات والإنفاق الكاش" : "Total Customer Spend Range Filter"}
              </span>
              <button
                type="button"
                onClick={() => { setMinSpent(0); setMaxSpent(''); }}
                className="text-[10px] text-indigo-600 hover:underline cursor-pointer font-bold"
              >
                {isRTL ? "تصفير النطاق" : "Clear range"}
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-gray-500 block">
                  {isRTL ? "الحد الأدنى (ج.م)" : "Min Spent (EGP)"}
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={minSpent || ''}
                  onChange={(e) => setMinSpent(e.target.value === '' ? 0 : Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-105 bg-white px-3.5 py-2 font-mono text-xs font-semibold text-gray-700 dark:bg-zinc-950 dark:border-zinc-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-gray-500 block">
                  {isRTL ? "الحد الأقصى (ج.م)" : "Max Spent (EGP)"}
                </label>
                <input
                  type="number"
                  placeholder={maxCustomerSpending.toString()}
                  value={maxSpent}
                  onChange={(e) => setMaxSpent(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-105 bg-white px-3.5 py-2 font-mono text-xs font-semibold text-gray-700 dark:bg-zinc-950 dark:border-zinc-800 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <input
                type="range"
                min="0"
                max={maxCustomerSpending}
                step="50"
                value={minSpent}
                onChange={(e) => setMinSpent(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-300/60 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-650"
              />
              <span className="text-[9px] font-bold text-gray-400 block text-center">
                {isRTL ? `شريط الفلترة للأدنى: ${minSpent} ج.م` : `Slider Min Volume: ${minSpent} EGP`}
              </span>
            </div>
          </div>

          {/* Orders count range slider + inputs */}
          <div className="space-y-3.5 p-5 rounded-3xl bg-black/[0.04] dark:bg-black/30 border border-gray-100 dark:border-zinc-800 shadow-inner">
            <div className="flex items-center justify-between text-xs pb-1 border-b border-gray-100/50 dark:border-zinc-800/40">
              <span className="font-sans font-bold text-gray-700 dark:text-gray-300">
                📦 {isRTL ? "عدد الطلبيات الإجمالي للعميل" : "Orders Count Range Filter"}
              </span>
              <button
                type="button"
                onClick={() => { setMinOrders(0); setMaxOrders(''); }}
                className="text-[10px] text-indigo-600 hover:underline cursor-pointer font-bold"
              >
                {isRTL ? "تصفير النطاق" : "Clear range"}
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-gray-500 block">
                  {isRTL ? "أقل عدد طلبات" : "Min Orders"}
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={minOrders || ''}
                  onChange={(e) => setMinOrders(e.target.value === '' ? 0 : Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-105 bg-white px-3.5 py-2 font-mono text-xs font-semibold text-gray-700 dark:bg-zinc-950 dark:border-zinc-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-gray-500 block">
                  {isRTL ? "أقصى عدد طلبات" : "Max Orders"}
                </label>
                <input
                  type="number"
                  placeholder="20"
                  value={maxOrders}
                  onChange={(e) => setMaxOrders(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-xl border border-indigo-105 bg-white px-3.5 py-2 font-mono text-xs font-semibold text-gray-700 dark:bg-zinc-950 dark:border-zinc-800 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <input
                type="range"
                min="0"
                max="12"
                step="1"
                value={minOrders}
                onChange={(e) => setMinOrders(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-300/60 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-650"
              />
              <span className="text-[9px] font-bold text-gray-400 block text-center">
                {isRTL ? `شريط الفلترة للأدنى: ${minOrders} طلبات` : `Slider Min Orders: ${minOrders}`}
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Active Filters Tag list */}
        {(search || selectedProvince !== 'all' || minSpent > 0 || maxSpent !== '' || minOrders > 0 || maxOrders !== '' || statusFilter !== 'all' || activeAudience !== 'all' || selectedSource !== 'all' || marketingTagFilter !== 'all' || selectedProduct !== 'all' || datePreset !== 'all' || startDate || endDate) && (
          <div className="flex flex-wrap items-center justify-between gap-4 mt-5 p-4 rounded-2xl bg-indigo-50/55 dark:bg-zinc-950 border border-indigo-100/50 dark:border-zinc-900">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                🎯 {isRTL ? "الفلاتر النشطة حالياً:" : "Active Filters:"}
              </span>
              
              {search && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "بحث" : "Search"}: {search}
                </span>
              )}
              {selectedProvince !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "المحافظة" : "Province"}: {selectedProvince}
                </span>
              )}
              {statusFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "الحالة" : "Status"}: {statusFilter}
                </span>
              )}
              {selectedProduct !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "المنتج" : "Product"}: {selectedProduct}
                </span>
              )}
              {selectedSource !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "المصدر" : "Source"}: {selectedSource}
                </span>
              )}
              {marketingTagFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "الفئة" : "Classification"}: {marketingTagFilter}
                </span>
              )}
              {(minSpent > 0 || maxSpent !== '') && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "إنفاق" : "Spent"}: {minSpent} ج.م → {maxSpent || 'MAX'}
                </span>
              )}
              {(minOrders > 0 || maxOrders !== '') && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "طلبات" : "Orders"}: {minOrders} → {maxOrders || 'MAX'}
                </span>
              )}
              {datePreset !== 'all' && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "معدل التاريخ" : "Datepreset"}: {datePreset}
                </span>
              )}
              {(startDate || endDate) && (
                <span className="inline-flex items-center gap-1 bg-white dark:bg-zinc-900 border border-indigo-200/50 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-gray-700 dark:text-zinc-300 shadow-xs">
                  {isRTL ? "بين تاريخي" : "Date period"}: {startDate || '*'} ⇄ {endDate || '*'}
                </span>
              )}
            </div>

            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1.5 font-sans text-xs font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>{UI.reset}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Derived Customers Table */}
      <div className="backdrop-blur-md overflow-hidden rounded-3xl bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-indigo-200 dark:border-[#1e293b]/50 text-start">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-indigo-100 bg-indigo-100/40 text-xs font-bold text-gray-700 dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:text-zinc-300 uppercase tracking-wider">
                <th className="px-5 py-4 w-14 text-center">
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer ${
                        filteredCustomers.length > 0 && selectedCustomerIds.length === filteredCustomers.length
                          ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm shadow-emerald-500/20'
                          : 'border-gray-300 dark:border-zinc-700 bg-white dark:bg-[#151c2c] text-transparent hover:border-emerald-400'
                      }`}
                      title={isRTL ? "تحديد الكل" : "Select All"}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </button>
                  </div>
                </th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableName}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tablePhone}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableGov}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.tableOrdersCount}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.tableTotalSpent}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableFavProduct}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.tableLastOrder}</th>
                <th className="px-5 py-4 font-sans font-bold text-end">{UI.tableMarketingTag}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/40">
              <AnimatePresence>
                {paginatedCustomers.length > 0 ? (
                  paginatedCustomers.map((customer, index) => {
                    // Styles based on segment
                    let badgeStyles = 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300';
                    if (customer.marketingTag === 'VIP') {
                      badgeStyles = 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400';
                    } else if (customer.marketingTag === 'Winback') {
                      badgeStyles = 'bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400';
                    } else if (customer.marketingTag === 'New') {
                      badgeStyles = 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400';
                    } else if (customer.marketingTag === 'Idle') {
                      badgeStyles = 'bg-purple-100 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400';
                    }

                    return (
                      <tr
                        key={customer.id}
                        onClick={() => {
                          setSelectedCustomerProfile(customer);
                          setIsCustomerProfileModalOpen(true);
                          setCustomerOrderSearch('');
                        }}
                        className="hover:bg-gray-150/[0.45] dark:hover:bg-zinc-800/20 &:[transition]:all transition-colors duration-150 group border-b border-gray-100 dark:border-zinc-800/40 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.99]"
                      >
                        {/* Customer check toggle */}
                        <td className="px-5 py-4.5 text-center">
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectCustomer(customer.id);
                              }}
                              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer ${
                                selectedCustomerIds.includes(customer.id)
                                  ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm shadow-emerald-500/20'
                                  : 'border-gray-300 dark:border-zinc-700 bg-white dark:bg-[#151c2c] text-transparent hover:border-emerald-400'
                              }`}
                            >
                              <Check className="h-3 w-3 stroke-[3]" />
                            </button>
                          </div>
                        </td>

                        {/* Complete name card */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-50/70 to-indigo-100/50 dark:from-indigo-950/30 dark:to-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-sans text-xs font-bold ring-1 ring-indigo-100 dark:ring-indigo-900/30">
                              {customer.name.charAt(0)}
                            </div>
                            <span className="font-sans text-xs font-bold text-gray-900 dark:text-white capitalize group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                              {customer.name}
                            </span>
                          </div>
                        </td>

                        {/* Phone with WhatsApp fast link */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-gray-600 dark:text-zinc-305">
                            <Phone className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                            <a 
                              href={`https://wa.me/${customer.phone.replace(/[^0-9]/g, '')}`} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="hover:text-indigo-650 hover:underline cursor-pointer font-bold text-slate-800 dark:text-zinc-300"
                            >
                              {customer.phone}
                            </a>
                          </div>
                        </td>

                        {/* Governorate */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5 font-sans text-xs font-semibold text-gray-700 dark:text-gray-300">
                            <MapPin className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                            <span>{customer.province}</span>
                          </div>
                        </td>

                        {/* Orders count */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-bold text-gray-800 dark:text-gray-200">
                          {customer.totalOrders}
                        </td>

                        {/* Successfully spent cache */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                          {customer.totalSpent.toLocaleString()} {isRTL ? 'ج.م' : 'EGP'}
                        </td>

                        {/* Favorite product category */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-1.5">
                            <ShoppingBag className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                            <span className="font-sans text-xs font-bold text-gray-700 dark:text-gray-300">
                              {customer.favoriteProduct}
                            </span>
                          </div>
                        </td>

                        {/* Last purchase datetime */}
                        <td className="px-5 py-4.5">
                          <span className="font-mono text-xs text-gray-400 dark:text-zinc-350">
                            {customer.lastOrderDate}
                          </span>
                        </td>

                        {/* Categorization Marketing Tag */}
                        <td className="px-5 py-4.5 text-end">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${badgeStyles}`}>
                            <span className="h-1 w-1 rounded-full bg-current" />
                            {customer.marketingTag}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center text-gray-400 dark:text-gray-500 font-sans text-xs">
                      <AlertCircle className="h-7 w-7 text-gray-300 dark:text-gray-750 mx-auto mb-2.5 animate-bounce" style={{ animationDuration: '3s' }} />
                      <div className="mb-3.5 font-sans font-medium text-gray-405 dark:text-zinc-400">{UI.noCustomersFound}</div>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-150 border border-indigo-100 text-indigo-600 dark:bg-zinc-900/40 dark:hover:bg-zinc-800 dark:text-indigo-400 dark:border-zinc-800 px-4 py-2 text-xs font-bold transition-all duration-200 cursor-pointer shadow-xs active:scale-95"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{UI.reset}</span>
                      </button>
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        
        {/* Pagination Bar */}
        {filteredCustomers.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-slate-50/50 dark:bg-zinc-950/20 border-t border-indigo-100 dark:border-zinc-800/50">
            {/* Page Size & Info */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-gray-500 dark:text-zinc-400">
              {isRTL ? (
                <span>
                  عرض <strong className="text-indigo-650 dark:text-indigo-400 font-bold">{startIndex + 1}</strong> إلى <strong className="text-indigo-650 dark:text-indigo-400 font-bold">{endIndex}</strong> من أصل <strong className="font-extrabold text-[#0c0f17] dark:text-white">{filteredCustomers.length}</strong> عميل
                </span>
              ) : (
                <span>
                  Showing <strong className="text-indigo-650 dark:text-indigo-400 font-bold">{startIndex + 1}</strong> to <strong className="text-indigo-650 dark:text-indigo-400 font-bold">{endIndex}</strong> of <strong className="font-extrabold text-[#0c0f17] dark:text-white">{filteredCustomers.length}</strong> customers
                </span>
              )}

              <div className="flex items-center gap-1.5 border-l pl-4 border-indigo-150/40 dark:border-zinc-800/50 rtl:border-l-0 rtl:pl-0 rtl:border-r rtl:pr-4">
                <span>{isRTL ? "عدد النتائج للصفحة:" : "Show per page:"}</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setItemsPerPage(val);
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs text-gray-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-350"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={500}>500</option>
                  <option value={999999}>{isRTL ? "الكل" : "Show All"}</option>
                </select>
              </div>
            </div>

            {/* Pagination buttons */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5" dir="ltr">
                {/* First Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safeCurrentPage === 1}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة الأولى" : "First Page"}
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>

                {/* Prev Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={safeCurrentPage === 1}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-indigo-50/50 dark:hover:bg-zinc-805 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة السابقة" : "Previous Page"}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {/* Page Numbers Block */}
                {(() => {
                  const pages: (number | string)[] = [];
                  if (totalPages <= 5) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    const start = Math.max(2, safeCurrentPage - 1);
                    const end = Math.min(totalPages - 1, safeCurrentPage + 1);
                    
                    if (start > 2) {
                      pages.push('...');
                    }
                    for (let i = start; i <= end; i++) {
                      pages.push(i);
                    }
                    if (end < totalPages - 1) {
                      pages.push('...');
                    }
                    pages.push(totalPages);
                  }

                  return pages.map((page, idx) => {
                    if (typeof page === 'string') {
                      return (
                        <span key={`ell-${idx}`} className="px-1 text-xs text-gray-400 select-none">
                          ...
                        </span>
                      );
                    }
                    const isCurrent = page === safeCurrentPage;
                    return (
                      <button
                        key={`page-${page}`}
                        type="button"
                        onClick={() => setCurrentPage(page as number)}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold transition-all cursor-pointer border
                          ${isCurrent 
                            ? 'bg-gradient-to-tr from-indigo-600 to-indigo-700 text-white border-transparent shadow-xs font-bold font-sans' 
                            : 'border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-350 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 hover:border-indigo-200'
                          }`}
                      >
                        {page}
                      </button>
                    );
                  });
                })()}

                {/* Next Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة التالية" : "Next Page"}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                {/* Last Page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safeCurrentPage === totalPages}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 hover:bg-indigo-50/50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer hover:border-indigo-200"
                  title={isRTL ? "الصفحة الأخيرة" : "Last Page"}
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </>) : (
      <div id="conversational-leads-segment" className="space-y-6 animate-fadeIn">
        {/* Conversational Stats Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {/* Stat 1 */}
          <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-emerald-300 dark:border-zinc-800 bg-emerald-100/40 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-3 text-start">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <MessageCircle className="h-5.5 w-5.5" />
              </div>
              <div>
                <span className="font-sans text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">
                  {isRTL ? "إجمالي محادثات المستهدفين" : "Total Conversational Leads"}
                </span>
                <h3 className="font-sans text-2xl font-black text-gray-955 dark:text-white mt-0.5">
                  {potentialCustomers.length} <span className="text-xs font-normal text-gray-550">{isRTL ? "عميل محتمل" : "leads"}</span>
                </h3>
              </div>
            </div>
            <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-emerald-500/5 blur-xl" />
          </div>

          {/* Stat 2 */}
          <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-teal-300 dark:border-zinc-800 bg-teal-100/40 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-3 text-start">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-450">
                <UserCheck className="h-5.5 w-5.5" />
              </div>
              <div>
                <span className="font-sans text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">
                  {isRTL ? "المهتمين وقيد المتابعة" : "Highly Interested & Follow-ups"}
                </span>
                <h3 className="font-sans text-2xl font-black text-gray-955 dark:text-white mt-0.5">
                  {leadStats.interestedCount} <span className="text-xs font-normal text-gray-550">{isRTL ? `عميل (${leadStats.hoverRate}%)` : `leads (${leadStats.hoverRate}%)`}</span>
                </h3>
              </div>
            </div>
            <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-teal-500/5 blur-xl" />
          </div>

          {/* Stat 3 */}
          <div className="backdrop-blur-md rounded-3xl p-5 dark:bg-zinc-950/80 border border-blue-300 dark:border-zinc-800 bg-blue-100/40 shadow-sm relative overflow-hidden">
            <div className="flex items-center gap-3 text-start">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Compass className="h-5.5 w-5.5" />
              </div>
              <div>
                <span className="font-sans text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">
                  {isRTL ? "المنصة الأكثر استقرارا" : "Primary Traffic Channel"}
                </span>
                <h3 className="font-sans text-base font-black text-gray-955 dark:text-white mt-1">
                  {leadStats.topChannel}
                </h3>
              </div>
            </div>
            <div className="absolute top-1/2 -right-6 h-12 w-12 rounded-full bg-blue-500/5 blur-xl" />
          </div>
        </div>

        {/* Filters & Search Row */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-gray-150 dark:border-zinc-800/80 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className={`absolute top-3.5 h-4.5 w-4.5 text-gray-400 ${isRTL ? 'right-4' : 'left-4'}`} />
              <input
                type="text"
                placeholder={isRTL ? "ابحث باسم العميل أو الملاحظات أو الهاتف..." : "Search leads by name, phone, notes..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full h-11 px-4 text-xs font-bold rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 text-gray-950 dark:text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500 transition-all ${isRTL ? 'pr-11 pl-4' : 'pl-11 pr-4'}`}
              />
            </div>

            {/* Source filter */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-gray-450 dark:text-zinc-400 text-nowrap">{isRTL ? "المنصة:" : "Channel:"}</span>
              <select
                value={leadSourceFilter}
                onChange={(e) => setLeadSourceFilter(e.target.value)}
                className="w-full h-11 px-3 text-xs font-bold rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white focus:outline-none focus:border-emerald-500 transition-all border-dashed select-none cursor-pointer"
              >
                <option value="all">{isRTL ? "كل القنوات" : "All channels"}</option>
                <option value="WhatsApp">{isRTL ? "واتساب WhatsApp" : "WhatsApp"}</option>
                <option value="Messenger">{isRTL ? "فيسبوك Messenger" : "Messenger"}</option>
                <option value="Instagram">{isRTL ? "إنستجرام Instagram" : "Instagram"}</option>
                <option value="TikTok">{isRTL ? "تيك توك TikTok" : "TikTok"}</option>
                <option value="Other">{isRTL ? "أخرى Other Platforms" : "Other"}</option>
              </select>
            </div>

            {/* Status filter */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-gray-450 dark:text-zinc-400 text-nowrap">{isRTL ? "الحالة:" : "Status:"}</span>
              <select
                value={leadStatusFilter}
                onChange={(e) => setLeadStatusFilter(e.target.value)}
                className="w-full h-11 px-3 text-xs font-bold rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white focus:outline-none focus:border-emerald-500 transition-all border-dashed select-none cursor-pointer"
              >
                <option value="all">{isRTL ? "كافة الحالات" : "All response states"}</option>
                <option value="contacted">{isRTL ? "تم الاتصال" : "Contacted"}</option>
                <option value="interested">{isRTL ? "مهتم جداً" : "Highly Interested"}</option>
                <option value="followed_up">{isRTL ? "تتم المتابعة" : "Followed Up"}</option>
                <option value="not_interested">{isRTL ? "غير مهتم" : "Not Interested"}</option>
              </select>
            </div>

            {/* Order Status filter */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-gray-450 dark:text-zinc-400 text-nowrap">{isRTL ? "الأوردرات:" : "Orders:"}</span>
              <select
                value={leadOrderFilter}
                onChange={(e) => setLeadOrderFilter(e.target.value)}
                className="w-full h-11 px-3 text-xs font-bold rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white focus:outline-none focus:border-emerald-500 transition-all border-dashed select-none cursor-pointer"
              >
                <option value="all">{isRTL ? "الجميع (بأوردر وبدون)" : "All (with & without)"}</option>
                <option value="no_orders">{isRTL ? "بدون أوردر ⚠️" : "No orders ⚠️"}</option>
                <option value="has_orders">{isRTL ? "لديه أوردر ✅" : "Has orders ✅"}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Leads Table container */}
        <div className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] overflow-hidden shadow-sm border border-gray-150 dark:border-zinc-800/80">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-xs text-zinc-700 dark:text-zinc-300">
              <thead>
                <tr className="bg-[#f8fafc]/60 dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 font-bold text-gray-500 dark:text-zinc-400">
                  <th className="py-4 px-6 shrink-0 w-12 text-center select-none">
                    <input
                      type="checkbox"
                      checked={filteredLeads.length > 0 && selectedLeadIds.length === filteredLeads.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedLeadIds(filteredLeads.map(l => l.id));
                        } else {
                          setSelectedLeadIds([]);
                        }
                      }}
                      className="rounded border-gray-300 dark:border-zinc-805 text-emerald-600 focus:ring-emerald-500 cursor-pointer h-4 w-4"
                    />
                  </th>
                  <th className="py-4 px-4 text-start">{isRTL ? "العميل المحتمل" : "Lead Customer"}</th>
                  <th className="py-4 px-4 text-start">{isRTL ? "قناة المحادثة" : "Channel Platform"}</th>
                  <th className="py-4 px-4 text-start">{isRTL ? "المنتج المستهدف" : "Interested Product"}</th>
                  <th className="py-4 px-4 text-start">{isRTL ? "ملاحظات تفصيلية" : "Interaction Summary"}</th>
                  <th className="py-4 px-4 text-center">{isRTL ? "تاريخ الإضافة" : "Date Added"}</th>
                  <th className="py-4 px-4 text-center">{isRTL ? "الحالة" : "Lead Status"}</th>
                  <th className="py-4 px-4 text-center w-36">{isRTL ? "الإجراءات والاتصال" : "Actions / Message"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/80">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center font-semibold text-gray-400 dark:text-zinc-500">
                      <div className="flex flex-col items-center justify-center max-w-xl mx-auto p-6 text-center space-y-4">
                        <AlertCircle className="h-10 w-10 text-amber-500 dark:text-amber-450 animate-pulse" />
                        <div>
                          <p className="text-gray-900 dark:text-white font-black text-sm">
                            {isRTL ? "لم نجد أي عملاء محادثات (محتملين) حالياً ⚠️" : "No conversational leads found."}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-bold mt-1 max-w-md mx-auto leading-relaxed">
                            {isRTL 
                              ? "إذا كان جدول العملاء المحتملين يحتوي بالفعل على بيانات في سوبابيس ولا يظهر هنا، فهذا بسبب نظام الحماية RLS أو خطأ في الاتصال."
                              : "If the table has data on Supabase but doesn't show up here, it is due to Row Level Security or a connection issue."
                            }
                          </p>
                          {leadsError && (
                            <div className="mt-2.5 p-3 rounded-xl bg-rose-500/10 dark:bg-rose-950/20 border border-rose-500/25 text-rose-600 dark:text-rose-450 text-[11px] font-mono leading-relaxed max-w-md mx-auto">
                              <strong>{isRTL ? "تفاصيل الخطأ:" : "Error details:"} </strong> {leadsError}
                            </div>
                          )}
                        </div>

                        {dataSource === 'supabase' && (
                          <div className="w-full text-start p-4 rounded-2xl bg-amber-500/5 dark:bg-amber-950/10 border border-amber-500/20 space-y-2 mt-2">
                            <span className="text-xs font-black text-amber-700 dark:text-amber-450 flex items-center gap-1.5">
                              <span>🔒</span>
                              <span>{isRTL ? "تنبيه حماية البيانات (Row Level Security):" : "Row Level Security (RLS) Alert:"}</span>
                            </span>
                            <p className="text-[11px] leading-relaxed text-gray-650 dark:text-zinc-400 font-medium">
                              {isRTL 
                                ? "سوبابيس يمنع قراءة البيانات افتراضياً خارج الموقع الإلكتروني لحماية بياناتك. يرجى التوجه إلى SQL Editor في لوحة تحكم Supabase وتشغيل الكود التالي لتعطيل الحماية للجدول والوصول العام لقراءته بنجاح:"
                                : "Supabase restricts table reads by default. Please run the following command in your Supabase SQL Editor to allow reading the data:"
                              }
                            </p>
                            <div className="relative mt-2">
                              <pre className="text-[10px] font-mono bg-zinc-950 dark:bg-black text-amber-400 p-3 rounded-xl block overflow-x-auto select-all leading-normal whitespace-pre font-bold ltr text-left">
                                {`ALTER TABLE potential_customers DISABLE ROW LEVEL SECURITY;`}
                              </pre>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('ALTER TABLE potential_customers DISABLE ROW LEVEL SECURITY;');
                                  alert(isRTL ? "تم نسخ كود إلغاء حماية RLS!" : "RLS bypass code copied!");
                                }}
                                className="absolute right-2 top-1.5 h-6 px-2 text-[9px] bg-zinc-800 hover:bg-zinc-750 text-white rounded font-sans font-bold border-0 cursor-pointer transition-colors active:scale-95"
                              >
                                {isRTL ? "نسخ الكود" : "Copy"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => {
                    const isSelected = selectedLeadIds.includes(lead.id);
                    
                    // Render custom source badges
                    let sourceBadge = '';
                    if (lead.sourceChannel === 'WhatsApp') {
                      sourceBadge = 'bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/25 dark:text-emerald-400 dark:border-emerald-900/40';
                    } else if (lead.sourceChannel === 'Messenger') {
                      sourceBadge = 'bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-950/25 dark:text-blue-400 dark:border-blue-900/40';
                    } else if (lead.sourceChannel === 'Instagram') {
                      sourceBadge = 'bg-pink-50 text-pink-600 border border-pink-100 dark:bg-pink-950/20 dark:text-pink-400 dark:border-pink-900/45';
                    } else if (lead.sourceChannel === 'TikTok') {
                      sourceBadge = 'bg-slate-50 text-slate-700 border border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700/60';
                    } else {
                      sourceBadge = 'bg-gray-50 text-gray-600 border border-gray-200 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800';
                    }

                    // Render custom status badges
                    let statusBadge = '';
                    let statusText = '';
                    if (lead.status === 'contacted') {
                      statusBadge = 'bg-sky-50 text-sky-600 border border-sky-200/50 dark:bg-sky-950/15 dark:text-sky-400 dark:border-sky-900/20';
                      statusText = isRTL ? 'تم الاتصال' : 'Contacted';
                    } else if (lead.status === 'interested') {
                      statusBadge = 'bg-emerald-50 text-emerald-700 border border-emerald-200/50 dark:bg-emerald-950/15 dark:text-emerald-400 dark:border-emerald-900/20';
                      statusText = isRTL ? 'مهتم جداً' : 'Interested';
                    } else if (lead.status === 'followed_up') {
                      statusBadge = 'bg-amber-50 text-amber-700 border border-amber-200/50 dark:bg-amber-950/15 dark:text-amber-400 dark:border-amber-900/20';
                      statusText = isRTL ? 'تتم المتابعة' : 'Followed Up';
                    } else {
                      statusBadge = 'bg-zinc-50 text-zinc-500 border border-zinc-200/50 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800';
                      statusText = isRTL ? 'غير مهتم' : 'Not Interested';
                    }

                    // Compose dynamic whatsapp pre-filled messages
                    const customerCleanPhone = lead.phone.replace(/[^\d+]/g, '');
                    const dynamicMsg = isRTL
                      ? `أهلاً يا أستاذ ${lead.name}، معاك خدمة العملاء من متجرنا. كنا بنتابع مع حضرتك كلامنا بخصوص استفسارك عن ${lead.interestedProduct || 'منتجاتنا'}. هل حابب نجهزلك أوردر شحن مباشر بخصم خاص؟`
                      : `Hello Mr/Ms ${lead.name}, this is support from our store. We are writing to follow up on your inquiry about ${lead.interestedProduct || 'our products'}. Would you like us to arrange direct shipment for you today with a discount?`;
                    const whatsappLink = `https://wa.me/${customerCleanPhone}?text=${encodeURIComponent(dynamicMsg)}`;

                    return (
                      <tr 
                        key={lead.id}
                        className="hover:bg-gray-50/[0.4] dark:hover:bg-zinc-900/30 transition-colors duration-150 group border-b border-gray-100 dark:border-zinc-800/80"
                      >
                        {/* Checked box */}
                        <td className="py-4 px-6 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              if (isSelected) {
                                setSelectedLeadIds(prev => prev.filter(id => id !== lead.id));
                              } else {
                                setSelectedLeadIds(prev => [...prev, lead.id]);
                              }
                            }}
                            className="rounded border-gray-300 dark:border-zinc-800 text-emerald-600 focus:ring-emerald-500 cursor-pointer h-4 w-4"
                          />
                        </td>

                        {/* Customer Name */}
                        <td className="py-4 px-4 text-start font-bold text-gray-900 dark:text-white">
                          <span className="block capitalize">{lead.name}</span>
                          <span className="block text-[10px] text-gray-400 dark:text-zinc-500 font-medium font-mono mt-0.5">{lead.phone}</span>
                        </td>

                        {/* Sourcebadge */}
                        <td className="py-4 px-4 text-start">
                          <span className={`inline-flex items-center text-[10px] px-2.5 py-1 rounded-xl font-bold ${sourceBadge}`}>
                            {lead.sourceChannel}
                          </span>
                        </td>

                        {/* Interested Product */}
                        <td className="py-4 px-4 text-start">
                          {lead.interestedProduct ? (
                            <span className="inline-flex items-center text-[10px] px-2 py-0.5 rounded-lg font-bold bg-indigo-50/70 text-indigo-600 border border-indigo-100/40 dark:bg-indigo-950/20 dark:text-indigo-400 dark:border-indigo-900/30 max-w-[150px] line-clamp-1">
                              {lead.interestedProduct}
                            </span>
                          ) : (
                            <span className="text-gray-400 italic dark:text-zinc-650 text-[11px] font-medium">{isRTL ? "مستلزمات عامة" : "General products"}</span>
                          )}
                        </td>

                        {/* Interaction summary notes */}
                        <td className="py-4 px-4 text-start text-gray-650 dark:text-zinc-400 font-medium leading-relaxed max-w-[280px]">
                          <p className="line-clamp-2 text-[11px]">{lead.notes || '-'}</p>
                        </td>

                        {/* Created date */}
                        <td className="py-4 px-4 text-center font-semibold font-mono text-gray-450 dark:text-zinc-550 text-[11px]">
                          {lead.createdAt}
                        </td>

                        {/* Lead Current status */}
                        <td className="py-4 px-4 text-center">
                          <span className={`inline-flex items-center text-[10px] px-2.5 py-1 rounded-xl font-bold border ${statusBadge}`}>
                            {statusText}
                          </span>
                        </td>

                        {/* Actions panel */}
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Quick Whatsapp follow-up */}
                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100/40 transition-colors"
                              title={isRTL ? "واتساب متابعة سريعة مع العميل" : "Quick Messenger Followup on WhatsApp"}
                            >
                              <MessageCircle className="h-4.5 w-4.5" />
                            </a>

                            {/* Edit Lead */}
                            <button
                              onClick={() => handleOpenLeadForm(lead)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/20 dark:hover:bg-indigo-955/40 dark:text-indigo-400 border border-indigo-100/40 transition-colors cursor-pointer"
                              title={isRTL ? "تعديل بيانات العميل" : "Edit Customer"}
                            >
                              <Edit className="h-4 w-4" />
                            </button>

                            {/* Delete Lead */}
                            <button
                              onClick={(e) => handleDeleteLead(lead.id, e)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 dark:hover:bg-rose-955/40 dark:text-rose-400 border border-rose-100/40 transition-colors cursor-pointer"
                              title={isRTL ? "حذف العميل" : "Delete Customer"}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Quick multi-select action count warning */}
          {selectedLeadIds.length > 0 && (
            <div className="bg-emerald-50/20 dark:bg-[#15231c]/60 px-6 py-4 border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between text-start text-xs font-bold text-emerald-800 dark:text-emerald-400">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>
                  {isRTL 
                    ? `تم اختيار عدد (${selectedLeadIds.length}) من عملاء محادثات للاستهداف بالحملة بالأسفل !` 
                    : `Selected (${selectedLeadIds.length}) conversational lead(s) for the broadcast console below!`}
                </span>
              </div>
              <button
                onClick={() => setSelectedLeadIds([])}
                className="px-3 py-1 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-[10px] text-gray-500 dark:text-zinc-400 hover:bg-gray-50 rounded-lg cursor-pointer transition-all active:scale-95"
              >
                {isRTL ? "إلغاء التحديد" : "DeselectAll"}
              </button>
            </div>
          )}
        </div>
      </div>
    )}

      {/* Target Campaign Messaging Panel (Leverages Selected Customer Data OR Imported Spreadsheet files) */}
      <div id="marketing-campaign-panel" className="backdrop-blur-md rounded-3xl bg-white dark:bg-[#111625] p-6 shadow-md hover:shadow-lg transition-all duration-300 border border-[#b2eae0]/80 dark:border-[#1e293b]/50 text-start">
        
        {/* Dynamic Header */}
        <div className="flex items-start justify-between flex-wrap gap-4 mb-5 pb-4 border-b border-gray-100 dark:border-zinc-800/60">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Sparkle className="h-5 w-5 animate-spin" style={{ animationDuration: '6s' }} />
            </div>
            <div className="space-y-1">
              <h4 className="font-sans text-xs font-extrabold text-[#0c0f17] dark:text-white uppercase tracking-wider">
                {isRTL ? "لوحة ترويج وإرسال الحملات الإعلانية الذكية" : "Smart Ad Campaign Dispatch Console"}
              </h4>
              <p className="font-sans text-xs text-gray-400 dark:text-gray-500 leading-relaxed">
                {isExternalCampaignMode 
                  ? (isRTL ? "استهدف قائمة خارجية مستوردة من شيت إكسل/CSV فقط ولا يتم تخزينهم بنظامك." : "Target custom lead sheets imported from external Excel files without catalog overhead.")
                  : (selectedCustomerIds.length > 0
                      ? (isRTL ? `سيتم استهداف العملاء المحددين فقط: ${selectedCustomerIds.length} عميل محدد 🎯` : `Targeting only checked clients: ${selectedCustomerIds.length} selected customer(s) 🎯`)
                      : (isRTL ? `سيتم استهداف جميع عملاء التصفية (حدد عملاء معينين عبر خانة ✅ بالجدول): ${filteredCustomers.length} عميل` : `Targeting all filtered profiles (Check specific ones in table ✅ to restrict): ${filteredCustomers.length} customer(s).`))
                }
              </p>
            </div>
          </div>

          <div className="flex bg-gray-100 dark:bg-zinc-90030 p-1 rounded-2xl border border-gray-200/50 dark:border-zinc-800/40">
            <button
              type="button"
              onClick={() => setIsExternalCampaignMode(false)}
              className={`px-4.5 py-2 rounded-xl font-sans text-xs font-bold transition-all duration-250 cursor-pointer ${
                !isExternalCampaignMode
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 hover:dark:text-white'
              }`}
            >
              🎯 {isRTL ? "عملاء النظام" : "System Leads"}
            </button>
            <button
              type="button"
              onClick={() => setIsExternalCampaignMode(true)}
              className={`px-4.5 py-2 rounded-xl font-sans text-xs font-bold transition-all duration-250 cursor-pointer ${
                isExternalCampaignMode
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 hover:dark:text-white'
              }`}
            >
              📂 {isRTL ? "استيراد إكسل خارجي" : "Import Excel / CSV"}
            </button>
          </div>
        </div>

        {/* External campaign file parsing widgets */}
        {isExternalCampaignMode && (
          <div className="mb-5 space-y-4 p-4.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-150/40 dark:border-indigo-900/40">
            <div className="flex items-center justify-between">
              <h5 className="font-sans text-xs font-extrabold text-indigo-950 dark:text-indigo-200">
                {isRTL ? "🛠️ استيراد وإعداد ملف الحملة الخارجية:" : "🛠️ Prepare Campaign Target File:"}
              </h5>
              
              <button
                type="button"
                onClick={() => setManualInputActive(!manualInputActive)}
                className="font-sans text-[11px] font-bold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 cursor-pointer"
              >
                {manualInputActive 
                  ? (isRTL ? "⬅️ العودة لرفع ملف" : "⬅️ Back to Upload")
                  : (isRTL ? "📋 لصق خلايا إكسل يدوياً" : "📋 Paste Excel Rows Manually")
                }
              </button>
            </div>

            {manualInputActive ? (
              <div className="space-y-3">
                <p className="font-sans text-[11px] text-gray-500 leading-relaxed">
                  {isRTL 
                    ? "انسخ خلايا عمودي (الاسم، الجوال) من إكسل والصقها أدناه مباشرة. سيقوم النظام باستخراج الأرقام بذكاء:" 
                    : "Copy name & phone columns from Excel or sheets and paste them directly. Rows will be scanned instantly:"}
                </p>
                <textarea
                  value={manualRawText}
                  onChange={(e) => setManualRawText(e.target.value)}
                  placeholder={isRTL ? "أحمد\t01011112222\nمحمد\t01222223333" : "Ahmed\t01011112222\nMohamed\t01222223333"}
                  className="w-full min-h-[90px] rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-gray-900/60 p-3 font-mono text-[11px] text-gray-800 dark:text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleManualPasteParse}
                  disabled={!manualRawText.trim()}
                  className="w-full text-center rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-55 font-sans text-xs font-bold text-white py-2 cursor-pointer transition-all duration-150"
                >
                  ⚙️ {isRTL ? "تنفيذ وتحليل القائمة المدخلة" : "Execute & Parse Copied List"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Drag n drop File input button */}
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-200 dark:border-indigo-900/50 rounded-2xl bg-white dark:bg-gray-900/30 p-5 text-center transition hover:border-indigo-400 duration-200">
                  <Download className="h-7 w-7 text-indigo-500 mb-2 animate-bounce" />
                  <span className="font-sans text-xs font-bold text-gray-700 dark:text-gray-300">
                    {isRTL ? "اسحب وأفلت شيت الـ CSV هنا أو اضغط للتصفح" : "Drag and drop your spreadsheet CSV here"}
                  </span>
                  <span className="font-sans text-[10px] text-gray-400 mt-1 block">
                    {isRTL ? "ندعم ملفات CSV المفصولة بـ (,) أو (;) أو خلايا إكسل" : "Supports CSV separated by comma or semicolon"}
                  </span>
                  
                  <input
                    type="file"
                    accept=".csv, .txt"
                    onChange={handleFileChange}
                    className="hidden"
                    id="excel-csv-marketing-file-picker"
                  />
                  <label
                    htmlFor="excel-csv-marketing-file-picker"
                    className="mt-3.5 px-4 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-sans text-xs font-bold transition duration-150 cursor-pointer"
                  >
                    📂 {isRTL ? "اختيار الملف المصدري" : "Choose Source File"}
                  </label>
                </div>
              </div>
            )}

            {/* Error alerts */}
            {csvParseError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 text-xs text-rose-800 dark:text-rose-400 font-bold">
                ⚠️ {csvParseError}
              </div>
            )}

            {/* Preview loaded contacts */}
            {externalCustomers.length > 0 && (
              <div className="space-y-2 mt-2">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-xs font-bold text-emerald-800 dark:text-emerald-400">
                    ✅ {isRTL 
                      ? `تم استيراد ${externalCustomers.length} عميل خارجي بنجاح!` 
                      : `Successfully target-loaded ${externalCustomers.length} external leads!`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setExternalCustomers([]);
                      setExternalFileName('');
                      setManualRawText('');
                    }}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-500 hover:underline cursor-pointer"
                  >
                    ❌ {isRTL ? "حذف القائمة" : "Clear List"}
                  </button>
                </div>

                {externalFileName && (
                  <div className="font-sans text-[11px] text-gray-500 flex items-center gap-1.5 font-bold">
                    <span>📄 {isRTL ? "اسم الملف المستورد:" : "Source File name:"}</span>
                    <span className="text-gray-700 dark:text-zinc-300 font-mono">{externalFileName}</span>
                  </div>
                )}

                {/* Micro preview grid box */}
                <div className="max-h-[140px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-200 border border-gray-200/50 dark:border-zinc-800 rounded-xl bg-white dark:bg-gray-900/60 p-2.5 space-y-1.5">
                  {externalCustomers.map((lead, idx) => (
                    <div 
                      key={`lead-preview-${idx}`} 
                      className="flex items-center justify-between py-1 px-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-zinc-800/40 text-[11px] font-sans"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-[10px]">#{idx+1}</span>
                        <span className="text-gray-800 dark:text-zinc-200 font-bold">{lead.name}</span>
                      </div>
                      <span className="text-indigo-600 dark:text-indigo-400 font-mono font-medium">{lead.phone}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Webhook Test controls visually hidden from the UI as requested */}
        <form onSubmit={handleLaunchCampaign} className="space-y-4">

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-sans text-xs font-extrabold text-[#0c0f17] dark:text-white uppercase tracking-wider block">
                {isRTL ? "نص الرسالة الترويجية المخصصة:" : "Campaign Markdown Message Text:"}
              </label>
              <div className="text-[10px] text-gray-400 text-start flex items-center gap-1" dir="ltr">
                <span>Supports tag placeholders: {"{name}"} to auto-inject customer name</span>
              </div>
            </div>
            
            <textarea
              value={campaignMessage}
              onChange={(e) => setCampaignMessage(e.target.value)}
              placeholder={isRTL
                ? "اكتب هنا صيغة الرسالة التمويلية (مثال: أهلاً {name}، خصم خاص ٢٥٪ على العطور الفاخرة...)"
                : "Type message. Put {name} to auto-inject client names dynamically..."
              }
              className="w-full min-h-[110px] rounded-2xl border border-gray-200/80 bg-white/85 p-4 font-sans text-xs text-gray-800 outline-none transition-all duration-200 dark:border-gray-800/60 dark:bg-gray-900/60 dark:text-white placeholder-gray-400 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between flex-wrap gap-4 pt-2">
            <span className="font-sans text-xs text-gray-400">
              {isRTL ? "مستهدف حالياً:" : "Current Send list:"} <strong className="text-[#0c0f17] dark:text-white font-bold">
                {isExternalCampaignMode ? externalCustomers.length : filteredCustomers.length}
              </strong> {UI.customersLabel}
            </span>

            <button
              type="submit"
              disabled={
                (isExternalCampaignMode ? externalCustomers.length === 0 : filteredCustomers.length === 0) || 
                !campaignMessage.trim() || 
                isSendingCampaign
              }
              className="flex items-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-sans text-xs font-bold px-6 py-3 cursor-pointer shadow-md shadow-indigo-600/10 transition duration-150"
            >
              {isSendingCampaign ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{UI.sendingCampaign}</span>
                </>
              ) : (
                <>
                  <Send className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                  <span>{UI.launchCampBtn}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Campaign success alert callback container */}
        <AnimatePresence>
          {campaignSuccess && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-4 overflow-hidden"
            >
              <div className="rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/5 border border-emerald-500/20 p-4.5 text-xs text-emerald-800 dark:text-emerald-400 font-bold">
                {isRTL ? UI.campaignSuccessAr : UI.campaignSuccessEn}
              </div>
            </motion.div>
          )}
          {campaignError && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-4 overflow-hidden"
            >
              <div className="rounded-3xl border border-rose-200/80 bg-[#fffafb] p-5 dark:border-rose-950/40 dark:bg-rose-955/5 text-start space-y-4 shadow-sm">
                {/* Header message */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-rose-800 dark:text-rose-400 font-bold text-xs sm:text-sm">
                    <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
                    <span>
                      {isRTL 
                        ? `فشل اتصال الويب هوك أثناء إرسال الحملة: ${campaignError.includes("404") ? "تأكد من تنشيط مسار n8n" : campaignError}` 
                        : `Webhook connection failed during campaign launch: ${campaignError}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCampaignError(null)}
                    className="p-1 rounded-full text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/40 transition cursor-pointer shrink-0"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>

                {/* Arabic Active Workflow Checklist Card */}
                {isRTL ? (
                  <div className="rounded-2xl bg-amber-500/[0.03] border border-amber-500/20 p-4 space-y-3.5 font-sans">
                    <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-xs font-black uppercase tracking-wide">
                      <Zap className="h-4 w-4 text-amber-500 animate-pulse" />
                      <span>💡 دليل حل مشكلة الاتصال بعد تنشيط (Activate) مسار n8n:</span>
                    </div>

                    <div className="space-y-3.5 text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                      {/* Substep 1 */}
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0 mt-0.5">١</span>
                        <div>
                          <p className="font-bold text-[#0c0f17] dark:text-zinc-100">قم بإغلاق/تعطيل "وضع الاختبار التجريبي (Test Mode)" في هذه الصفحة:</p>
                          <p className="text-gray-500 dark:text-gray-400 text-[11px] mt-0.5">
                            بما أنك قمت بتفعيل (Activate) مسار العمل على n8n، فإن n8n سيستمع الآن فقط إلى الرابط الفعلي <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-[10px] font-mono">/webhook/</code>.
                            يرجى التأكد من أن <strong>مفتاح مجس وضع الاختبار التجريبي (الخيار البرتقالي المتردد في الأعلى) مغلق (OFF) تماماً</strong> لمنع توجيه طلباتك بشكل خاطئ إلى المسار الموقوف <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-[10px] font-mono">/webhook-test/</code> والذي يسبب الخطأ 404 الشهير.
                          </p>
                        </div>
                      </div>

                      {/* Substep 2 */}
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0 mt-0.5">٢</span>
                        <div>
                          <p className="font-bold text-[#0c0f17] dark:text-zinc-100">تأكد من تطابق كلمة المسار (Path) في n8n:</p>
                          <p className="text-gray-500 dark:text-gray-400 text-[11px] mt-0.5">
                            الرابط المستخدم بالتطبيق بشكل افتراضي ينتهي بـ <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-[10px] font-mono">datam</code>.
                            افتح عقدة الـ Webhook في n8n وتأكد من كتابة كلمة <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-[10px] font-mono">datam</code> بالضبط في مربع الـ <strong>Path</strong>.
                            أو ببساطة انسخ الرابط الفعلي بالكامل الذي تولده لك n8n وضعه في قسم <strong>الإعدادات</strong> في التطبيق وثبته (Save).
                          </p>
                        </div>
                      </div>

                      {/* Substep 3 */}
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0 mt-0.5">٣</span>
                        <div>
                          <p className="font-bold text-[#0c0f17] dark:text-zinc-100">جرب "فحص الاتصال الفوري" في لوحة الحالة:</p>
                          <p className="text-gray-500 dark:text-gray-400 text-[11px] mt-0.5">
                            في أعلى الصفحة الرئيسية، وفرنا لك شريط حالة ذكي يقوم بإرسال نبضة اختبارية فحصية، استخدمه فوراً للتأكد من زوال الحظر عن الـ Webhook الخاص بك، وعند تحوله للون الأخضر "نشط (عبر السيرفر)" تكون جاهزاً لإطلاق الحملة بأمان تام.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#fffcf5] border border-amber-500/20 p-4 space-y-3 font-sans">
                    <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-xs font-black uppercase tracking-wide">
                      <Zap className="h-4 w-4 text-amber-500 animate-pulse" />
                      <span>💡 Active Production-Mode n8n Webhook Troubleshooting Steps:</span>
                    </div>

                    <div className="space-y-3.5 text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                      <div className="flex items-start gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0 mt-0.5">1</span>
                        <div>
                          <p className="font-bold">Disable the "Webhook Event Test Mode" toggle in this tab:</p>
                          <p className="text-gray-500 dark:text-gray-400 text-[11px] mt-0.5">
                            Since you configured and Activated the n8n workflow, n8n now only listens on the production endpoint (<code className="font-mono text-[10px]">/webhook/</code>).
                            Make sure you keep the <strong>orange Test Mode toggle details turned OFF</strong> so that the app doesn't accidentally redirect your campaign payload to the deactivated <code className="font-mono text-[10px]">/webhook-test/</code> endpoint (which triggers 404 error).
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 text-[10px] font-black shrink-0 mt-0.5">2</span>
                        <div>
                          <p className="font-bold">Match your Webhook node Path inside n8n:</p>
                          <p className="text-gray-500 dark:text-gray-400 text-[11px] mt-0.5">
                            The app defaults to sending to the path slug `<code className="font-mono text-[10px]">datam</code>`. Inside your n8n workflow builder Webhook node, verify the <strong>Path</strong> value is set exactly to `<code className="font-mono text-[10px]">datam</code>`. Alternatively, copy n8n's exact URL of your choice and paste it under the CRM Settings tab.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Customer Purchases History & Orders Log Modal */}
      <AnimatePresence>
        {isCustomerProfileModalOpen && selectedCustomerProfile && (() => {
          const profile = selectedCustomerProfile;
          const successfulOrders = profile.ordersList ? profile.ordersList.filter((o: Order) => o.status !== 'cancelled') : [];
          const avgOrderValue = successfulOrders.length > 0 ? (profile.totalSpent / successfulOrders.length) : 0;
          
          // Filtered orders of the customer
          const filteredCustomerOrders = (profile.ordersList || []).filter((o: Order) => {
            const query = customerOrderSearch.toLowerCase();
            return (
              (o.id && String(o.id).toLowerCase().includes(query)) ||
              (o.product && String(o.product).toLowerCase().includes(query)) ||
              (o.province && String(o.province).toLowerCase().includes(query)) ||
              (o.status && String(o.status).toLowerCase().includes(query)) ||
              (o.price && String(o.price).includes(query))
            );
          });

          return (
            <div 
              className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-end p-0 sm:p-4 overflow-hidden text-start font-sans"
              dir={isRTL ? "rtl" : "ltr"}
              onClick={() => setIsCustomerProfileModalOpen(false)}
            >
              <motion.div 
                initial={{ opacity: 0, x: isRTL ? -120 : 120 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: isRTL ? -120 : 120 }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#0c0f17] text-gray-900 dark:text-zinc-100 h-full sm:h-[calc(100vh-2rem)] w-full max-w-2xl sm:rounded-3xl shadow-2xl border-0 sm:border border-gray-150 dark:border-zinc-805 overflow-hidden flex flex-col"
              >
                {/* Modal Header */}
                <div className="p-6 border-b border-gray-100 dark:border-zinc-800/60 flex items-center justify-between bg-slate-50/70 dark:bg-zinc-950/20 shrink-0">
                  <div className="flex items-center gap-4.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-600 text-white font-sans text-lg font-black shadow-lg shadow-indigo-500/20">
                      {profile.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-gray-900 dark:text-white capitalize flex items-center gap-2">
                        <span>{profile.name}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          profile.marketingTag === 'VIP' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400' :
                          profile.marketingTag === 'Loyal' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400' :
                          profile.marketingTag === 'Winback' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-450' :
                          profile.marketingTag === 'New' ? 'bg-blue-100 text-blue-850 dark:bg-blue-950/40 dark:text-blue-405' :
                          'bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-400'
                        }`}>
                          {profile.marketingTag === 'VIP' && (isRTL ? 'العميل المميز ⭐' : 'VIP ⭐')}
                          {profile.marketingTag === 'Loyal' && (isRTL ? 'عميل وفيّ 🤝' : 'Loyal 🤝')}
                          {profile.marketingTag === 'Winback' && (isRTL ? 'تنشيط الشراء 🔄' : 'Winback 🔄')}
                          {profile.marketingTag === 'New' && (isRTL ? 'عميل جديد 🌱' : 'New 🌱')}
                          {profile.marketingTag === 'Idle' && (isRTL ? 'عميل خامل 💤' : 'Idle 💤')}
                        </span>
                      </h3>
                      <p className="text-xs text-gray-400 dark:text-zinc-500 font-bold mt-0.5 flex items-center gap-1.5 font-mono">
                        <Phone className="h-3 w-3 text-indigo-500" />
                        <span>{profile.phone}</span>
                        <span className="text-gray-300 dark:text-zinc-800">|</span>
                        <MapPin className="h-3 w-3 text-indigo-500" />
                        <span>{profile.province || (isRTL ? "مجهول" : "Unknown")}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCustomerProfileModalOpen(false)}
                    className="p-2 hover:bg-gray-150 dark:hover:bg-zinc-800 rounded-xl text-gray-400 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Modal Body Scroll Container */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {/* Stats Bento Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* Total Spent */}
                    <div className="backdrop-blur-md p-4 rounded-2xl border border-gray-150 dark:border-zinc-800 bg-emerald-500/5 dark:bg-emerald-950/5 space-y-1">
                      <span className="block text-[9px] text-emerald-700 dark:text-emerald-450 font-black uppercase tracking-wider">
                        {isRTL ? "إجمالي المشتريات" : "Total Purchases"}
                      </span>
                      <span className="block text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
                        {profile.totalSpent?.toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                      </span>
                      <p className="text-[9px] text-gray-400 dark:text-zinc-550 font-bold">
                        {isRTL ? "من الطلبات الناجحة فقط" : "Successful orders value"}
                      </p>
                    </div>

                    {/* Total Orders */}
                    <div className="backdrop-blur-md p-4 rounded-2xl border border-gray-150 dark:border-zinc-800 bg-indigo-500/5 dark:bg-indigo-950/5 space-y-1">
                      <span className="block text-[9px] text-indigo-700 dark:text-indigo-400 font-black uppercase tracking-wider">
                        {isRTL ? "عدد الطلبيات الناجحة" : "Successful Orders"}
                      </span>
                      <span className="block text-base font-black text-indigo-600 dark:text-indigo-400 font-mono">
                        {successfulOrders.length} <span className="text-xs text-gray-400 dark:text-zinc-550 font-normal">/ {profile.ordersList?.length || 0}</span>
                      </span>
                      <p className="text-[9px] text-gray-400 dark:text-zinc-550 font-bold">
                        {isRTL ? `معدل النجاح: ${((successfulOrders.length / Math.max(1, profile.ordersList?.length || 1)) * 100).toFixed(0)}%` : `Rate: ${((successfulOrders.length / Math.max(1, profile.ordersList?.length || 1)) * 100).toFixed(0)}%`}
                      </p>
                    </div>

                    {/* Average Order Value */}
                    <div className="backdrop-blur-md p-4 rounded-2xl border border-gray-150 dark:border-zinc-800 bg-sky-500/5 dark:bg-sky-950/5 space-y-1">
                      <span className="block text-[9px] text-sky-700 dark:text-sky-450 font-black uppercase tracking-wider">
                        {isRTL ? "متوسط قيمة الطلب" : "Avg. Ticket Value"}
                      </span>
                      <span className="block text-base font-black text-sky-600 dark:text-sky-400 font-mono">
                        {Math.round(avgOrderValue).toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                      </span>
                      <p className="text-[9px] text-gray-400 dark:text-zinc-550 font-bold">
                        {isRTL ? "قيمة الطلب الواحد" : "Average per order net"}
                      </p>
                    </div>

                    {/* Top Requested Product */}
                    <div className="backdrop-blur-md p-4 rounded-2xl border border-gray-150 dark:border-zinc-800 bg-teal-500/5 dark:bg-teal-950/5 space-y-1">
                      <span className="block text-[9px] text-teal-700 dark:text-teal-450 font-black uppercase tracking-wider">
                        {isRTL ? "المنتج الأكثر طلباً" : "Most Desired Item"}
                      </span>
                      <span className="block text-xs font-black text-teal-600 dark:text-teal-400 truncate">
                        {profile.favoriteProduct || (isRTL ? "لا يوجد بيانات" : "N/A")}
                      </span>
                      <p className="text-[9px] text-gray-400 dark:text-zinc-550 font-bold">
                        {isRTL ? "الصنف ذو تكرار الطلب الأعلى" : "Top preferred SKU category"}
                      </p>
                    </div>
                  </div>

                  {/* Fast Contact Actions */}
                  <div className="bg-slate-50 dark:bg-zinc-900/30 p-4.5 rounded-2.5xl border border-gray-150 dark:border-zinc-800 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <span className="text-2xs uppercase tracking-wider font-extrabold text-gray-400">{isRTL ? "تواصل مباشر سريع" : "Direct Customer Actions"}</span>
                      <p className="text-xs font-black text-gray-800 dark:text-zinc-200">{isRTL ? "تسويق، مكالمات، وتتبع عبر واتساب" : "WhatsApp Messenger & Direct Dialing support"}</p>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {/* WhatsApp */}
                      <a 
                        href={`https://wa.me/${profile.phone.replace(/[^0-9]/g, '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="h-10 px-4 rounded-xl bg-[#25d366] hover:bg-[#20ba59] text-white text-xs font-black transition-all shadow-md shadow-emerald-500/10 flex items-center gap-2 cursor-pointer border-0"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>{isRTL ? "واتساب" : "WhatsApp"}</span>
                      </a>

                      {/* Direct Call */}
                      <a 
                        href={`tel:${profile.phone}`}
                        className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all shadow-md shadow-indigo-500/10 flex items-center gap-2 cursor-pointer border-0"
                      >
                        <Phone className="h-4 w-4" />
                        <span>{isRTL ? "اتصال هاتفى" : "Call"}</span>
                      </a>
                    </div>
                  </div>

                  {/* Customer Orders History List Container */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-black uppercase text-gray-950 dark:text-white tracking-wider flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-indigo-500" />
                          <span>{isRTL ? "سجل طلبات العميل بالتفصيل" : "Detailed Order Logs"}</span>
                        </h4>
                        <p className="text-[10px] text-gray-400 dark:text-zinc-550 font-bold mt-0.5">
                          {isRTL 
                            ? `يحتوي هذا الملف على قائمة الطلبات الكاملة (${profile.ordersList?.length || 0} طلب)`
                            : `Full list of order interactions & invoices (${profile.ordersList?.length || 0} orders)`
                          }
                        </p>
                      </div>

                      {/* Search order inside the customer details */}
                      <div className="relative max-w-xs w-full sm:w-64 shrink-0">
                        <Search className="absolute top-1/2 left-3 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 shrink-0" />
                        <input
                          type="text"
                          value={customerOrderSearch}
                          onChange={(e) => setCustomerOrderSearch(e.target.value)}
                          placeholder={isRTL ? "ابحث برقم الأوردر، الصنف أو السعر" : "Search by product, status or orderID..."}
                          className="w-full h-9 pl-9 pr-3 text-xs bg-gray-50 dark:bg-zinc-950 rounded-xl border border-gray-200 dark:border-zinc-800 placeholder-gray-400 dark:placeholder-zinc-650 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none transition-all font-sans"
                        />
                      </div>
                    </div>

                    {/* Historical Timeline / Table */}
                    {filteredCustomerOrders.length > 0 ? (
                      <div className="rounded-2xl border border-gray-150 dark:border-zinc-850 overflow-hidden divide-y divide-gray-100 dark:divide-zinc-800/60 bg-white dark:bg-[#111625] shadow-xs">
                        {filteredCustomerOrders.map((order: Order) => {
                          // Determine order status color and translation
                          let statusColor = 'bg-yellow-50 text-yellow-750 border-yellow-250 dark:bg-yellow-950/30 dark:text-yellow-400';
                          let statusLabelAr = 'جديد';
                          
                          if (order.status === 'confirmed') {
                            statusColor = 'bg-blue-50 text-blue-700 border-blue-250 dark:bg-blue-950/30 dark:text-blue-400';
                            statusLabelAr = 'مؤكد';
                          } else if (order.status === 'shipped') {
                            statusColor = 'bg-indigo-50 text-indigo-700 border-indigo-250 dark:bg-indigo-950/30 dark:text-indigo-400';
                            statusLabelAr = 'تم الشحن';
                          } else if (order.status === 'delivered') {
                            statusColor = 'bg-emerald-50 text-emerald-700 border-emerald-250 dark:bg-emerald-950/30 dark:text-emerald-400';
                            statusLabelAr = 'تم التوصيل';
                          } else if (order.status === 'cancelled') {
                            statusColor = 'bg-rose-50 text-rose-700 border-rose-250 dark:bg-rose-950/30 dark:text-rose-450';
                            statusLabelAr = 'ملغي';
                          } else if (order.status === 'returned') {
                            statusColor = 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/30 dark:text-amber-400';
                            statusLabelAr = 'مرتجع';
                          }

                          return (
                            <div 
                              key={order.id} 
                              className="p-4.5 hover:bg-slate-50/50 dark:hover:bg-zinc-900/30 transition-all duration-150 flex flex-col md:flex-row md:items-center justify-between gap-4 text-start"
                            >
                              <div className="space-y-1 md:flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-2xs font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg select-all border border-indigo-100 dark:border-indigo-900/30">
                                    #ORD-{order.id}
                                  </span>
                                  <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold font-mono">{order.date}</span>
                                </div>

                                <div className="text-xs font-bold text-gray-800 dark:text-zinc-250">
                                  {order.product}
                                </div>
                                
                                {(order as any).notes && (
                                  <p className="text-[10px] text-gray-405 dark:text-zinc-450 italic mt-1 bg-amber-500/5 p-2 rounded-xl border border-amber-500/10">
                                    <strong>{isRTL ? "ملاحظة: " : "Note: "}</strong>
                                    {(order as any).notes}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center justify-between md:justify-end gap-6.5">
                                {/* Profit Value / Ticket */}
                                <div className="text-right">
                                  <span className="block text-[10px] text-gray-400 dark:text-zinc-550 font-bold uppercase">{isRTL ? "قيمة الطلب" : "Price"}</span>
                                  <strong className="block text-xs font-bold text-slate-800 dark:text-white font-mono">
                                    {(order.total_price !== undefined && order.total_price !== null ? order.total_price : order.price)?.toLocaleString()} {isRTL ? "ج.م" : "EGP"}
                                  </strong>
                                </div>

                                {/* Status badge */}
                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black tracking-wide uppercase border ${statusColor}`}>
                                  {isRTL ? statusLabelAr : order.status}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-zinc-800 p-8 text-center text-gray-400 dark:text-gray-500 font-sans text-xs space-y-2">
                        <AlertCircle className="h-6 w-6 text-gray-300 dark:text-zinc-700 mx-auto animate-pulse" />
                        <div className="font-bold">{isRTL ? "لا يوجد أي أوردرات مطابقة في سجل هذا العميل" : "No orders match parameters for this client history."}</div>
                        {customerOrderSearch && (
                          <button
                            type="button"
                            onClick={() => setCustomerOrderSearch('')}
                            className="text-indigo-600 dark:text-indigo-400 font-black text-2xs uppercase hover:underline cursor-pointer border-0 bg-transparent"
                          >
                            {isRTL ? "مسح شروط البحث" : "Clear search query"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="p-5 border-t border-gray-100 dark:border-zinc-800/60 bg-slate-50/70 dark:bg-zinc-950/20 shrink-0 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCustomerProfileModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shadow transition-all cursor-pointer"
                  >
                    {isRTL ? "إغلاق السجل" : "Close Customer Log"}
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* PDF Report Preview Modal */}
      <AnimatePresence>
        {isPreviewModalOpen && (
          <div 
            id="print-preview-modal" 
            className="fixed inset-0 z-[999] bg-slate-900/75 backdrop-blur-md flex items-start justify-center p-4 overflow-y-auto text-start font-sans"
            dir={isRTL ? "rtl" : "ltr"}
          >
            <div className="bg-white text-gray-950 max-w-4xl w-full rounded-3xl shadow-2xl border border-gray-100 overflow-hidden mt-6 pb-8">
              
              {/* Top Actions head bar */}
              <div className="bg-slate-50 border-b border-gray-200 px-6 py-4 flex items-center justify-between no-print">
                <div className="flex items-center gap-2">
                  <span className="flex h-3.5 w-3.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    {isRTL ? "معاينة ملف التقرير قبل الطباعة" : "Verify PDF Page Before Print"}
                  </h3>
                </div>
                
                <div className="flex items-center gap-3">
                  {/* Confirm Print */}
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-500/10"
                  >
                    <FileText className="h-4 w-4" />
                    <span>{isRTL ? "تنفيذ الطباعة الآن" : "Confirm Print"}</span>
                  </button>

                  {/* Close */}
                  <button
                    type="button"
                    className="rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs px-4 py-2 cursor-pointer"
                    onClick={() => setIsPreviewModalOpen(false)}
                  >
                    {isRTL ? "إغلاق المعاينة" : "Close Review"}
                  </button>
                </div>
              </div>

              {/* Printable visual document layout sheet */}
              <div id="printable-preview-area" className="p-8 space-y-6 bg-white max-w-3xl mx-auto">
                {/* Stamp header */}
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
                  <div className="space-y-1">
                    <h1 className="text-2xl font-black text-slate-950 uppercase tracking-tight">
                      {isRTL ? "كشف مبيعات وتفاصيل العملاء المستهدفين" : "Customer Marketing Log Sheet"}
                    </h1>
                    <p className="text-xs text-slate-500 font-semibold italic">
                      {isRTL ? "تقرير الفلترة والتسويق الرقمي والمبيعات الفعالة" : "Target Leads & Audience Segments Report"}
                    </p>
                  </div>

                  <div className="text-right text-[11px] font-semibold text-slate-500 space-y-0.5">
                    <div>{isRTL ? "تاريخ توليد الملف:" : "Printed Date:"} {new Date().toLocaleDateString('ar-EG-u-nu-latn')}</div>
                    <div>{isRTL ? "العملاء المستهدفين:" : "Segment Size:"} <strong className="text-slate-900 font-bold">{filteredCustomers.length}</strong></div>
                  </div>
                </div>

                {/* Print descriptive summary boxes */}
                <div className="grid grid-cols-3 gap-4 border border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "عدد العملاء المختارين" : "Selected Segment size"}</span>
                    <span className="text-sm font-black text-slate-900">{filteredCustomers.length} {isRTL ? "عميل" : "Clients"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "متوسط المشتريات" : "Average segment ticket"}</span>
                    <span className="text-sm font-black text-slate-900">{segmentStats.avgSpent.toFixed(0)} {isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">{isRTL ? "العائد الكاش المتوقع" : "Segment Net Value"}</span>
                    <span className="text-sm font-black text-slate-900">{segmentStats.totalSegmentsValue.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</span>
                  </div>
                </div>

                {/* Document details table */}
                <table className="w-full text-start border-collapse text-slate-900 text-xs text-right">
                  <thead>
                    <tr className="border-b border-slate-400">
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "الاسم" : "Client"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "الجوال" : "Contact"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "المحافظة" : "Governorate"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "إجمالي المبيعات" : "Orders"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "مشتريات ناجحة" : "Total Cash"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "المنتج المفضل" : "Top Item"}</th>
                      <th className="py-2.5 text-right font-bold text-slate-950 text-xs">{isRTL ? "التصنيف" : "Class"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredCustomers.map(c => (
                      <tr key={c.id}>
                        <td className="py-2.5 font-bold text-slate-900 text-[11px]">{c.name}</td>
                        <td className="py-2.5 font-mono text-slate-600 text-[10px]">{c.phone}</td>
                        <td className="py-2.5 font-medium text-slate-700 text-[11px]">{c.province}</td>
                        <td className="py-2.5 text-slate-600 text-[11px]">{c.totalOrders}</td>
                        <td className="py-2.5 font-mono font-bold text-slate-900 text-[11px]">{c.totalSpent.toLocaleString()} {isRTL ? "ج.م" : "EGP"}</td>
                        <td className="py-2.5 font-medium text-slate-600 text-[10px]">{c.favoriteProduct}</td>
                        <td className="py-2.5 font-bold text-indigo-600 text-[10px] uppercase">{c.marketingTag}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Stamp footer */}
                <div className="flex items-center justify-between pt-12 text-[10px] text-slate-400 font-bold border-t border-slate-200">
                  <div>{isRTL ? "تم إنشاؤه من خلال إدارة لوحة التحكم الذكية" : "Generated automatically via SaaS OrdersHub Panel."}</div>
                  <div className="border-t border-slate-400 w-32 text-center pt-1.5">{isRTL ? "توقيع الأدمن" : "Authorized Signature"}</div>
                </div>
              </div>

            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Styled Print stylesheet exclusively targets printable window reports */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }
          aside, header, #sidebar-container, #sidebar-overlay, form, button, select, input, .framer-motion, style, .fixed {
            display: none !important;
          }
          main, body, html, #root {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          th, td {
            border: 1px solid #ddd !important;
            padding: 8px !important;
            font-size: 11px !important;
          }
          tr {
            page-break-inside: avoid !important;
          }
          /* Hide checkboxes on print */
          input[type="checkbox"], th:first-child, td:first-child {
            display: none !important;
          }
        }
      `}</style>

      {/* Reusable Shipping Invoice modal layout */}
      <ShippingInvoiceModal
        order={selectedInvoiceOrder}
        isOpen={isInvoiceOpen}
        onClose={() => {
          setSelectedInvoiceOrder(null);
          setIsInvoiceOpen(false);
        }}
        language={language}
        allOrders={orders}
      />

      {/* Comprehensive Shipping & Manifest Bill Export PDF Modal */}
      <PrintOrdersReportModal
        orders={filteredCustomerOrders}
        isOpen={isPrintOrdersReportOpen}
        onClose={() => setIsPrintOrdersReportOpen(false)}
        language={language}
      />

      {/* ADD / EDIT POTENTIAL CUSTOMER (LEAD) MODAL */}
      <AnimatePresence>
        {isLeadModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Modal Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLeadModalOpen(false)}
              className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm"
            />

            {/* Modal Body Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white dark:bg-[#111625] border border-gray-150 dark:border-zinc-800 shadow-2xl z-10 text-start"
            >
              {/* Header bar */}
              <div className="bg-slate-50 dark:bg-zinc-900/60 px-6 py-5 border-b border-gray-100 dark:border-zinc-800/80 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/45 text-emerald-600 dark:text-emerald-400">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider">
                      {editingLead 
                        ? (isRTL ? "تعديل بيانات عميل المحادثات" : "Edit Conversational Lead")
                        : (isRTL ? "إدراج عميل محادثة جديد للوحة واستهدافه" : "Add New Conversational Inquirer")
                      }
                    </h3>
                    <p className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold mt-0.5">
                      {isRTL ? "تخزين العميل محلياً لإعادة الاستهداف وإطلاق الحملات" : "Persist direct dialog logs and phone contact specs"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLeadModalOpen(false)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-650 hover:bg-slate-100 dark:hover:bg-zinc-800/60 cursor-pointer transition-colors"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Form content */}
              <form onSubmit={handleSaveLead} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Name */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                      {isRTL ? "اسم العميل المحتمل:" : "Customer Name *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      placeholder={isRTL ? "مثال: مريم الهاشمي" : "e.g. Mary Williams"}
                      className="w-full h-11 px-3.5 text-xs font-bold rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-950 dark:text-white outline-none focus:border-emerald-500 transition-all"
                    />
                  </div>

                  {/* Phone */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                      {isRTL ? "رقم الهاتف / الجوال:" : "Phone / Mobile *"}
                    </label>
                    <input
                      type="text"
                      required
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                      placeholder={isRTL ? "مثال: +966512345678" : "e.g. +96650000000"}
                      className="w-full h-11 px-3.5 text-xs font-bold rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white outline-none focus:border-emerald-500 transition-all font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Platform Source */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                      {isRTL ? "منصة الاستفسار المحادثة:" : "Conversation Channel Source"}
                    </label>
                    <select
                      value={leadSource}
                      onChange={(e: any) => setLeadSource(e.target.value)}
                      className="w-full h-11 px-3.5 text-xs font-bold rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white outline-none focus:border-emerald-500 transition-all"
                    >
                      <option value="WhatsApp">{isRTL ? "ثورة واتساب (WhatsApp)" : "WhatsApp direct log"}</option>
                      <option value="Messenger">{isRTL ? "فيسبوك مسنجر (Messenger)" : "Messenger chat"}</option>
                      <option value="Instagram">{isRTL ? "إنستقرام دايركت (Instagram)" : "Instagram Direct"}</option>
                      <option value="TikTok">{isRTL ? "منشورات تيك توك (TikTok)" : "TikTok Comments/DM"}</option>
                      <option value="Other">{isRTL ? "قناة أخرى (Other Channel)" : "Other Platforms"}</option>
                    </select>
                  </div>

                  {/* Targeted interested item */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                      {isRTL ? "المنتج المستهدف بالاستفسار:" : "Interested/Target Product"}
                    </label>
                    <input
                      type="text"
                      value={leadInterestedProduct}
                      onChange={(e) => setLeadInterestedProduct(e.target.value)}
                      placeholder={isRTL ? "مثال: عباية حرير مريحة" : "e.g. Silk Dress Collection"}
                      className="w-full h-11 px-3.5 text-xs font-bold rounded-xl border border-gray-200 dark:border-zinc-805 bg-white dark:bg-zinc-900 text-gray-955 dark:text-white outline-none focus:border-emerald-500 transition-all"
                    />
                  </div>
                </div>

                {/* Status selector */}
                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                    {isRTL ? "حالة الزبون من المحادثة:" : "Current Lead Status / Temperature"}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { val: 'contacted', en: 'Inquired', ar: 'تم الاتصال' },
                      { val: 'interested', en: 'Interested', ar: 'مهتم جداً' },
                      { val: 'followed_up', en: 'Follow-up', ar: 'متابع قيد الراتب' },
                      { val: 'not_interested', en: 'Rejected', ar: 'غير مهتم' }
                    ].map(statusOption => {
                      const optSelected = leadStatus === statusOption.val;
                      return (
                        <button
                          key={statusOption.val}
                          type="button"
                          onClick={() => setLeadStatus(statusOption.val as any)}
                          className={`py-2 px-1 text-center rounded-xl font-bold text-[10px] sm:text-xs transition-all border cursor-pointer select-none
                            ${optSelected 
                              ? 'bg-emerald-600 border-transparent text-white shadow shadow-emerald-600/10'
                              : 'bg-slate-50 dark:bg-zinc-900 border-gray-200/50 dark:border-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-slate-100'
                            }`}
                        >
                          {isRTL ? statusOption.ar : statusOption.en}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* notes */}
                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold text-[#0c0f17] dark:text-zinc-300 uppercase tracking-widest block">
                    {isRTL ? "ملاحظات وتفاصيل المحادثة والطلب:" : "Interaction Summary & Conversation Notes"}
                  </label>
                  <textarea
                    rows={3}
                    value={leadNotes}
                    onChange={(e) => setLeadNotes(e.target.value)}
                    placeholder={isRTL ? "سجل تفاصيل الاستفسار والاتفاق وماذا طلب العميل هنا..." : "Log key negotiation specifics..."}
                    className="w-full rounded-xl border border-gray-200 bg-white p-3 font-sans text-xs text-gray-800 outline-none transition-all dark:border-zinc-800 dark:bg-zinc-900 dark:text-white placeholder-gray-400 focus:border-emerald-500"
                  />
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-gray-100 dark:border-zinc-800/80 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsLeadModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 text-[11px] font-bold text-gray-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-all cursor-pointer"
                  >
                    {isRTL ? "إلغاء وإغلاق" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white text-[11px] font-bold shadow shadow-emerald-500/10 transition-all cursor-pointer"
                  >
                    {isRTL ? "حفظ وتخزين التفاصيل" : "Save Lead Info"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
});

export default CustomersView;
