import React, { useState, useMemo, useEffect } from 'react';
import { 
  Package, Plus, Edit3, Trash2, Search, SlidersHorizontal, 
  AlertCircle, ShoppingBag, Layers, Check, X, Coins,
  TrendingDown, TrendingUp, RefreshCw, FileSpreadsheet,
  History, ArrowDownRight, ArrowUpRight, Database, Copy, CheckCheck, Calendar,
  BarChart3, Percent, ChevronRight, Award, Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, Order } from '../types';
import { PRODUCTS_SQL_SCHEMA, MOVEMENTS_SQL_SCHEMA, INVENTORY_HISTORY_SQL_SCHEMA } from '../db/schema';
import InventoryReports from './InventoryReports';
import PrintProductReportModal from './PrintProductReportModal';
import EmptyState from './EmptyState';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie
} from 'recharts';

const getMoveTypeLabel = (type: string, textAr: string = '', isRTL: boolean) => {
  const lowerText = textAr.toLowerCase();
  
  if (type === 'addition' || type === 'new_product' || lowerText.includes('إضافة منتج') || lowerText.includes('منتج جديد') || lowerText.includes('تسجيل منتج')) {
    return isRTL ? 'تسجيل منتج جديد 🆕' : 'New Product Registered 🆕';
  }
  if (type === 'restock' || type === 'replenish' || lowerText.includes('توريد بضاعة') || lowerText.includes('توريد جديد')) {
    return isRTL ? 'توريد بضاعة جديدة 📥' : 'Inventory Restock 📥';
  }
  if (type === 'manual_add' || lowerText.includes('تعديل يدوي - إضافة') || lowerText.includes('إضافة للمخزن يدوياً')) {
    return isRTL ? 'إضافة مخزن يدوي ➕' : 'Manual Addition ➕';
  }
  if (type === 'manual_subtract' || lowerText.includes('تعديل يدوي - خصم')) {
    return isRTL ? 'تعديل بالخصم 📉' : 'Manual Subtraction 📉';
  }
  if (type === 'deduction' || type === 'sales_deduction' || lowerText.includes('خصم تلقائي') || lowerText.includes('خصم مبيعات')) {
    return isRTL ? 'خصم مبيعات 📉' : 'Sales Deduction 📉';
  }
  if (type === 'refund' || type === 'returns' || lowerText.includes('إعادة للمخزن') || lowerText.includes('مرتجع')) {
    return isRTL ? 'مرتجع مبيعات ↩️' : 'Sales Return ↩️';
  }
  if (type === 'reserved' || type === 'hold' || lowerText.includes('حجز مؤقت')) {
    return isRTL ? 'حجز معلق ⏳' : 'Reserved Hold ⏳';
  }
  
  switch (type) {
    case 'deduction':
      return isRTL ? 'خصم مبيعات 📉' : 'Sales Deduction 📉';
    case 'refund':
      return isRTL ? 'مرتجع مبيعات ↩️' : 'Sales Return ↩️';
    default:
      return isRTL ? 'حركة مخزنية ⚙️' : 'Stock Movement ⚙️';
  }
};

interface ProductsViewProps {
  language: 'ar' | 'en';
  orders: Order[];
  products: Product[];
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  manualMovements?: any[];
  onAddManualMovement?: (movement: any) => void;
}

const ProductsView = React.memo(function ProductsView({
  language,
  orders,
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  manualMovements = [],
  onAddManualMovement
}: ProductsViewProps) {
  const isRTL = language === 'ar';

  // State search and filters
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out' | 'sufficient'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'inventory' | 'reports'>('inventory');

  // States specifically for Inventory History filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);

  useEffect(() => {
    setHistoryPage(1);
  }, [historySearch, historyStartDate, historyEndDate]);

  // Quick Stock Adjustment Modal State
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustNote, setAdjustNote] = useState<string>('');

  // Restock Supply Modal State
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [restockProductId, setRestockProductId] = useState<string>('');
  const [restockQuantity, setRestockQuantity] = useState<number>(10);
  const [restockNoteText, setRestockNoteText] = useState<string>('');

  // Save Restock Supply
  const handleSaveRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProductId) return;
    const targetProd = products.find(p => p.id === restockProductId);
    if (!targetProd || restockQuantity <= 0) return;

    const oldStock = targetProd.stock;
    const newStock = oldStock + restockQuantity;

    onUpdateProduct({
      ...targetProd,
      stock: newStock
    });

    if (onAddManualMovement) {
      const defaultNoteAr = 'توريد بضاعة جديدة (زيادة مخزن)';
      const defaultNoteEn = 'New Stock Supply (Add replenishment)';
      const noteToSave = restockNoteText.trim() || (isRTL ? defaultNoteAr : defaultNoteEn);

      const manualMove = {
        id: `restock-supply-${Date.now()}`,
        productName: targetProd.name,
        sku: targetProd.sku,
        wholesalePrice: targetProd.wholesalePrice || 0,
        retailPrice: targetProd.price || 0,
        date: new Date().toLocaleString('ar-EG', { hour12: true }),
        rawDate: new Date().toISOString(),
        quantity: restockQuantity,
        type: 'refund' as const, // refund represents adding stock in this system
        textAr: `توريد بضاعة - إضافة للمخزن يدوياً (ملاحظة: ${noteToSave})`,
        textEn: `Inventory Restock - Stock added manually (Note: ${noteToSave})`,
        badgeColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20'
      };
      onAddManualMovement(manualMove);
    }

    setIsRestockModalOpen(false);
    setRestockProductId('');
    setRestockQuantity(10);
    setRestockNoteText('');
  };
  
  // Modals status
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [printingProductReport, setPrintingProductReport] = useState<Product | null>(null);

  // Form states for adding/editing
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formWholesalePrice, setFormWholesalePrice] = useState<number>(0);
  const [formRetailPrice, setFormRetailPrice] = useState<number>(0);
  const [formStock, setFormStock] = useState<number>(0);
  const [formMinStock, setFormMinStock] = useState<number>(10);
  const [formCategoryAr, setFormCategoryAr] = useState('عام');
  const [formCategoryEn, setFormCategoryEn] = useState('General');

  // Optional custom attributes: Sizes, Colors, Weights
  const [useSizes, setUseSizes] = useState(false);
  const [formSizes, setFormSizes] = useState('');
  const [useColors, setUseColors] = useState(false);
  const [formColors, setFormColors] = useState('');
  const [useWeight, setUseWeight] = useState(false);
  const [formWeight, setFormWeight] = useState('');

  // Categories list
  const categories = useMemo(() => {
    const list = new Set<string>();
    products.forEach(p => {
      list.add(isRTL ? p.categoryAr : p.categoryEn);
    });
    return Array.from(list);
  }, [products, isRTL]);

  // Statistics with Financial Profit calculations
  const stats = useMemo(() => {
    const totalItems = products.length;
    const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
    const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= p.minStock).length;
    const outOfStockCount = products.filter(p => p.stock === 0).length;
    
    // Financial calculations
    const totalWholesaleValue = products.reduce((acc, p) => {
      const wholesaleVal = p.wholesalePrice !== undefined ? p.wholesalePrice : Math.round(p.price * 0.7);
      return acc + (wholesaleVal * p.stock);
    }, 0);

    const totalRetailValue = products.reduce((acc, p) => {
      const retailVal = p.retailPrice !== undefined ? p.retailPrice : p.price;
      return acc + (retailVal * p.stock);
    }, 0);

    const totalExpectedProfit = totalRetailValue - totalWholesaleValue;
    
    return {
      totalItems,
      totalStock,
      lowStockCount,
      outOfStockCount,
      totalWholesaleValue,
      totalRetailValue,
      totalExpectedProfit
    };
  }, [products]);

  // Handle generating random SKU
  const handleAutoGenerateSku = () => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const prefix = formName ? formName.slice(0, 3).toUpperCase().replace(/\s/g, 'X') : 'PROD';
    setFormSku(`${prefix}-${randomNum}`);
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setFormName('');
    setFormSku('');
    setFormWholesalePrice(70);
    setFormRetailPrice(100);
    setFormStock(50);
    setFormMinStock(10);
    setFormCategoryAr('إلكترونيات');
    setFormCategoryEn('Electronics');
    // Reset variants
    setUseSizes(false);
    setFormSizes('');
    setUseColors(false);
    setFormColors('');
    setUseWeight(false);
    setFormWeight('');
    setIsAddModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormSku(p.sku);
    setFormWholesalePrice(p.wholesalePrice !== undefined ? p.wholesalePrice : Math.round(p.price * 0.7));
    setFormRetailPrice(p.retailPrice !== undefined ? p.retailPrice : p.price);
    setFormStock(p.stock);
    setFormMinStock(p.minStock);
    setFormCategoryAr(p.categoryAr || 'عام');
    setFormCategoryEn(p.categoryEn || 'General');
    // Load variants if present
    setUseSizes(!!p.sizes);
    setFormSizes(p.sizes || '');
    setUseColors(!!p.colors);
    setFormColors(p.colors || '');
    setUseWeight(!!p.weight);
    setFormWeight(p.weight || '');
  };

  // Save Add
  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    onAddProduct({
      name: formName,
      sku: formSku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
      price: Math.max(0, formRetailPrice),
      wholesalePrice: Math.max(0, formWholesalePrice),
      retailPrice: Math.max(0, formRetailPrice),
      stock: Math.max(0, formStock),
      minStock: Math.max(0, formMinStock),
      categoryAr: formCategoryAr,
      categoryEn: formCategoryEn,
      sizes: useSizes ? formSizes : undefined,
      colors: useColors ? formColors : undefined,
      weight: useWeight ? formWeight : undefined
    });
    setIsAddModalOpen(false);
  };

  // Save Edit
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !formName.trim()) return;

    const oldStock = editingProduct.stock;
    const newStock = Math.max(0, formStock);

    onUpdateProduct({
      ...editingProduct,
      name: formName,
      sku: formSku,
      price: Math.max(0, formRetailPrice),
      wholesalePrice: Math.max(0, formWholesalePrice),
      retailPrice: Math.max(0, formRetailPrice),
      stock: newStock,
      minStock: Math.max(0, formMinStock),
      categoryAr: formCategoryAr,
      categoryEn: formCategoryEn,
      sizes: useSizes ? formSizes : undefined,
      colors: useColors ? formColors : undefined,
      weight: useWeight ? formWeight : undefined
    });

    // If stock quantity was modified manually during edit, document a manual movement!
    if (newStock !== oldStock && onAddManualMovement) {
      const difference = Math.abs(newStock - oldStock);
      const isAddition = newStock > oldStock;

      const manualMove = {
        id: `manual-edit-${Date.now()}`,
        productName: formName,
        sku: formSku || editingProduct.sku,
        wholesalePrice: Math.max(0, formWholesalePrice),
        retailPrice: Math.max(0, formRetailPrice),
        date: new Date().toLocaleString('ar-EG', { hour12: true }),
        rawDate: new Date().toISOString(),
        quantity: difference,
        type: isAddition ? ('refund' as const) : ('deduction' as const),
        textAr: isAddition 
          ? `تعديل يدوي - إضافة كمية للمخزن (ملاحظة: تعديل رصيد السلعة من ${oldStock} إلى ${newStock})`
          : `تعديل يدوي - خصم من المخزن (ملاحظة: تعديل رصيد السلعة من ${oldStock} إلى ${newStock})`,
        textEn: isAddition
          ? `Manual Adjust - Stock added (Note: modified balance from ${oldStock} to ${newStock})`
          : `Manual Adjust - Stock subtracted (Note: modified balance from ${oldStock} to ${newStock})`,
        badgeColor: isAddition 
          ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' 
          : 'text-rose-600 bg-rose-50 dark:bg-rose-955/20'
      };
      onAddManualMovement(manualMove);
    }

    setEditingProduct(null);
  };

  // Save Adjustments
  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct || adjustQty <= 0) return;

    const oldStock = adjustingProduct.stock;
    const isAddition = adjustType === 'add';
    const newStock = isAddition ? (oldStock + adjustQty) : Math.max(0, oldStock - adjustQty);

    onUpdateProduct({
      ...adjustingProduct,
      stock: newStock
    });

    if (onAddManualMovement) {
      const defaultNoteAr = isAddition ? 'زيادة كمية المخزون يدوياً' : 'تالف / خصم كمية المخزون يدوياً';
      const defaultNoteEn = isAddition ? 'Manual quantity addition' : 'Manual reduction / Spoiled stock';
      const noteToSave = adjustNote.trim() || (isRTL ? defaultNoteAr : defaultNoteEn);

      const manualMove = {
        id: `manual-adjust-${Date.now()}`,
        productName: adjustingProduct.name,
        sku: adjustingProduct.sku,
        wholesalePrice: adjustingProduct.wholesalePrice || 0,
        retailPrice: adjustingProduct.price || 0,
        date: new Date().toLocaleString('ar-EG', { hour12: true }),
        rawDate: new Date().toISOString(),
        quantity: adjustQty,
        type: isAddition ? ('refund' as const) : ('deduction' as const),
        textAr: `تعديل يدوي - ${isAddition ? 'إضافة للمخزن' : 'خصم من المخزن'} (${noteToSave})`,
        textEn: `Manual Adjust - ${isAddition ? 'Addition' : 'Deduction'} (${noteToSave})`,
        badgeColor: isAddition 
          ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' 
          : 'text-rose-605 bg-rose-50 dark:bg-rose-955/20'
      };
      onAddManualMovement(manualMove);
    }

    setAdjustingProduct(null);
    setAdjustQty(1);
    setAdjustNote('');
  };

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      // 1. Search Query
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);

      // 2. Stock levels
      let matchesStock = true;
      if (stockFilter === 'low') {
        matchesStock = p.stock > 0 && p.stock <= p.minStock;
      } else if (stockFilter === 'out') {
        matchesStock = p.stock === 0;
      } else if (stockFilter === 'sufficient') {
        matchesStock = p.stock > p.minStock;
      }

      // 3. Category Filter
      let matchesCategory = true;
      if (categoryFilter !== 'all') {
        const cat = isRTL ? p.categoryAr : p.categoryEn;
        matchesCategory = cat === categoryFilter;
      }

      return matchesSearch && matchesStock && matchesCategory;
    });
  }, [products, search, stockFilter, categoryFilter, isRTL]);

  // Derived Dynamic Inventory Movements Log
  const inventoryMovements = useMemo(() => {
    const list: any[] = [];
    orders.forEach(order => {
      const quantity = order.quantity || 1;
      const matchedProd = products.find(p => 
        p.name.trim().toLowerCase() === (order.product || '').trim().toLowerCase()
      );

      if (order.product) {
        let textAr = '';
        let textEn = '';
        let type: 'deduction' | 'refund' | 'reserved' = 'reserved';
        let badgeColor = '';

        if (order.status === 'shipped' || order.status === 'delivered') {
          type = 'deduction';
          textAr = `خصم تلقائي - طلب شحن العميل (${order.customerName})`;
          textEn = `Auto-deducted - Client Order dispatched (${order.customerName})`;
          badgeColor = 'text-rose-600 bg-rose-50 dark:bg-rose-950/20';
        } else if (order.status === 'returned' || order.status === 'cancelled') {
          type = 'refund';
          textAr = `إعادة للمخزن - طلب مرتجع/ملغي من (${order.customerName})`;
          textEn = `Stock Refunded - Cancelled/Returned from (${order.customerName})`;
          badgeColor = 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20';
        } else {
          type = 'reserved';
          textAr = `حجز مؤقت - بانتظار الشحن للعميل (${order.customerName})`;
          textEn = `Soft Reserved - Awaiting shipment for (${order.customerName})`;
          badgeColor = 'text-amber-500 bg-amber-50 dark:bg-amber-955/15';
        }

        list.push({
          id: `move-${order.id}`,
          orderId: order.id,
          customerName: order.customerName,
          productName: order.product,
          sku: matchedProd ? matchedProd.sku : 'N/A',
          wholesalePrice: matchedProd ? (matchedProd.wholesalePrice || Math.round(matchedProd.price * 0.7)) : 0,
          retailPrice: order.price || (matchedProd ? matchedProd.price : 0),
          date: order.date || '—',
          rawDate: order.rawDate || order.date || '',
          quantity,
          type,
          textAr,
          textEn,
          badgeColor,
          orderStatus: order.status
        });
      }
    });

    // Merge manual stock adjustments
    manualMovements.forEach(move => {
      list.push({
        id: move.id,
        orderId: 'MANUAL',
        customerName: isRTL ? 'تعديل يدوي للمخزون' : 'Manual Change',
        productName: move.productName,
        sku: move.sku || 'N/A',
        wholesalePrice: move.wholesalePrice || 0,
        retailPrice: move.retailPrice || 0,
        date: move.date || '—',
        rawDate: move.rawDate || '',
        quantity: move.quantity,
        type: move.type,
        textAr: move.textAr,
        textEn: move.textEn,
        badgeColor: move.badgeColor
      });
    });

    // Sort chronologically using raw timestamp if available, falling back to local strings compare
    return list.sort((a, b) => {
      const timeA = a.rawDate ? new Date(a.rawDate).getTime() : 0;
      const timeB = b.rawDate ? new Date(b.rawDate).getTime() : 0;
      if (timeA && timeB) {
        return timeB - timeA;
      }
      return b.date.localeCompare(a.date);
    });
  }, [orders, products, manualMovements, isRTL]);

  // Filtered movements for History Log
  const filteredInventoryMovements = useMemo(() => {
    return inventoryMovements.filter(move => {
      // 1. Search Query (matches product name or SKU code)
      const q = historySearch.trim().toLowerCase();
      const matchesSearch = !q || 
        (move.productName && move.productName.toLowerCase().includes(q)) ||
        (move.sku && move.sku.toLowerCase().includes(q));

      // 2. Date Range Filter (compares standard dates format)
      let matchesStartDate = true;
      if (historyStartDate) {
        const moveDate = move.date ? move.date.substring(0, 10) : '';
        matchesStartDate = moveDate >= historyStartDate;
      }

      let matchesEndDate = true;
      if (historyEndDate) {
        const moveDate = move.date ? move.date.substring(0, 10) : '';
        matchesEndDate = moveDate <= historyEndDate;
      }

      return matchesSearch && matchesStartDate && matchesEndDate;
    });
  }, [inventoryMovements, historySearch, historyStartDate, historyEndDate]);

  // Pagination for Inventory Logs - 20 records per page
  const paginatedInventoryMovements = useMemo(() => {
    const startIndex = (historyPage - 1) * 20;
    return filteredInventoryMovements.slice(startIndex, startIndex + 20);
  }, [filteredInventoryMovements, historyPage]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredInventoryMovements.length / 20));

  // Exporter of history to a clean UTF-8 CSV
  const exportHistoryToCSV = () => {
    // Columns headers
    const headers = isRTL 
      ? ['التاريخ', 'اسم المنتج', 'رمز SKU', 'نوع الحركة', 'الكمية', 'التأثير', 'سعر البيع المعتمد (جنيه)', 'قيمة المبيعات الكلية', 'الهامش الربحي المعاملة (جنيه)']
      : ['Date', 'Product Name', 'SKU', 'Movement Type', 'Quantity', 'Effect', 'Selling Price (EGP)', 'Total Sales Value', 'Earned Margin (EGP)'];

    const rows = filteredInventoryMovements.map(move => {
      const movementProfit = (move.retailPrice - move.wholesalePrice) * move.quantity;
      const typeText = move.type === 'deduction' 
        ? (isRTL ? 'خصم مبيعات' : 'Sales Deduction') 
        : move.type === 'refund' 
          ? (isRTL ? 'إرجاع مخزن' : 'Stock Refund') 
          : (isRTL ? 'حجز مؤقت' : 'Soft Reserved');
      
      const qtySign = move.type === 'deduction' ? `-${move.quantity}` : move.type === 'refund' ? `+${move.quantity}` : `~${move.quantity}`;
      const effectText = isRTL ? move.textAr : move.textEn;

      return [
        move.date,
        // Remove commas and double-quotes to ensure perfect CSV alignment
        move.productName ? `"${move.productName.replace(/"/g, '""')}"` : '""',
        move.sku ? `"${move.sku.replace(/"/g, '""')}"` : '""',
        `"${typeText}"`,
        `"${qtySign}"`,
        effectText ? `"${effectText.replace(/"/g, '""')}"` : '""',
        move.retailPrice,
        (move.retailPrice * move.quantity),
        move.type === 'deduction' ? movementProfit : move.type === 'refund' ? 0 : movementProfit
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.join(','))
    ].join('\n');

    // Add UTF-8 BOM so Excel opens Arabic correctly
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `inventory_history_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Report data: Stock distribution by Category
  const categoryChartData = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    products.forEach(p => {
      const cat = isRTL ? (p.categoryAr || 'عام') : (p.categoryEn || 'General');
      categoryTotals[cat] = (categoryTotals[cat] || 0) + p.stock;
    });
    return Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value }))
      .filter(item => item.value >= 0);
  }, [products, isRTL]);

  // Report data: Sales and movement stats per product
  const productMovementsData = useMemo(() => {
    return products.map(p => {
      const productOrders = orders.filter(o => 
        o.product && o.product.trim().toLowerCase() === p.name.trim().toLowerCase()
      );
      
      const soldQty = productOrders
        .filter(o => o.status === 'shipped' || o.status === 'delivered')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);

      const refundedQty = productOrders
        .filter(o => o.status === 'returned' || o.status === 'cancelled')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);

      const reservedQty = productOrders
        .filter(o => o.status !== 'shipped' && o.status !== 'delivered' && o.status !== 'returned' && o.status !== 'cancelled')
        .reduce((sum, o) => sum + (o.quantity || 1), 0);
        
      const currentStock = p.stock;
      const totalUnitsHandled = currentStock + soldQty;
      const turnoverRate = totalUnitsHandled > 0 ? Math.round((soldQty / totalUnitsHandled) * 100) : 0;

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: isRTL ? p.categoryAr : p.categoryEn,
        stock: currentStock,
        sold: soldQty,
        refunded: refundedQty,
        reserved: reservedQty,
        turnoverRate
      };
    }).sort((a, b) => b.turnoverRate - a.turnoverRate);
  }, [products, orders, isRTL]);

  const reportsFilteredProductsData = useMemo(() => {
    return productMovementsData.filter(p => {
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      
      let matchesCategory = true;
      if (categoryFilter !== 'all') {
        matchesCategory = p.category === categoryFilter;
      }
      return matchesSearch && matchesCategory;
    });
  }, [productMovementsData, search, categoryFilter]);

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#14b8a6', '#f97316'];

  // Helper trigger copy to clipboard
  const handleCopyCode = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Database Schema Templates
  const SQL_SCHEMA = `\n${PRODUCTS_SQL_SCHEMA}\n\n${MOVEMENTS_SQL_SCHEMA}\n\n${INVENTORY_HISTORY_SQL_SCHEMA}\n\n-- إيقاف جدار الأمان (RLS)\nALTER TABLE products DISABLE ROW LEVEL SECURITY;\nALTER TABLE manual_movements DISABLE ROW LEVEL SECURITY;\nALTER TABLE inventory_history DISABLE ROW LEVEL SECURITY;`;

  const TYPESCRIPT_DECLARATION = `\nexport interface Product {\n  id: string;\n  name: string;\n  sku: string;\n  price: number;           // التوافق والرجوع للفردي\n  wholesalePrice: number;  // السعر جملة\n  retailPrice: number;     // السعر قطاعي\n  stock: number;\n  minStock: number;\n  categoryAr: string;\n  categoryEn: string;\n  image?: string;\n}`;

  // Labels Object
  const UI = {
    title: isRTL ? 'إدارة المنتجات والمستودع والربحية' : 'Products, Inventory & Profitability',
    subtitle: isRTL ? 'مراقب النواقص، جرد المستودعات، وهوامش الأرباح التلقائية التفاعلية' : 'Stocks control, automated markup profit margins and smart inventory logistics',
    addProduct: isRTL ? 'إضافة منتج جديد' : 'Register Product',
    
    // Stats Label
    statTotalProd: isRTL ? 'المنتجات المسجلة' : 'Registered Items',
    statTotalStock: isRTL ? 'إجمالي قطع المخزن' : 'Total Items In Warehouse',
    statLowStock: isRTL ? 'منتجات شارفت على النفاذ' : 'Low Stock Watch list',
    statOutOfStock: isRTL ? 'سلع نفذت بالكامل' : 'Out Of Stock Items',
    units: isRTL ? 'منتج' : 'items',
    pieces: isRTL ? 'قطعة' : 'pcs',

    // Financial Cards
    finSectionTitle: isRTL ? '📊 التحليلات المالية التلقائية للمخزون' : '📊 Automated Inventory Financial Valuation',
    finTotalWholesale: isRTL ? 'القيمة الإجمالية بسعر الجملة' : 'Total Inventory Cost (Wholesale)',
    finTotalRetail: isRTL ? 'القيمة الكلية المتوقعة بسعر القطاعي' : 'Expected Sale Income (Retail)',
    finTotalProfit: isRTL ? 'الأرباح الكلية المركبة المتوقعة' : 'Projected Compound Profit Returns',
    egp: isRTL ? 'ج.م' : 'EGP',

    // Filters
    searchPlaceholder: isRTL ? 'ابحث باسم المنتج أو الـ SKU...' : 'Search product title or code SKU...',
    stockAll: isRTL ? 'جميع المنتجات' : 'All Catalog',
    stockLow: isRTL ? 'المخزون المنخفض ⚠️' : 'Low Stock Alert ⚠️',
    stockOut: isRTL ? 'غير متوفر ❌' : 'Out Of Stock ❌',
    stockSufficient: isRTL ? 'متوفر بكثرة ✅' : 'Fully Available ✅',
    categoryLabel: isRTL ? 'التصنيف' : 'Category',
    allCategories: isRTL ? 'جميع الأقسام' : 'All Departments',

    // Table view
    thProduct: isRTL ? 'المنتج والقسم' : 'Product & Category',
    thSku: isRTL ? 'رمز الـ SKU' : 'SKU Code',
    thWholesale: isRTL ? 'سعر الجملة' : 'Wholesale Cost',
    thRetail: isRTL ? 'سعر القطاعي' : 'Retail Price',
    thProfit: isRTL ? 'صافي ربح القطعة' : 'Unit Profit',
    thStock: isRTL ? 'المخزون الحالي' : 'Stock Quantity',
    thStatus: isRTL ? 'الحالة اللوجستية' : 'Warehouse Status',
    thActions: isRTL ? 'إجراءات' : 'Control Actions',

    statusInStock: isRTL ? 'متوفر بكثرة' : 'In Stock',
    statusLowStock: isRTL ? 'مخزون حرج' : 'Low Inventory',
    statusOut: isRTL ? 'غير متوفر' : 'Out of Stock',

    // Movements Table
    historyTitle: isRTL ? '📋 سجل حركات المستودع (سجل التغييرات)' : '📋 Warehouse Movements Log (Inventory History)',
    historySubtitle: isRTL ? 'تتبع فوري ومفصل للخصم الآلي للسلع فور تحول حالات الطلبات للعملاء' : 'Live state auditing tracking how orders dynamically impact product stock levels',
    thMoveDate: isRTL ? 'التاريخ' : 'Movement Date',
    thMoveDesc: isRTL ? 'الحركة ونوع المعاملة' : 'Movement Description',
    thMoveQty: isRTL ? 'التغيير بالكمية' : 'Stock Alteration',
    thMoveVal: isRTL ? 'القيمة المالية' : 'Valuation',
    moveDeduction: isRTL ? 'خصم مبيعات' : 'Deduction',
    moveRefund: isRTL ? 'مرتجع / إرجاع' : 'Returned Refund',
    moveReserved: isRTL ? 'حجز معلق' : 'Reserved Hold',
    historyNoData: isRTL ? 'لا يوجد حركات مخزنية مسجلة على هذا المستودع بعد' : 'No stocks events recorded on this catalog yet.',

    // Modals
    addTitle: isRTL ? '📦 تسجيل منتج جديد بالمستودع' : '📦 Register New Warehouse Product',
    editTitle: isRTL ? '📝 تعديل بيانات المخزون والمنتج' : '📝 Modify Product & Stocks',
    deleteTitle: isRTL ? '⚠️ تأكيد مسح المنتج نهائياً' : '⚠️ Confirm Product Removal',
    deleteConfirmMsg: isRTL ? 'هل أنت متأكد من رغبتك في حذف هذا المنتج من المستودع؟ لن يتم حذف الطلبات المرتبطة به ولكن لن تتمكن من ربط بضائع جديدة.' : 'Are you sure you want to delete this product from warehouse catalog? Tied orders won\'t be affected.',

    // Fields
    name: isRTL ? 'اسم المنتج (يظهر بالفواتير)' : 'Product Label',
    sku: isRTL ? 'كود المخزن SKU' : 'SKU Catalog Code',
    stock: isRTL ? 'الكمية الحالية بالمخزن' : 'Current Warehouse Stock',
    minStock: isRTL ? 'الحد الأدنى لتنبيه النواقص' : 'Minimum Stock Threshold Alert',
    catAr: isRTL ? 'القسم باللغة العربية' : 'Arabic Category Name',
    catEn: isRTL ? 'القسم باللغة الإنجليزية' : 'English Category Name',
    autoGen: isRTL ? 'توليد تلقائي' : 'Auto Generate',
    cancel: isRTL ? 'تراجع' : 'Cancel',
    save: isRTL ? 'حفظ البيانات' : 'Save Details',
    delete: isRTL ? 'نعم، احذف المنتج' : 'Yes, Delete Product',
    noProducts: isRTL ? 'لا يوجد منتجات تطابق خيارات التصفية الحالية' : 'No products matched parameters.',
    
    // Schema Trigger
    viewSchema: isRTL ? '💾 عرض كود الاسكيما لقاعدة البيانات' : '💾 View Database Schema Script',
    schemaModalTitle: isRTL ? '🛡️ مخطط اسكيما وجداول المخزون والمنتجات' : '🛡️ Storage Database Schema Specs',
    schemaModalDesc: isRTL ? 'استخدم الأكواد البرمجية التالية لتهيئة جداول المنتجات وسجل الحركات المخزنية على خادمك الخاص (Supabase / Postgres / Firebase)' : 'Copy these structural scripts to bootstrap products and stock telemetry on your own cloud database server.',
    copied: isRTL ? 'تم النسخ بنجاح !' : 'Copied successfully !',
    copyBtn: isRTL ? 'نسخ الكود' : 'Copy Code',
    pricingDetail: isRTL ? 'تفاصيل المشتريات والبيع والربح الهامشي المتوقع' : 'Configure procurement costs and retail price structure'
  };

  // Form Real-time Margin Calculation Helper
  const currentMargin = formRetailPrice - formWholesalePrice;
  const currentMarginPercent = formWholesalePrice > 0 ? ((currentMargin / formWholesalePrice) * 100).toFixed(1) : '0.0';

  return (
    <div className={`space-y-6 ${isRTL ? 'rtl' : 'ltr'}`} style={{ direction: isRTL ? 'rtl' : 'ltr' }}>
      
      {/* Top Welcome Title Grid */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between text-start">
        <div>
          <h1 className="font-sans text-xl font-black text-gray-900 dark:text-white flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400">
              <Package className="h-5 w-5" />
            </span>
            {UI.title}
          </h1>
          <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500 font-medium">
            {UI.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Aesthetic Tab Navigation with Pill Effects */}
          <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-zinc-900 p-1.5 rounded-2xl border border-indigo-50 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition duration-150 cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-white dark:bg-zinc-950 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>{isRTL ? 'جدول المخزون' : 'Inventory Table'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition duration-150 cursor-pointer bg-gradient-to-r ${
                activeTab === 'reports'
                  ? 'bg-white dark:bg-zinc-950 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{isRTL ? 'تقارير المخزون 📊' : 'Reports & Charts 📊'}</span>
            </button>
          </div>

          {/* Trigger to restock existing product */}
          <button
            onClick={() => {
              setIsRestockModalOpen(true);
              setRestockProductId(products[0]?.id || '');
              setRestockQuantity(10);
              setRestockNoteText('');
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-750 px-5 py-3.5 font-sans text-xs font-bold text-white shadow-lg shadow-indigo-500/10 transition duration-150 cursor-pointer active:scale-95"
            title={isRTL ? 'إدخال / توريد كمية جديدة للمخزن' : 'Restock / Add New Quantity'}
          >
            <ArrowUpRight className="h-4.5 w-4.5 stroke-[2.5]" />
            <span>{isRTL ? 'توريد بضاعة جديدة 📥' : 'Restock Product 📥'}</span>
          </button>

          {/* Trigger to add new product */}
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-green-600 px-5 py-3.5 font-sans text-xs font-bold text-white shadow-lg shadow-green-500/20 hover:bg-green-700 transition duration-150 cursor-pointer active:scale-95"
            title={UI.addProduct}
          >
            <Plus className="h-4.5 w-4.5 stroke-[2.5]" />
            <span>{UI.addProduct}</span>
          </button>
        </div>
      </div>

      {/* Financial Valuation Section and Stats - calculated from Wholesale vs Retail */}
      <div className="text-start space-y-3.5">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-amber-500" />
          <h2 className="font-sans text-xs font-black text-gray-500 dark:text-zinc-400 uppercase tracking-wider">{UI.finSectionTitle}</h2>
        </div>
        
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Wholesale buying value card */}
          <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-805/40 hover:shadow-md transition">
            <div className="absolute top-0 right-0 h-24 w-24 bg-gradient-to-br from-indigo-500/5 to-transparent rounded-bl-full pointer-events-none" />
            <span className="block font-sans text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wide">{UI.finTotalWholesale}</span>
            <span className="font-mono text-xl font-black text-slate-800 dark:text-zinc-205 mt-2 block">
              {stats.totalWholesaleValue.toLocaleString()} <span className="text-[11px] font-normal text-gray-400">{UI.egp}</span>
            </span>
            <div className="mt-2.5 flex items-center gap-1 text-[10px] font-medium text-indigo-500">
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span>{isRTL ? 'قيمة شراء السلع متوفرة حالياً' : 'Current asset capital cost'}</span>
            </div>
          </div>

          {/* Retail potential selling income value card */}
          <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-805/40 hover:shadow-md transition">
            <div className="absolute top-0 right-0 h-24 w-24 bg-gradient-to-br from-cyan-500/5 to-transparent rounded-bl-full pointer-events-none" />
            <span className="block font-sans text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wide">{UI.finTotalRetail}</span>
            <span className="font-mono text-xl font-black text-indigo-600 dark:text-indigo-400 mt-2 block">
              {stats.totalRetailValue.toLocaleString()} <span className="text-[11px] font-normal text-gray-400">{UI.egp}</span>
            </span>
            <div className="mt-2.5 flex items-center gap-1 text-[10px] font-medium text-emerald-500">
              <TrendingUp className="h-3 w-3" />
              <span>{isRTL ? 'إجمالي المداخيل السوقية المرتقبة' : 'Compound maximum sales income'}</span>
            </div>
          </div>

          {/* Net expected profit returns card (Retail minus Wholesale) */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 to-emerald-100/30 dark:from-emerald-950/15 dark:to-zinc-950/10 p-5 shadow-sm border border-emerald-110/60 dark:border-emerald-950/30 hover:shadow-md transition">
            <div className="absolute top-0 right-0 h-24 w-24 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-bl-full pointer-events-none" />
            <span className="block font-sans text-[11px] font-bold text-emerald-650 dark:text-emerald-400 uppercase tracking-wide">{UI.finTotalProfit}</span>
            <span className="font-mono text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2 block">
              +{stats.totalExpectedProfit.toLocaleString()} <span className="text-[12px] font-black text-emerald-500">{UI.egp}</span>
            </span>
            <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-emerald-750 dark:text-emerald-400">
              <Coins className="h-3.5 w-3.5 stroke-[2]" />
              <span>({isRTL ? 'الربح المحتسب تلقائياً' : 'Markup margins calculated automatically'})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Warehouse Logistics Statistics Bento Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        
        {/* Total catalog items */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-805/40 text-start flex items-center gap-4 hover:shadow-md transition duration-200">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <Package className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[11px] font-bold text-gray-400 uppercase tracking-wide">{UI.statTotalProd}</span>
            <span className="font-sans text-lg font-black text-gray-900 dark:text-white mt-0.5 block">
              {stats.totalItems} <span className="text-xs font-normal text-gray-400">{UI.units}</span>
            </span>
          </div>
        </div>

        {/* Total physical stock in warehouse */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-indigo-100 dark:border-zinc-805/40 text-start flex items-center gap-4 hover:shadow-md transition duration-200">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-550/10 text-emerald-600 dark:text-emerald-450">
            <Layers className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[11px] font-bold text-gray-400 uppercase tracking-wide">{UI.statTotalStock}</span>
            <span className="font-sans text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {stats.totalStock} <span className="text-xs font-normal text-gray-400">{UI.pieces}</span>
            </span>
          </div>
        </div>

        {/* Low Stock Watch alerts */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-amber-100 dark:border-amber-955/20 text-start flex items-center gap-4 hover:shadow-md transition duration-200">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stats.lowStockCount > 0 ? 'bg-amber-100 text-amber-600 animate-pulse' : 'bg-gray-50 dark:bg-zinc-900 text-gray-400'}`}>
            <AlertCircle className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[11px] font-bold text-gray-400 uppercase tracking-wide">{UI.statLowStock}</span>
            <span className={`font-sans text-lg font-black mt-0.5 block ${stats.lowStockCount > 0 ? 'text-amber-550' : 'text-gray-900 dark:text-white'}`}>
              {stats.lowStockCount} <span className="text-xs font-normal text-gray-400">{UI.units}</span>
            </span>
          </div>
        </div>

        {/* Absolute Dead empty inventory alerts */}
        <div className="rounded-3xl bg-white dark:bg-[#111625] p-5 shadow-sm border border-rose-100 dark:border-rose-955/20 text-start flex items-center gap-4 hover:shadow-md transition duration-200">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stats.outOfStockCount > 0 ? 'bg-rose-50 dark:bg-rose-955/20 text-rose-600 animate-bounce' : 'bg-gray-50 dark:bg-zinc-900 text-gray-400'}`}>
            <ShoppingBag className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="block font-sans text-[11px] font-bold text-gray-400 uppercase tracking-wide">{UI.statOutOfStock}</span>
            <span className={`font-sans text-lg font-black mt-0.5 block ${stats.outOfStockCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-white'}`}>
              {stats.outOfStockCount} <span className="text-xs font-normal text-gray-400">{UI.units}</span>
            </span>
          </div>
        </div>

      </div>

      {activeTab === 'inventory' ? (
        <div className="space-y-6">
          {/* Interactive Controls, Live Filtering parameters and Input parameters */}
          <div className="rounded-3xl bg-[#f8fafc]/80 dark:bg-zinc-950/30 p-4 border border-indigo-50/50 dark:border-zinc-900/40 text-start space-y-3.5">
        
        {/* Search header layout */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          
          {/* Main textual search box bar */}
          <div className="relative flex-1">
            <Search className="absolute top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 right-4 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={UI.searchPlaceholder}
              className="w-full h-11 pr-11 pl-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-[#111625] dark:text-white transition"
            />
            {search && (
              <button 
                onClick={() => setSearch('')}
                className="absolute top-1/2 -translate-y-1/2 h-6 w-6 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 left-3 flex items-center justify-center text-zinc-400 hover:text-zinc-650 transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Catalog Categories option selector list */}
          <div className="relative w-full lg:w-60 min-w-[200px]">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full h-11 pr-3 pl-3 py-1 text-xs text-gray-800 dark:text-zinc-200 border border-indigo-100 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#111625] focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 hover:border-indigo-200 cursor-pointer text-start"
            >
              <option value="all">{UI.allCategories}</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

        </div>

        {/* Segmentation pill selectors based on Stock level rules */}
        <div className="flex flex-wrap items-center gap-2">
          
          <button
            onClick={() => setStockFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-sans text-xs font-bold transition duration-150 cursor-pointer ${
              stockFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-550/10'
                : 'bg-white text-gray-600 dark:bg-[#111625] dark:text-zinc-400 border border-indigo-50 dark:border-zinc-800/80 hover:bg-indigo-50/50'
            }`}
          >
            {UI.stockAll}
          </button>

          <button
            onClick={() => setStockFilter('low')}
            className={`px-3 py-1.5 rounded-xl font-sans text-xs font-bold transition duration-150 cursor-pointer ${
              stockFilter === 'low'
                ? 'bg-amber-500 text-white shadow-sm shadow-amber-550/10'
                : 'bg-white text-gray-600 dark:bg-[#111625] dark:text-zinc-400 border border-indigo-50 dark:border-zinc-800/80 hover:bg-amber-50/50'
            }`}
          >
            {UI.stockLow}
          </button>

          <button
            onClick={() => setStockFilter('out')}
            className={`px-3 py-1.5 rounded-xl font-sans text-xs font-bold transition duration-150 cursor-pointer ${
              stockFilter === 'out'
                ? 'bg-rose-600 text-white shadow-sm shadow-rose-550/10'
                : 'bg-white text-gray-600 dark:bg-[#111625] dark:text-zinc-400 border border-indigo-50 dark:border-zinc-800/80 hover:bg-rose-50/50'
            }`}
          >
            {UI.stockOut}
          </button>

          <button
            onClick={() => setStockFilter('sufficient')}
            className={`px-3 py-1.5 rounded-xl font-sans text-xs font-bold transition duration-150 cursor-pointer ${
              stockFilter === 'sufficient'
                ? 'bg-[#10b981] text-white shadow-sm shadow-emerald-550/10'
                : 'bg-white text-gray-600 dark:bg-[#111625] dark:text-zinc-400 border border-indigo-50 dark:border-zinc-800/80 hover:bg-emerald-50/50'
            }`}
          >
            {UI.stockSufficient}
          </button>

        </div>

      </div>

      {/* Main Derived Catalog Inventory Table */}
      <div className="backdrop-blur-md overflow-hidden rounded-3xl bg-white dark:bg-[#111625] shadow-md hover:shadow-lg transition-all duration-300 border border-indigo-100 dark:border-zinc-805/50 text-start">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-indigo-100 bg-indigo-100/40 text-xs font-bold text-gray-700 dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:text-zinc-300 uppercase tracking-wider">
                <th className="px-5 py-4 font-sans font-bold">{UI.thProduct}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.thSku}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thWholesale}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thRetail}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thProfit}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thStock}</th>
                <th className="px-5 py-4 font-sans font-bold">{UI.thStatus}</th>
                <th className="px-5 py-4 font-sans font-bold text-center">{UI.thActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50/60 dark:divide-zinc-805/30 font-medium">
              
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState type="products" language={language} />
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  
                  // Calculate dynamic wholesale vs retail comparison
                  const actualWholesale = p.wholesalePrice !== undefined ? p.wholesalePrice : Math.round(p.price * 0.7);
                  const actualRetail = p.retailPrice !== undefined ? p.retailPrice : p.price;
                  const unitProfit = actualRetail - actualWholesale;
                  const profitRatio = actualWholesale > 0 ? ((unitProfit / actualWholesale) * 100).toFixed(0) : '0';

                  const stockStatus = p.stock === 0 ? 'out' : p.stock <= p.minStock ? 'low' : 'sufficient';
                  const isExpanded = expandedProductId === p.id;

                  // Filter movements specific to this product
                  const productMovements = inventoryMovements.filter(move => 
                    move.productName.trim().toLowerCase() === p.name.trim().toLowerCase() ||
                    (move.sku && move.sku !== 'N/A' && move.sku.trim().toLowerCase() === p.sku.trim().toLowerCase())
                  );
                  
                  return (
                    <React.Fragment key={p.id}>
                      <tr 
                        className="hover:bg-gray-50/[0.4] dark:hover:bg-zinc-900/30 transition-colors duration-150 font-sans"
                      >
                        {/* Product Detail Field with aesthetic icons */}
                        <td className="px-5 py-4.5">
                          <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl flex items-center justify-center shrink-0 ${
                              stockStatus === 'out' 
                                ? 'bg-rose-50 dark:bg-rose-955/20 text-rose-500' 
                                : stockStatus === 'low'
                                ? 'bg-amber-50 dark:bg-amber-955/20 text-amber-500'
                                : 'bg-emerald-50 dark:bg-emerald-955/15 text-emerald-500'
                            }`}>
                              <Package className="h-4.5 w-4.5" />
                            </div>
                            <div>
                              <span className="block text-xs font-bold text-gray-900 dark:text-white capitalize">
                                {p.name}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-bold uppercase">
                                  {isRTL ? p.categoryAr : p.categoryEn}
                                </span>
                                
                                {p.sizes && (
                                  <span className="inline-flex items-center text-[9px] px-1.5 py-0.5 rounded bg-blue-50/70 text-blue-600 border border-blue-100/50 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30 font-bold">
                                    {isRTL ? 'مقاس: ' : 'Size: '}{p.sizes}
                                  </span>
                                )}
                                {p.colors && (
                                  <span className="inline-flex items-center text-[9px] px-1.5 py-0.5 rounded bg-purple-50/70 text-purple-600 border border-purple-100/50 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900/30 font-bold">
                                    {isRTL ? 'ألوان: ' : 'Colors: '}{p.colors}
                                  </span>
                                )}
                                {p.weight && (
                                  <span className="inline-flex items-center text-[9px] px-1.5 py-0.5 rounded bg-amber-50/70 text-amber-600 border border-amber-500/10 dark:bg-amber-955/15 dark:text-amber-450 dark:border-amber-900/20 font-bold font-sans">
                                    {isRTL ? 'وزن: ' : 'Wt: '}{p.weight}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* SKU code values */}
                        <td className="px-5 py-4.5 font-mono text-xs font-semibold text-gray-500 dark:text-zinc-400">
                          <span className="px-2 py-1 rounded bg-gray-100 dark:bg-zinc-800 select-all border border-gray-200/50 dark:border-[#ffffff07]">
                            {p.sku}
                          </span>
                        </td>

                        {/* Wholesale Price (سعر الجملة) */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-semibold text-slate-500 dark:text-zinc-400">
                          {actualWholesale.toLocaleString()} {UI.egp}
                        </td>

                        {/* Retail Price (سعر القطاعي) */}
                        <td className="px-5 py-4.5 text-center font-mono text-xs font-black text-slate-800 dark:text-zinc-300">
                          {actualRetail.toLocaleString()} {UI.egp}
                        </td>

                        {/* Expected Profit Margin (هامش الربح) */}
                        <td className="px-5 py-4.5 text-center">
                          <div className="inline-flex flex-col items-center justify-center">
                            <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                              +{unitProfit.toLocaleString()} {UI.egp}
                            </span>
                            <span className="text-[9px] font-bold text-emerald-500/80 bg-emerald-50 dark:bg-emerald-950/20 px-1 rounded">
                              {profitRatio}% {isRTL ? 'ربح' : 'profit'}
                            </span>
                          </div>
                        </td>

                        {/* Inventory Count stock controls */}
                        <td className="px-5 py-4.5 text-center">
                          <div className="inline-flex flex-col items-center justify-center">
                            <span className={`font-mono text-xs font-black ${
                              stockStatus === 'out' 
                                ? 'text-rose-600' 
                                : stockStatus === 'low'
                                ? 'text-amber-500'
                                : 'text-gray-900 dark:text-white'
                            }`}>
                              {p.stock} {isRTL ? 'قطع' : 'pcs'}
                            </span>
                            
                            {/* Mini visual fill stock bar */}
                            <div className="w-16 h-1 bg-gray-100 dark:bg-zinc-800 rounded-full mt-1.5 overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  stockStatus === 'out' ? 'bg-rose-500 w-0' :
                                  stockStatus === 'low' ? 'bg-amber-500' : 'bg-emerald-500'
                                }`} 
                                style={{ width: `${Math.min(100, (p.stock / Math.max(1, p.minStock * 2.5)) * 100)}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Physical status badges */}
                        <td className="px-5 py-4.5">
                          {stockStatus === 'out' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-550/10 text-rose-550 text-[10px] font-bold border border-rose-500/10">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0 animate-pulse" />
                              {UI.statusOut}
                            </span>
                          ) : stockStatus === 'low' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-550 text-[10px] font-bold border border-amber-500/10">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                              {UI.statusLowStock}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/10">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                              {UI.statusInStock}
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            
                            <button
                              type="button"
                              onClick={() => setExpandedProductId(isExpanded ? null : p.id)}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition duration-150 cursor-pointer ${
                                isExpanded 
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-955/30 dark:text-amber-400'
                                  : 'bg-indigo-50 hover:bg-indigo-100/80 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 dark:hover:bg-indigo-900/40'
                              }`}
                              title={isRTL ? 'تتبع سجل الحركة' : 'Audit Movements'}
                            >
                              <History className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setAdjustingProduct(p);
                                setAdjustType('add');
                                setAdjustQty(1);
                                setAdjustNote('');
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 hover:bg-emerald-100/85 text-emerald-600 dark:bg-emerald-955/20 dark:hover:bg-emerald-900/40 dark:text-emerald-400 transition cursor-pointer font-bold"
                              title={isRTL ? 'إجراء تسوية كمية يدوية' : 'Adjust inventory stock'}
                            >
                              <SlidersHorizontal className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(p)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 hover:bg-indigo-100/85 text-indigo-650 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 dark:text-indigo-400 transition cursor-pointer"
                              title={language === 'ar' ? 'تعديل المعاملات' : 'Edit details'}
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingProductId(p.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-955/20 dark:hover:bg-rose-900/20 dark:text-rose-450 transition cursor-pointer"
                              title={language === 'ar' ? 'مسح المنتج' : 'Delete product'}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>

                          </div>
                        </td>

                      </tr>

                      {/* Expandable nested inventory movements details */}
                      {isExpanded && (
                        <tr className="bg-slate-50/50 dark:bg-zinc-900/30">
                          <td colSpan={8} className="p-4">
                            <motion.div 
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="rounded-2xl border border-indigo-100/70 p-4 bg-white dark:bg-[#0c0d12]/95 dark:border-zinc-800/80 text-start space-y-3 shadow-inner"
                            >
                              <div className="flex items-center justify-between border-b border-indigo-50 dark:border-zinc-800/40 pb-2">
                                <div className="flex items-center gap-2">
                                  <History className="h-4.5 w-4.5 text-amber-500" />
                                  <span className="font-sans text-xs font-bold text-gray-900 dark:text-white">
                                    {isRTL ? `سجل التغييرات لـ: ${p.name}` : `Stock Logistics for: ${p.name}`}
                                  </span>
                                  <span className="text-[10px] font-mono font-bold bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-gray-500 dark:text-zinc-400 font-bold">
                                    {p.sku}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold whitespace-nowrap">
                                    {isRTL ? `إجمالي العمليات (${productMovements.length})` : `Total movements (${productMovements.length})`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setPrintingProductReport(p)}
                                    className="inline-flex h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-955/20 dark:hover:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold font-sans transition duration-150 shadow-sm items-center gap-1 shrink-0 cursor-pointer"
                                    title={isRTL ? 'معاينة وطباعة مستند الحركة كتقرير PDF للسلعة' : 'Preview and print PDF movement report for this item'}
                                  >
                                    <Printer className="h-3 w-3" />
                                    <span>{isRTL ? 'تحميل/طباعة PDF 📄' : 'Export PDF 📄'}</span>
                                  </button>
                                </div>
                              </div>

                              {/* Display Custom Attributes in expanded panel if present */}
                              {(p.sizes || p.colors || p.weight) && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-zinc-50 dark:bg-zinc-950/45 rounded-xl border border-gray-100 dark:border-zinc-805/40 text-xs font-semibold">
                                  {p.sizes && (
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[10px] text-indigo-500 font-bold">
                                        {isRTL ? 'المقاسات المتوفرة' : 'Available Sizes'}
                                      </span>
                                      <span className="text-gray-800 dark:text-zinc-350">
                                        {p.sizes}
                                      </span>
                                    </div>
                                  )}
                                  {p.colors && (
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[10px] text-indigo-500 font-bold">
                                        {isRTL ? 'الألوان المتاحة' : 'Available Colors'}
                                      </span>
                                      <span className="text-gray-800 dark:text-zinc-355">
                                        {p.colors}
                                      </span>
                                    </div>
                                  )}
                                  {p.weight && (
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[10px] text-indigo-500 font-bold">
                                        {isRTL ? 'الوزن / السعة المخزنية' : 'Weight / Bulk Capacity'}
                                      </span>
                                      <span className="text-gray-800 dark:text-zinc-355">
                                        {p.weight}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="overflow-x-auto rounded-xl border border-indigo-50/50 dark:border-zinc-800/30 bg-[#f8fafc]/50 dark:bg-zinc-950/20">
                                <table className="w-full border-collapse text-start text-xs text-slate-700 dark:text-zinc-300">
                                  <thead>
                                    <tr className="border-b border-indigo-50 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                                      <th className="px-4 py-2 text-start font-bold">{isRTL ? 'رقم الطلب المرتبط' : 'Associated Order ID'}</th>
                                      <th className="px-4 py-2 text-start font-bold">{isRTL ? 'اسم المنتج' : 'Product Label'}</th>
                                      <th className="px-4 py-2 text-center font-bold">{isRTL ? 'الكمية المخصومة/المرفقة' : 'Subtracted Alert'}</th>
                                      <th className="px-4 py-2 text-center font-bold">{isRTL ? 'حالة الحركة' : 'Status Type'}</th>
                                      <th className="px-4 py-2 text-start font-bold">{isRTL ? 'تاريخ العملية' : 'Transaction Date'}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/60 font-semibold text-xs">
                                    {productMovements.length === 0 ? (
                                      <tr>
                                        <td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-zinc-500">
                                          {isRTL ? 'لا توكد معملات مسجلة على هذا المنتج بعد' : 'No movements listed for this product catalog yet.'}
                                        </td>
                                      </tr>
                                    ) : (
                                      productMovements.map((move, mIdx) => (
                                        <tr key={move.id || mIdx} className="hover:bg-slate-50/40 dark:hover:bg-zinc-900/10 transition">
                                          {/* Linked Order ID */}
                                          <td className="px-4 py-2.5 font-mono text-indigo-650 dark:text-indigo-400 select-all">
                                            #{move.orderId}
                                          </td>
                                          {/* Product Title */}
                                          <td className="px-4 py-2.5 text-gray-900 dark:text-zinc-200">
                                            {p.name}
                                          </td>
                                          {/* Subtracted item quantity */}
                                          <td className="px-4 py-2.5 text-center font-mono font-black">
                                            {move.type === 'deduction' ? (
                                              <span className="text-rose-500">-{move.quantity} {isRTL ? 'قطع' : 'pcs'}</span>
                                            ) : move.type === 'refund' ? (
                                              <span className="text-emerald-500">+{move.quantity} {isRTL ? 'قطع' : 'pcs'}</span>
                                            ) : (
                                              <span className="text-amber-500">~{move.quantity} {isRTL ? 'حجز' : 'hold'}</span>
                                            )}
                                          </td>
                                          {/* Badge Type */}
                                          <td className="px-4 py-2.5 text-center">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[9px] font-bold ${move.badgeColor}`}>
                                              {isRTL ? move.textAr : move.textEn}
                                            </span>
                                          </td>
                                          {/* Date */}
                                          <td className="px-4 py-2.5 font-mono text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                                            {move.date}
                                          </td>
                                        </tr>
                                      ))
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}

            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Inventory Movements Log History Section */}
      <div className="space-y-3.5 pt-6 text-start">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-sans text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-500" />
              {UI.historyTitle}
            </h2>
            <p className="mt-1 font-sans text-xs text-gray-400 dark:text-gray-500 font-medium">
              {UI.historySubtitle}
            </p>
          </div>

          {/* Export to CSV Button */}
          <button
            onClick={exportHistoryToCSV}
            disabled={filteredInventoryMovements.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold font-sans text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition duration-150 shadow-sm whitespace-nowrap self-start md:self-auto"
            id="export-csv-btn"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{isRTL ? 'تصدير السجل المفلتر (Excel / CSV)' : 'Export Filtered Log (Excel / CSV)'}</span>
          </button>
        </div>

        {/* Filters Panel for Inventory History */}
        <div className="p-4 rounded-3xl bg-[#f8fafc]/90 dark:bg-zinc-950/20 border border-indigo-50/50 dark:border-zinc-850/60 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Search item Input */}
          <div className="relative">
            <span className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-zinc-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder={isRTL ? 'ابحث باسم المنتج أو الـ SKU بالسجل...' : 'Search product or SKU in log...'}
              className="w-full h-10 pr-9 pl-8 text-xs font-sans rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition"
              id="history-search-input"
            />
            {historySearch && (
              <button
                onClick={() => setHistorySearch('')}
                className="absolute inset-y-0 left-2.5 flex items-center text-gray-400 hover:text-gray-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* 2. Date Start Input */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400 shrink-0 font-sans">
              {isRTL ? 'من تاريخ:' : 'From:'}
            </span>
            <div className="relative w-full">
              <input
                type="date"
                value={historyStartDate}
                onChange={(e) => setHistoryStartDate(e.target.value)}
                className="w-full h-10 px-3 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition cursor-pointer"
                id="history-start-date"
              />
              {historyStartDate && (
                <button
                  onClick={() => setHistoryStartDate('')}
                  className="absolute top-1/2 -translate-y-1/2 left-2 text-gray-400 hover:text-rose-500 transition px-1"
                  title={isRTL ? 'إلغاء التصفية' : 'Clear filter'}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 3. Date End Input */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400 shrink-0 font-sans">
              {isRTL ? 'إلى تاريخ:' : 'To:'}
            </span>
            <div className="relative w-full">
              <input
                type="date"
                value={historyEndDate}
                onChange={(e) => setHistoryEndDate(e.target.value)}
                className="w-full h-10 px-3 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition cursor-pointer"
                id="history-end-date"
              />
              {historyEndDate && (
                <button
                  onClick={() => setHistoryEndDate('')}
                  className="absolute top-1/2 -translate-y-1/2 left-2 text-gray-400 hover:text-rose-500 transition px-1"
                  title={isRTL ? 'إلغاء التصفية' : 'Clear filter'}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Audit Movements Log Table */}
        <div className="backdrop-blur-md overflow-hidden rounded-3xl bg-white dark:bg-[#111625] shadow-md border border-neutral-100 dark:border-zinc-805/40 text-start">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-xs">
              <thead>
                <tr className="border-b border-indigo-100 bg-zinc-50 text-[11px] font-bold text-gray-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400 uppercase tracking-widest">
                  <th className="px-5 py-3 font-sans font-bold">{UI.thMoveDate}</th>
                  <th className="px-5 py-3 font-sans font-bold">{isRTL ? 'المنتج والرمز' : 'Product & SKU'}</th>
                  <th className="px-5 py-3 font-sans font-bold">{UI.thMoveDesc}</th>
                  <th className="px-5 py-3 font-sans font-bold text-center">{UI.thMoveQty}</th>
                  <th className="px-5 py-3 font-sans font-bold text-center">{UI.thMoveVal}</th>
                  <th className="px-5 py-3 font-sans font-bold text-center">{isRTL ? 'الهامش الربحي المعاملة' : 'Revenue markup'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50 dark:divide-zinc-805/25 font-medium">
                {paginatedInventoryMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-gray-400 dark:text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <History className="h-6 w-6 stroke-[1.5]" />
                        <span>
                          {inventoryMovements.length === 0 
                            ? UI.historyNoData 
                            : (isRTL 
                              ? 'لا توجد حركات مخازن مطابقة لخيارات الفرز الحالية.' 
                              : 'No inventory movements matched your search or date criteria.')
                          }
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedInventoryMovements.map((move, index) => {
                    const movementProfit = (move.retailPrice - move.wholesalePrice) * move.quantity;

                    return (
                      <tr key={`${move.id}-${index}`} className="hover:bg-zinc-50/[0.3] dark:hover:bg-zinc-900/20 transition duration-150">
                        {/* Date info of transaction */}
                        <td className="px-5 py-3.5 font-mono text-zinc-500 whitespace-nowrap flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                          {move.date}
                        </td>

                        {/* Product Detail */}
                        <td className="px-5 py-3.5">
                          <div>
                            <span className="font-bold text-gray-900 dark:text-white block max-w-xs truncate">{move.productName}</span>
                            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 font-bold block mt-0.5 select-all">{move.sku}</span>
                          </div>
                        </td>

                        {/* Action status/type translation */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${move.badgeColor}`}>
                              {move.type === 'deduction' || move.type === 'manual_subtract' ? (
                                <ArrowDownRight className="h-3 w-3 inline shrink-0" />
                              ) : move.type === 'refund' || move.type === 'restock' || move.type === 'addition' || move.type === 'manual_add' ? (
                                <ArrowUpRight className="h-3 w-3 inline shrink-0" />
                              ) : (
                                <SlidersHorizontal className="h-3 w-3 inline shrink-0" />
                              )}
                              <span className="mr-0.5 ml-0.5">
                                {getMoveTypeLabel(move.type, move.textAr, isRTL)}
                              </span>
                            </span>
                            <span className="text-[10.5px] text-zinc-500 dark:text-zinc-400 max-w-xs truncate">
                              {isRTL ? move.textAr : move.textEn}
                            </span>
                          </div>
                        </td>

                        {/* Quantity change column */}
                        <td className="px-5 py-3.5 text-center font-mono font-black text-xs">
                          {move.type === 'deduction' || move.type === 'manual_subtract' ? (
                            <span className="text-rose-500">-{move.quantity} {isRTL ? 'قطعة' : 'pcs'}</span>
                          ) : move.type === 'refund' || move.type === 'restock' || move.type === 'addition' || move.type === 'manual_add' ? (
                            <span className="text-emerald-500">+{move.quantity} {isRTL ? 'قطعة' : 'pcs'}</span>
                          ) : (
                            <span className="text-amber-500">~{move.quantity} {isRTL ? 'حجز' : 'hold'}</span>
                          )}
                        </td>

                        {/* Financial cost value of this change */}
                        <td className="px-5 py-3.5 text-center font-mono">
                          <div className="flex flex-col items-center">
                            <span className="font-bold text-gray-700 dark:text-zinc-300">
                              {(move.retailPrice * move.quantity).toLocaleString()} {UI.egp}
                            </span>
                            <span className="text-[9px] text-zinc-405 font-bold">
                              {isRTL ? 'إجمالي فواتير البيع' : 'Combined sales value'}
                            </span>
                          </div>
                        </td>

                        {/* Expected Margin/Revenue Markup */}
                        <td className="px-5 py-3.5 text-center font-mono">
                          {move.type === 'deduction' ? (
                            <span className="font-bold text-emerald-600 dark:text-emerald-450 bg-emerald-55/40 dark:bg-emerald-950/20 px-2 py-0.5 rounded">
                              +{movementProfit.toLocaleString()} {UI.egp}
                            </span>
                          ) : move.type === 'refund' ? (
                            <span className="font-semibold text-zinc-400 dark:text-zinc-500 line-through">
                              {(movementProfit).toLocaleString()} {UI.egp}
                            </span>
                          ) : (
                            <span className="font-bold text-amber-500 bg-amber-50 dark:bg-amber-955/10 px-2 py-0.5 rounded opacity-80">
                              +{movementProfit.toLocaleString()} {UI.egp}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredInventoryMovements.length > 20 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-zinc-100 dark:border-zinc-850 bg-zinc-50/50 dark:bg-zinc-900/10 no-print">
              <div className="text-xs text-slate-500 dark:text-zinc-400 font-bold">
                {isRTL ? (
                  <>
                    عرض <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{Math.min(filteredInventoryMovements.length, (historyPage - 1) * 20 + 1)}</span>
                    -
                    <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{Math.min(filteredInventoryMovements.length, historyPage * 20)}</span>
                    {' '}من أصل{' '}
                    <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{filteredInventoryMovements.length}</span> حركة
                  </>
                ) : (
                  <>
                    Showing <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{Math.min(filteredInventoryMovements.length, (historyPage - 1) * 20 + 1)}</span>
                    -
                    <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{Math.min(filteredInventoryMovements.length, historyPage * 20)}</span>
                    {' '}of{' '}
                    <span className="font-sans text-indigo-650 dark:text-indigo-400 font-black">{filteredInventoryMovements.length}</span> movements
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                {/* Prev Button */}
                <button
                  type="button"
                  disabled={historyPage === 1}
                  onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                  className="h-8 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold font-sans transition flex items-center justify-center gap-1 bg-white dark:bg-[#111625] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-gray-750 dark:text-gray-300 disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-[#111625] cursor-pointer"
                >
                  {isRTL ? 'السابق' : 'Previous'}
                </button>

                {/* Page numbers block */}
                <div className="flex items-center gap-1 max-w-[200px] sm:max-w-none overflow-x-auto py-1">
                  {Array.from({ length: totalHistoryPages }, (_, i) => i + 1).map(pageNum => {
                    const isSelected = pageNum === historyPage;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setHistoryPage(pageNum)}
                        className={`h-8 w-8 rounded-xl text-xs font-black font-sans transition cursor-pointer flex items-center justify-center ${
                          isSelected 
                            ? 'bg-indigo-650 text-white shadow-sm shadow-indigo-550/15'
                            : 'border border-zinc-200 dark:border-zinc-800 text-gray-700 dark:text-gray-400 bg-white dark:bg-[#111625] hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                {/* Next Button */}
                <button
                  type="button"
                  disabled={historyPage === totalHistoryPages}
                  onClick={() => setHistoryPage(p => Math.min(totalHistoryPages, p + 1))}
                  className="h-8 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold font-sans transition flex items-center justify-center gap-1 bg-white dark:bg-[#111625] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-gray-750 dark:text-gray-300 disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-[#111625] cursor-pointer"
                >
                  {isRTL ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
      ) : (
        <InventoryReports 
          language={language}
          products={products}
          orders={orders}
          manualMovements={inventoryMovements}
        />
      )}

      {/* Modern Dialogs under AnimatePresence */}
      <AnimatePresence>
        
        {/* ADD PRODUCT MODAL OR EDIT PRODUCT MODAL */}
        {(isAddModalOpen || editingProduct !== null) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            
            {/* Dark blur backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingProduct(null);
              }}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md cursor-pointer"
            />

            {/* Modal Dialog container frame */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", duration: 0.35 }}
              className={`relative w-full max-w-lg overflow-hidden rounded-[28px] border border-gray-100 bg-white p-6 shadow-2xl dark:border-zinc-805 dark:bg-zinc-900/95 text-start ${
                isRTL ? 'rtl font-sans' : 'ltr font-sans'
              }`}
              style={{ direction: isRTL ? 'rtl' : 'ltr' }}
            >
              
              <button
                type="button"
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingProduct(null);
                }}
                className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} rounded-full p-2 text-gray-400 hover:bg-gray-150 hover:text-gray-700 dark:text-zinc-500 dark:hover:bg-zinc-800 transition`}
              >
                <X className="h-4.5 w-4.5" />
              </button>

              <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1.5 flex items-center gap-2">
                <Package className="h-5 w-5 text-indigo-500" />
                {isAddModalOpen ? UI.addTitle : UI.editTitle}
              </h2>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-5">
                {UI.pricingDetail}
              </p>

              <form onSubmit={isAddModalOpen ? handleSaveAdd : handleSaveEdit} className="space-y-4 text-xs font-semibold text-gray-500">
                
                {/* Product Name */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wide">{UI.name}</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white transition"
                    placeholder="وسادة نوم طبية"
                  />
                </div>

                {/* SKU Code (with Auto Generation helper) */}
                <div className="space-y-1.5 flex flex-col">
                  <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wide">{UI.sku}</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={formSku}
                      onChange={(e) => setFormSku(e.target.value)}
                      className="flex-1 h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white font-mono uppercase"
                      placeholder="SKU-GEN-01"
                    />
                    <button
                      type="button"
                      onClick={handleAutoGenerateSku}
                      className="h-11 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-650 font-sans text-[11.5px] font-bold dark:bg-indigo-950/40 dark:text-indigo-400 transition cursor-pointer shrink-0"
                    >
                      {UI.autoGen}
                    </button>
                  </div>
                </div>

                {/* Pricing / Valuation Rows (Wholesale and Retail with live preview profitability) */}
                <div className="bg-zinc-50 dark:bg-[#111625] rounded-2xl p-4 border border-indigo-50/50 dark:border-zinc-805/30 space-y-3">
                  
                  <div className="grid grid-cols-2 gap-3">
                    {/* Wholesale Buying Price (سعر الشراء جملة) */}
                    <div className="space-y-1.5 text-start">
                      <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400">{isRTL ? 'سعر الشراء (جملة)' : 'Wholesale Cost'}</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={formWholesalePrice === 0 ? '' : formWholesalePrice}
                        onChange={(e) => setFormWholesalePrice(Math.max(0, Number(e.target.value)))}
                        className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-955 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400 font-mono"
                        placeholder="70"
                      />
                    </div>

                    {/* Retail Selling Price (سعر البيع قطاعي) */}
                    <div className="space-y-1.5 text-start">
                      <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400">{isRTL ? 'سعر البيع (قطاعي)' : 'Retail Price'}</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={formRetailPrice === 0 ? '' : formRetailPrice}
                        onChange={(e) => setFormRetailPrice(Math.max(0, Number(e.target.value)))}
                        className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-955 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400 font-mono"
                        placeholder="100"
                      />
                    </div>
                  </div>

                  {/* Markup Dynamic Real-Time profit notification within the form */}
                  <div className="flex items-center justify-between text-xs font-bold pt-1 text-start">
                    <span className="text-zinc-450">{isRTL ? 'صافي هامش الربح المحسوب للقطعة:' : 'Expected margin profit per item:'}</span>
                    <span className={`px-2.5 py-1 rounded-xl text-xs font-black ${currentMargin >= 0 ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' : 'text-rose-500 bg-rose-50 dark:bg-rose-955/20'}`}>
                      {currentMargin >= 0 ? `+${currentMargin}` : currentMargin} {UI.egp} ({currentMarginPercent}%)
                    </span>
                  </div>

                </div>

                {/* Stock telemetry fields (Stock level and threshold) */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Stock Level in warehouse */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase">{UI.stock}</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formStock === 0 ? '' : formStock}
                      onChange={(e) => setFormStock(Number(e.target.value))}
                      className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400 font-mono"
                    />
                  </div>

                  {/* Min stock warning threshold */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase">{UI.minStock}</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formMinStock === 0 ? '' : formMinStock}
                      onChange={(e) => setFormMinStock(Number(e.target.value))}
                      className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400 font-mono"
                    />
                  </div>
                </div>

                {/* Categories names in English and Arabic */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase">{UI.catAr}</label>
                    <input
                      type="text"
                      required
                      value={formCategoryAr}
                      onChange={(e) => setFormCategoryAr(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase">{UI.catEn}</label>
                    <input
                      type="text"
                      required
                      value={formCategoryEn}
                      onChange={(e) => setFormCategoryEn(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                </div>

                {/* Custom Optional Attributes Section */}
                <div className="border-t border-dashed border-gray-150 dark:border-zinc-800/80 pt-4 space-y-3">
                  <span className="block text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                    {isRTL ? 'خصائص وخيارات المنتج الإضافية (اختيارية)' : 'Additional Product Features (Optional)'}
                  </span>
                  
                  {/* Select checkboxes to activate fields */}
                  <div className="grid grid-cols-3 gap-2">
                    {/* Sizes Toggle */}
                    <label className={`flex flex-col items-center justify-center p-2 text-center rounded-xl border cursor-pointer select-none transition-all ${
                      useSizes 
                        ? 'border-indigo-400 bg-indigo-50/40 text-indigo-750 dark:border-indigo-500 dark:bg-indigo-950/20 dark:text-indigo-400' 
                        : 'border-gray-200/60 bg-white hover:bg-zinc-50 text-gray-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:bg-zinc-805 dark:text-zinc-400'
                    }`}>
                      <input 
                        type="checkbox" 
                        checked={useSizes} 
                        onChange={(e) => setUseSizes(e.target.checked)} 
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold mb-0.5">{isRTL ? 'المقاسات' : 'Sizes'}</span>
                      <span className="text-[9px] text-gray-400 dark:text-zinc-500 font-medium">S, M, L, XL</span>
                    </label>

                    {/* Colors Toggle */}
                    <label className={`flex flex-col items-center justify-center p-2 text-center rounded-xl border cursor-pointer select-none transition-all ${
                      useColors 
                        ? 'border-indigo-400 bg-indigo-50/40 text-indigo-750 dark:border-indigo-500 dark:bg-indigo-950/20 dark:text-indigo-400' 
                        : 'border-gray-200/60 bg-white hover:bg-zinc-50 text-gray-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:bg-zinc-805 dark:text-zinc-400'
                    }`}>
                      <input 
                        type="checkbox" 
                        checked={useColors} 
                        onChange={(e) => setUseColors(e.target.checked)} 
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold mb-0.5">{isRTL ? 'الألوان' : 'Colors'}</span>
                      <span className="text-[9px] text-gray-400 dark:text-zinc-500 font-medium">أحمر، أسود...</span>
                    </label>

                    {/* Weight Toggle */}
                    <label className={`flex flex-col items-center justify-center p-2 text-center rounded-xl border cursor-pointer select-none transition-all ${
                      useWeight 
                        ? 'border-indigo-400 bg-indigo-50/40 text-indigo-750 dark:border-indigo-500 dark:bg-indigo-950/20 dark:text-indigo-400' 
                        : 'border-gray-200/60 bg-white hover:bg-zinc-50 text-gray-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:bg-zinc-805 dark:text-zinc-400'
                    }`}>
                      <input 
                        type="checkbox" 
                        checked={useWeight} 
                        onChange={(e) => setUseWeight(e.target.checked)} 
                        className="sr-only"
                      />
                      <span className="text-[11px] font-bold mb-0.5">{isRTL ? 'الأوزان' : 'Weights'}</span>
                      <span className="text-[9px] text-gray-400 dark:text-zinc-500 font-medium">1 كجم، 500 جرام</span>
                    </label>
                  </div>

                  {/* Attributes inputs with conditional rendering */}
                  <div className="space-y-3 pt-1">
                    {useSizes && (
                      <div className="space-y-1.5 animate-fadeIn">
                        <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                          {isRTL ? 'المقاسات المتاحة (افصل بينها بفاصلة)' : 'Available Sizes (comma separated)'}
                        </label>
                        <input
                          type="text"
                          value={formSizes}
                          onChange={(e) => setFormSizes(e.target.value)}
                          placeholder={isRTL ? 'مثال: S, M, L, XL' : 'e.g. S, M, L, XL'}
                          className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white"
                        />
                      </div>
                    )}

                    {useColors && (
                      <div className="space-y-1.5 animate-fadeIn">
                        <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                          {isRTL ? 'الألوان المتاحة (افصل بينها بفاصلة)' : 'Available Colors (comma separated)'}
                        </label>
                        <input
                          type="text"
                          value={formColors}
                          onChange={(e) => setFormColors(e.target.value)}
                          placeholder={isRTL ? 'مثال: أحمر, أسود, أبيض' : 'e.g. Red, Black, White'}
                          className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white"
                        />
                      </div>
                    )}

                    {useWeight && (
                      <div className="space-y-1.5 animate-fadeIn">
                        <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                          {isRTL ? 'الوزن أو سعة التعبئة' : 'Weight or Packing Capacity'}
                        </label>
                        <input
                          type="text"
                          value={formWeight}
                          onChange={(e) => setFormWeight(e.target.value)}
                          placeholder={isRTL ? 'مثال: 1 كجم أو 500 جرام' : 'e.g. 1 kg or 500g'}
                          className="w-full h-11 px-4 rounded-xl border border-indigo-100 bg-white text-xs text-gray-950 focus:border-indigo-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-white"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Confirmations footer triggers */}
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setEditingProduct(null);
                    }}
                    className="flex-1 h-12 rounded-2xl border border-gray-200 hover:bg-gray-100 text-gray-700 dark:border-zinc-850 dark:text-zinc-300 dark:hover:bg-zinc-800 transition font-bold cursor-pointer"
                  >
                    {UI.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 transition font-bold cursor-pointer font-sans active:scale-98"
                  >
                    {UI.save}
                  </button>
                </div>

              </form>

            </motion.div>
          </div>
        )}

        {/* DELETE PRODUCT CONFIRMATION DIALOG MODAL */}
        {deletingProductId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-sans">
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingProductId(null)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md cursor-pointer"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className={`relative w-full max-w-md overflow-hidden rounded-[28px] border border-gray-100 bg-white p-6 shadow-2xl dark:border-zinc-805 dark:bg-zinc-900/95 text-start ${
                isRTL ? 'rtl font-sans' : 'ltr font-sans'
              }`}
              style={{ direction: isRTL ? 'rtl' : 'ltr' }}
            >
              
              <button
                onClick={() => setDeletingProductId(null)}
                className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-500 dark:hover:bg-zinc-800 transition`}
              >
                <X className="h-4.5 w-4.5" />
              </button>

              <div className="flex flex-col items-center text-center mt-2 mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-955/20 text-rose-600 mb-3">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-7">
                  {UI.deleteTitle}
                </h3>
              </div>

              <div className="rounded-2xl bg-rose-50/50 border border-rose-100 p-4 mb-5 text-xs leading-relaxed text-rose-700 dark:bg-rose-955/10 dark:border-rose-900/30 dark:text-rose-350">
                {UI.deleteConfirmMsg}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingProductId(null)}
                  className="flex-1 h-11 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-350 dark:hover:bg-zinc-800 font-bold transition cursor-pointer"
                >
                  {UI.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProduct(deletingProductId);
                    setDeletingProductId(null);
                  }}
                  className="flex-1 h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition cursor-pointer active:scale-98"
                >
                  {UI.delete}
                </button>
              </div>

            </motion.div>
          </div>
        )}

        {/* DATABASE SCHEMA DOCUMENTATION MODAL FOR DEVELOPER UX */}
        {isSchemaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSchemaModalOpen(false)}
              className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md cursor-pointer"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className={`relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-gray-100 bg-white p-6 shadow-2xl dark:border-zinc-805 dark:bg-zinc-900/95 text-start ${
                isRTL ? 'rtl font-sans' : 'ltr font-sans'
              }`}
              style={{ direction: isRTL ? 'rtl' : 'ltr' }}
            >
              
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(false)}
                className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} rounded-full p-2 text-gray-400 hover:bg-gray-150 hover:text-gray-700 dark:text-zinc-500 dark:hover:bg-zinc-800 transition`}
              >
                <X className="h-4.5 w-4.5" />
              </button>

              <h2 className="text-md font-black text-gray-1000 dark:text-white mb-2 flex items-center gap-2">
                <Database className="h-5 w-5 text-indigo-500 animate-pulse" />
                {UI.schemaModalTitle}
              </h2>
              
              <p className="text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400 mb-4 font-normal">
                {UI.schemaModalDesc}
              </p>

              <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2">
                
                {/* 1. Supabase / Postgres SQL Script block */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase font-black text-indigo-550 dark:text-indigo-400 tracking-wider">
                      1. PostgreSQL / Supabase SQL Schema
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(SQL_SCHEMA, 'sql')}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-500 hover:text-indigo-650 dark:hover:text-white transition cursor-pointer"
                    >
                      {copiedText === 'sql' ? (
                        <>
                          <CheckCheck className="h-3 w-3 text-emerald-500" />
                          <span className="text-emerald-500">{UI.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>{UI.copyBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 text-[10.5px] font-mono text-zinc-700 bg-zinc-50 dark:text-zinc-300 dark:bg-[#0c0d12] rounded-xl border border-zinc-150 dark:border-zinc-850 overflow-x-auto whitespace-pre">
                    {SQL_SCHEMA}
                  </pre>
                </div>

                {/* 2. TypeScript Interfaces block */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase font-black text-indigo-550 dark:text-indigo-400 tracking-wider">
                      2. TypeScript Model definition types
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(TYPESCRIPT_DECLARATION, 'ts')}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-500 hover:text-indigo-650 dark:hover:text-white transition cursor-pointer"
                    >
                      {copiedText === 'ts' ? (
                        <>
                          <CheckCheck className="h-3 w-3 text-emerald-500" />
                          <span className="text-emerald-500">{UI.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>{UI.copyBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 text-[10.5px] font-mono text-zinc-700 bg-zinc-50 dark:text-zinc-300 dark:bg-[#0c0d12] rounded-xl border border-zinc-150 dark:border-zinc-850 overflow-x-auto whitespace-pre">
                    {TYPESCRIPT_DECLARATION}
                  </pre>
                </div>

              </div>

              <div className="flex justify-end pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsSchemaModalOpen(false)}
                  className="px-6 h-10 text-xs font-bold text-white bg-indigo-650 hover:bg-indigo-600 rounded-xl transition cursor-pointer active:scale-95"
                >
                  {isRTL ? 'إغلاق الدليل' : 'Dismiss Guide'}
                </button>
              </div>

            </motion.div>
          </div>
        )}
        {adjustingProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAdjustingProduct(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm cursor-pointer"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md overflow-hidden rounded-[28px] bg-white p-6 shadow-2xl border border-indigo-150/40 dark:border-zinc-800/40 dark:bg-[#0c0f17] text-start font-sans"
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className="flex items-center justify-between border-b border-indigo-50 dark:border-zinc-800/40 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4.5 w-4.5 text-indigo-550 dark:text-indigo-400" />
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {isRTL ? 'إجراء تسوية يدوية للمخزون' : 'Manual Inventory Stock Adjustment'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustingProduct(null)}
                  className="rounded-lg p-1 text-gray-450 hover:bg-gray-100 dark:hover:bg-zinc-800 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-4 p-3.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/15 border border-indigo-100/40 dark:border-zinc-800/20">
                <span className="block text-[10px] text-gray-400 dark:text-zinc-500 font-bold uppercase tracking-wide">
                  {isRTL ? 'المنتج المحدد:' : 'Target Product:'}
                </span>
                <span className="block text-xs font-black text-gray-800 dark:text-zinc-100 mt-0.5">
                  {adjustingProduct.name} ({adjustingProduct.sku})
                </span>
                <span className="block text-[11px] text-zinc-500 mt-1 font-bold">
                  {isRTL ? `المخزون الحالي: ${adjustingProduct.stock} قطعة` : `Current Stock Level: ${adjustingProduct.stock} pcs`}
                </span>
              </div>

              <form onSubmit={handleSaveAdjustment} className="space-y-4">
                
                {/* Adjustment Direction */}
                <div>
                  <label className="block text-slate-500 dark:text-zinc-400 text-xs font-bold mb-2">
                    {isRTL ? 'نوع العملية المخزنية:' : 'Logistics Operation Type:'}
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAdjustType('add')}
                      className={`h-11 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        adjustType === 'add'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-800/60 font-black'
                          : 'bg-white dark:bg-[#111625] text-gray-500 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{isRTL ? 'إضافة كمية للمخزن (+)' : 'Add / Restock Stock (+)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustType('subtract')}
                      className={`h-11 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        adjustType === 'subtract'
                          ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-955/20 dark:text-rose-450 dark:border-rose-900/60 font-black'
                          : 'bg-white dark:bg-[#111625] text-gray-500 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <ArrowDownRight className="h-4 w-4 shrink-0 text-rose-500" />
                      <span>{isRTL ? 'خصم من المخزن (-)' : 'Deduct Stock (-)'}</span>
                    </button>
                  </div>
                </div>

                {/* Adjustment Quantity */}
                <div>
                  <label className="block text-slate-500 dark:text-zinc-400 text-xs font-bold mb-1.5">
                    {isRTL ? 'الكمية المراد تعديلها:' : 'Adjustment Quantity:'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Math.max(1, Number(e.target.value)))}
                    className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition font-mono"
                  />
                </div>

                {/* Reason / Note */}
                <div>
                  <label className="block text-slate-500 dark:text-zinc-450 text-xs font-bold mb-1.5">
                    {isRTL ? 'السبب / بيان الملاحظة (اختياري):' : 'Reason / Adjust Note (Optional):'}
                  </label>
                  <textarea
                    rows={2}
                    value={adjustNote}
                    onChange={(e) => setAdjustNote(e.target.value)}
                    placeholder={isRTL ? 'مثال: بضاعة تالفة، جرد تصحيحي، إلخ...' : 'Example: damaged stock, yearly audit...'}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition resize-none"
                  />
                </div>

                {/* Submit button */}
                <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-850">
                  <button
                    type="button"
                    onClick={() => setAdjustingProduct(null)}
                    className="h-11 flex-1 rounded-xl bg-gray-100 hover:bg-gray-250 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-gray-700 dark:text-gray-300 font-bold text-xs transition cursor-pointer"
                  >
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="h-11 flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer shadow-md shadow-indigo-500/10"
                  >
                    {isRTL ? 'حفظ وتسجيل الحركة' : 'Record & Adjust Stock'}
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}

        {/* RESTOCK SUPPLY MODAL */}
        {isRestockModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsRestockModalOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm cursor-pointer"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg overflow-hidden rounded-[28px] bg-white p-6 shadow-2xl border border-indigo-150/40 dark:border-zinc-800/40 dark:bg-[#0c0f17] text-start font-sans"
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className="flex items-center justify-between border-b border-indigo-50 dark:border-zinc-800/40 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <ArrowUpRight className="h-4.5 w-4.5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      {isRTL ? 'توريد بضاعة جديدة للمخزن' : 'New Goods Restock Intake'}
                    </h3>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {isRTL 
                        ? 'إدخال كميات جديدة ومزامنتها في المستودع دون التأثير على تقارير وحسابات المبيعات السابقة' 
                        : 'Replenish inventory stock smoothly without altering historic ledger sales analytics'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRestockModalOpen(false)}
                  className="rounded-lg p-1 text-gray-450 hover:bg-gray-100 dark:hover:bg-zinc-800 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {products.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-450">
                  {isRTL ? 'يرجى إضافة سلع جديدة للكتالوج أولاً ليتسنى لك توريد كمياتها.' : 'Please add standard catalog products first before restocking.'}
                </div>
              ) : (
                <form onSubmit={handleSaveRestock} className="space-y-4">
                  {/* Select Product */}
                  <div>
                    <label className="block text-slate-500 dark:text-zinc-400 text-xs font-bold mb-1.5">
                      {isRTL ? 'اختر المنتج المراد توريده:' : 'Select Target Product:'}
                    </label>
                    <select
                      id="restock-product-select"
                      required
                      value={restockProductId}
                      onChange={(e) => setRestockProductId(e.target.value)}
                      className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl border border-zinc-205 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition cursor-pointer"
                    >
                      <option value="">{isRTL ? '-- اختر منتجاً من القائمة --' : '-- Choose Product --'}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.sku ? `(${p.sku})` : ''} - [ {isRTL ? `المخزون الحالي: ${p.stock}` : `Current Stock: ${p.stock}`} ]
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Product Details Preview */}
                  {restockProductId && (
                    (() => {
                      const selectedP = products.find(p => p.id === restockProductId);
                      if (!selectedP) return null;
                      return (
                        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-indigo-50/30 dark:bg-indigo-950/10 border border-indigo-100/40 dark:border-zinc-805/30 text-xs">
                          <div>
                            <span className="block text-[10px] text-gray-400 dark:text-zinc-550 font-bold uppercase">
                              {isRTL ? 'رمز السلعة SKU:' : 'Product SKU Code:'}
                            </span>
                            <span className="block font-mono font-bold text-gray-800 dark:text-zinc-200 mt-0.5">
                              {selectedP.sku || 'N/A'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-gray-400 dark:text-zinc-550 font-bold uppercase">
                              {isRTL ? 'سعر الشراء (الجملة):' : 'Procurement Cost:'}
                            </span>
                            <span className="block font-sans font-bold text-gray-800 dark:text-zinc-200 mt-0.5">
                              {selectedP.wholesalePrice ? `${selectedP.wholesalePrice} ${isRTL ? 'ج.م' : 'EGP'}` : `${Math.round(selectedP.price * 0.7)} ${isRTL ? 'ج.م' : 'EGP'}`}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-gray-400 dark:text-zinc-550 font-bold uppercase">
                              {isRTL ? 'المخزون الحالي:' : 'Current Stock:'}
                            </span>
                            <span className="block font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                              {selectedP.stock} {isRTL ? 'قطعة' : 'pcs'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-gray-400 dark:text-zinc-550 font-bold uppercase">
                              {isRTL ? 'المخزون بعد الإضافة:' : 'Resulting Stock:'}
                            </span>
                            <span className="block font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {selectedP.stock + restockQuantity} {isRTL ? 'قطعة 📈' : 'pcs 📈'}
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  )}

                  {/* Restock Quantity */}
                  <div>
                    <label className="block text-slate-500 dark:text-zinc-400 text-xs font-bold mb-1.5">
                      {isRTL ? 'الكمية الجديدة المراد إضافتها:' : 'Restock Quantity To Add:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={restockQuantity}
                      onChange={(e) => setRestockQuantity(Math.max(1, Number(e.target.value)))}
                      className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl border border-zinc-205 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition font-mono"
                    />
                  </div>

                  {/* Note / Source */}
                  <div>
                    <label className="block text-slate-500 dark:text-zinc-450 text-xs font-bold mb-1.5">
                      {isRTL ? 'اسم المورد / بيان الشحنة كـ (ملاحظة):' : 'Supplier Name / Batch Note (Optional):'}
                    </label>
                    <input
                      type="text"
                      value={restockNoteText}
                      onChange={(e) => setRestockNoteText(e.target.value)}
                      placeholder={isRTL ? 'مثال: توريد دفعة شحن رقم #300، شركة النور للتوزيع...' : 'Example: Batch import #352, main distributor...'}
                      className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl border border-zinc-205 dark:border-zinc-800 bg-white dark:bg-[#111625] text-gray-900 dark:text-white focus:border-indigo-500 focus:outline-none transition"
                    />
                  </div>

                  {/* Submit buttons */}
                  <div className="flex items-center gap-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-850">
                    <button
                      type="button"
                      onClick={() => setIsRestockModalOpen(false)}
                      className="h-11 flex-1 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-gray-700 dark:text-gray-300 font-bold text-xs transition cursor-pointer"
                    >
                      {isRTL ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={!restockProductId}
                      className={`h-11 flex-1 rounded-xl font-bold text-xs transition cursor-pointer shadow-md text-white ${
                        restockProductId 
                          ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/10' 
                          : 'bg-zinc-300 dark:bg-zinc-850 cursor-not-allowed text-zinc-450'
                      }`}
                    >
                      {isRTL ? 'تأكيد التوريد وإضافة للمخزن' : 'Confirm Restock & Save'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}

      </AnimatePresence>

      {/* Product movement printable ledger sheet PDF/Print modal */}
      {printingProductReport && (
        <PrintProductReportModal
          isOpen={printingProductReport !== null}
          product={printingProductReport}
          movements={(() => {
            const p = printingProductReport;
            return inventoryMovements.filter(move => 
              move.productName.trim().toLowerCase() === p.name.trim().toLowerCase() ||
              (move.sku && move.sku !== 'N/A' && move.sku.trim().toLowerCase() === p.sku.trim().toLowerCase())
            );
          })()}
          onClose={() => setPrintingProductReport(null)}
          language={language}
        />
      )}

    </div>
  );
});

export default ProductsView;
