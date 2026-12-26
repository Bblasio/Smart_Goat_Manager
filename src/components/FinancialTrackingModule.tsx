import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { useToast } from '../context/ToastContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { ExpenseCategory, SaleRecord } from '../types';
import { Pagination } from './Pagination';
import { SalesInvoiceModal } from './SalesInvoiceModal';
import { DatePeriodFilterBar, PeriodFilterControls } from './DatePeriodFilterBar';
import {
  DateFilterState,
  createDefaultDateFilter,
  matchesDateFilter,
  formatDateFilterLabel,
  generateInvoiceNumber,
} from '../utils/dateFilter';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Plus,
  Trash2,
  Filter,
  Search,
  Receipt,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Stethoscope,
  Wrench,
  Tag,
  CheckCircle2,
  AlertCircle,
  Wheat,
  Briefcase,
  FileText
} from 'lucide-react';
import { StatCard } from './StatCard';
import { OwnerExportMenu } from './OwnerExportMenu';
import {
  exportBrandedSectionPDF,
  exportSalesReportPDF,
  exportExpenditurePDF,
  resolveFarmLogoDataUrl,
} from '../utils/pdfExport';
import {
  downloadBrandedExcel,
  downloadSalesReportExcel,
  downloadExpenditureExcel,
} from '../utils/excelExport';

interface FinancialTrackingModuleProps {
  initialView?: 'all' | 'revenue' | 'expense' | 'feed' | 'vet' | 'equipment';
  mode?: 'sales_only' | 'expenses_only' | 'full';
}

export const FinancialTrackingModule: React.FC<FinancialTrackingModuleProps> = ({
  initialView = 'all',
  mode = 'full',
}) => {
  const { sales, expenses, addExpense, deleteExpense, addSale, deleteSale, goats, kidGrowthRecords = [], updateGoat, mortalities = [], farmName, activeRole, user } = useFarm();
  const isOwner = activeRole === 'Owner';
  const { currency, formatCurrency } = useUnits();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDialog();

  // Modal / Form state
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [showAddRevenueModal, setShowAddRevenueModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Filter & Search state
  const defaultFilter = mode === 'sales_only' ? 'revenue' : mode === 'expenses_only' ? 'expense' : initialView;
  const [activeFilter, setActiveFilter] = useState<'all' | 'revenue' | 'expense' | 'feed' | 'vet' | 'equipment' | 'mortality'>(defaultFilter as any);

  // Sync activeFilter with initialView or mode
  React.useEffect(() => {
    if (mode === 'sales_only') {
      setActiveFilter('revenue');
    } else if (mode === 'expenses_only') {
      setActiveFilter('expense');
    } else if (initialView) {
      setActiveFilter(initialView as any);
    }
  }, [initialView, mode]);

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));
  const [invoiceSales, setInvoiceSales] = useState<SaleRecord[] | null>(null);
  const [selectedSaleIds, setSelectedSaleIds] = useState<string[]>([]);
  const [autoOpenInvoice, setAutoOpenInvoice] = useState(true);

  // New Expense form state
  const todayStr = new Date().toISOString().split('T')[0];
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Feed');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayStr);
  const [expReceipt, setExpReceipt] = useState('');
  const [expNotes, setExpNotes] = useState('');

  const openInvoiceForSale = (sale: SaleRecord) => {
    const inv = (sale.invoice_number || '').trim();
    if (inv) {
      const grouped = sales.filter(s => (s.invoice_number || '').trim() === inv);
      setInvoiceSales(grouped.length > 0 ? grouped : [sale]);
    } else {
      setInvoiceSales([sale]);
    }
  };

  interface SaleLineItem {
    key: string;
    tag: string;
    label: string;
    kind: 'goat' | 'kid';
    goatId?: string;
    buyingPrice: string;
    salePrice: string;
  }

  // New Revenue (Sale) form state — supports 1 or multiple goats/kids on one invoice
  const [revItems, setRevItems] = useState<SaleLineItem[]>([]);
  const [revBuyer, setRevBuyer] = useState('');
  const [revDate, setRevDate] = useState(todayStr);
  const [revError, setRevError] = useState<string | null>(null);

  const nurseryKidsForSale = useMemo(() => {
    const goatTags = new Set(goats.map(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase()));
    return kidGrowthRecords.filter(k => {
      const kTag = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      return !goatTags.has(kTag);
    });
  }, [goats, kidGrowthRecords]);

  const handleAddRevAnimal = (selectedTag: string) => {
    if (!selectedTag) return;
    setRevError(null);
    const upper = selectedTag.trim().toUpperCase();
    const cleanNoHash = upper.replace(/^#+/, '');

    if (revItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === cleanNoHash)) {
      return;
    }

    const g = goats.find(
      item =>
        item.tag_number.toUpperCase() === upper ||
        item.tag_number.replace(/^#+/, '').toUpperCase() === cleanNoHash ||
        item.id === selectedTag
    );
    if (g) {
      setRevItems(prev => [
        ...prev,
        {
          key: `g-${g.id}`,
          tag: g.tag_number,
          label: `${g.tag_number}${g.name ? ` • ${g.name}` : ''}`,
          kind: 'goat',
          goatId: g.id,
          buyingPrice: g.purchase_price != null && g.purchase_price > 0 ? String(g.purchase_price) : '',
          salePrice: '',
        },
      ]);
      return;
    }

    const k = nurseryKidsForSale.find(
      item =>
        (item.kid_tag || '').toUpperCase() === upper ||
        (item.kid_tag || '').replace(/^#+/, '').toUpperCase() === cleanNoHash ||
        item.id === selectedTag
    );
    if (k) {
      setRevItems(prev => [
        ...prev,
        {
          key: `k-${k.id}`,
          tag: k.kid_tag,
          label: `${k.kid_tag}${k.kid_name ? ` • ${k.kid_name}` : ''} (Kid)`,
          kind: 'kid',
          buyingPrice: '',
          salePrice: '',
        },
      ]);
    }
  };

  // Financial aggregates
  const grossSalesRevenue = useMemo(() => {
    return sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  }, [sales]);

  const totalSalesBuyingCost = useMemo(() => {
    return sales.reduce((sum, s) => {
      const matchedGoat = goats.find(
        g => (g.tag_number || '').toUpperCase() === (s.goat_id || '').toUpperCase() || g.id === s.goat_id
      );
      return sum + Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    }, 0);
  }, [sales, goats]);

  // Total revenue when calculating report is net profit from sales (farm earnings)
  const netSalesProfitLoss = grossSalesRevenue - totalSalesBuyingCost;
  const totalRevenue = netSalesProfitLoss;

  const totalOperatingExpenses = useMemo(() => {
    return expenses
      .filter(e => !e.id.startsWith('exp-mort-') && !e.title?.toLowerCase().includes('mortality outflow loss'))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [expenses]);

  const totalMortalityLoss = useMemo(() => {
    const handledTags = new Set<string>();
    let sum = 0;
    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      handledTags.add(cleanTag);
      const matchedGoat = goats.find(
        g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id
      );
      sum += Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    });
    goats
      .filter(g => g.status === 'Dead' && !handledTags.has((g.tag_number || '').trim().toUpperCase()))
      .forEach(dg => {
        sum += Number(dg.purchase_price || 0);
      });
    return sum;
  }, [mortalities, goats]);

  const totalExpenses = totalOperatingExpenses + totalMortalityLoss;
  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = grossSalesRevenue > 0 ? ((netProfit / grossSalesRevenue) * 100).toFixed(1) : '0';

  // Category breakdowns
  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {
      Feed: 0,
      Vet: 0,
      Equipment: 0,
      Labor: 0,
      Other: 0,
      'Mortality Loss': totalMortalityLoss,
    };
    expenses
      .filter(e => !e.id.startsWith('exp-mort-') && !e.title?.toLowerCase().includes('mortality outflow loss'))
      .forEach(e => {
        const cat = e.category || 'Other';
        totals[cat] = (totals[cat] || 0) + (Number(e.amount) || 0);
      });
    return totals;
  }, [expenses, totalMortalityLoss]);

  // Unified financial ledger entries
  interface LedgerEntry {
    id: string;
    originalId: string;
    type: 'revenue' | 'expense';
    category: string;
    title: string;
    reference: string;
    date: string;
    amount: number;
    rawDate: number;
    purchasePrice?: number;
    purchase_price?: number;
    profitLoss?: number;
    profit_loss?: number;
    goatId?: string;
    buyerName?: string;
    invoiceNumber?: string;
  }

  const unifiedLedger = useMemo(() => {
    const entries: LedgerEntry[] = [];

    // Sales -> Revenue entries (with buying cost & profit/loss)
    sales.forEach(s => {
      const dateVal = s.sale_date || '';
      const matchedGoat = goats.find(
        g => (g.tag_number || '').toUpperCase() === (s.goat_id || '').toUpperCase() || g.id === s.goat_id
      );
      const purchaseCost = Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
      const salePrice = Number(s.price) || 0;
      const profitLoss = s.profit_loss != null ? Number(s.profit_loss) : (salePrice - purchaseCost);

      entries.push({
        id: `sale-${s.id}`,
        originalId: s.id,
        type: 'revenue',
        category: 'Goat Sale',
        title: `Goat Sale (${s.goat_id || 'Herd Stock'})`,
        reference: s.buyer_name ? `Buyer: ${s.buyer_name}` : 'Commercial Sale',
        date: dateVal,
        amount: salePrice,
        rawDate: dateVal ? new Date(dateVal).getTime() : 0,
        purchasePrice: purchaseCost,
        purchase_price: purchaseCost,
        profitLoss: profitLoss,
        profit_loss: profitLoss,
        goatId: s.goat_id,
        buyerName: s.buyer_name,
        invoiceNumber: s.invoice_number,
      });
    });

    // Expenses -> Cost entries (exclude any exp-mort- to prevent duplicate mortality entry)
    expenses
      .filter(e => !e.id.startsWith('exp-mort-') && !e.title?.toLowerCase().includes('mortality outflow loss'))
      .forEach(e => {
        const dateVal = e.date || '';
        entries.push({
          id: `exp-${e.id}`,
          originalId: e.id,
          type: 'expense',
          category: e.category,
          title: e.title || `${e.category} Expense`,
          reference: e.receipt_number ? `Ref #${e.receipt_number}` : (e.notes || '—'),
          date: dateVal,
          amount: Number(e.amount) || 0,
          rawDate: dateVal ? new Date(dateVal).getTime() : 0,
        });
      });

    // Mortalities -> Livestock Asset Loss entries
    const handledMortalityTags = new Set<string>();

    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      handledMortalityTags.add(cleanTag);
      const matchedGoat = goats.find(
        g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id
      );
      const lossAmount = Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
      const dateVal = m.death_date || '';

      entries.push({
        id: `mort-${m.id}`,
        originalId: m.id,
        type: 'expense',
        category: 'Mortality Loss',
        title: `Mortality Loss: #${m.goat_id || 'Goat'}`,
        reference: `Asset Loss (${m.death_cause || 'Deceased'})${lossAmount > 0 ? ` • Bought at ${formatCurrency(lossAmount)}` : ''}`,
        date: dateVal,
        amount: lossAmount,
        rawDate: dateVal ? new Date(dateVal).getTime() : 0,
      });
    });

    // Also include any dead goats in herd not yet in mortalities that carry purchase_price
    goats
      .filter(g => g.status === 'Dead' && !handledMortalityTags.has((g.tag_number || '').trim().toUpperCase()))
      .forEach(dg => {
        const lossAmount = Number(dg.purchase_price || 0);
        const dateVal = dg.death_date || dg.created_at || '';
        entries.push({
          id: `mort-goat-${dg.id}`,
          originalId: dg.id,
          type: 'expense',
          category: 'Mortality Loss',
          title: `Mortality Loss: #${dg.tag_number}`,
          reference: `Asset Loss (${dg.death_cause || 'Deceased'})${lossAmount > 0 ? ` • Bought at ${formatCurrency(lossAmount)}` : ''}`,
          date: dateVal,
          amount: lossAmount,
          rawDate: dateVal ? new Date(dateVal).getTime() : 0,
        });
      });

    // Sort newest to oldest
    entries.sort((a, b) => b.rawDate - a.rawDate);
    return entries;
  }, [sales, expenses, mortalities, goats, formatCurrency]);

  // Filtered ledger
  const filteredLedger = useMemo(() => {
    return unifiedLedger.filter(entry => {
      // Filter tab check
      if (activeFilter === 'revenue' && entry.type !== 'revenue') return false;
      if (activeFilter === 'expense' && entry.type !== 'expense') return false;
      if (activeFilter === 'feed' && entry.category !== 'Feed') return false;
      if (activeFilter === 'vet' && entry.category !== 'Vet') return false;
      if (activeFilter === 'equipment' && entry.category !== 'Equipment') return false;

      // Period date filter check
      if (!matchesDateFilter(entry.date, dateFilter)) return false;

      // Search query check
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = entry.title.toLowerCase().includes(query);
        const matchesRef = entry.reference.toLowerCase().includes(query);
        const matchesCategory = entry.category.toLowerCase().includes(query);
        const matchesDate = entry.date.toLowerCase().includes(query);
        const matchesAmount = entry.amount.toString().includes(query);
        const matchesInvoice = (entry.invoiceNumber || '').toLowerCase().includes(query);
        if (!matchesTitle && !matchesRef && !matchesCategory && !matchesDate && !matchesAmount && !matchesInvoice) {
          return false;
        }
      }

      return true;
    });
  }, [unifiedLedger, activeFilter, searchQuery, dateFilter]);

  const filteredSalesForExport = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter(s => {
      if (!matchesDateFilter(s.sale_date, dateFilter)) return false;
      if (!q) return true;
      return (
        (s.goat_id || '').toLowerCase().includes(q) ||
        (s.buyer_name || '').toLowerCase().includes(q) ||
        (s.sale_date || '').toLowerCase().includes(q) ||
        (s.invoice_number || '').toLowerCase().includes(q) ||
        String(s.price || '').includes(q)
      );
    });
  }, [sales, searchQuery, dateFilter]);

  const filteredExpensesForExport = useMemo(() => {
    const base = expenses.filter(
      e => !e.id.startsWith('exp-mort-') && !e.title?.toLowerCase().includes('mortality outflow loss')
    );
    const q = searchQuery.trim().toLowerCase();
    return base.filter(e => {
      if (!matchesDateFilter(e.date, dateFilter)) return false;
      if (!q) return true;
      return (
        (e.title || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.receipt_number || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q) ||
        (e.date || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, searchQuery, dateFilter]);

  const filteredMortalityLossesForExport = useMemo(() => {
    const handledTags = new Set<string>();
    const rows: Array<{ date: string; goatTag: string; breed: string; cause: string; loss: number }> = [];
    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      handledTags.add(cleanTag);
      const matchedGoat = goats.find(
        g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id
      );
      const loss = Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
      if (loss > 0) {
        rows.push({
          date: m.death_date || '—',
          goatTag: (m.goat_id || 'Goat').replace(/^#+/, ''),
          breed: m.breed || matchedGoat?.breed || 'Goat',
          cause: m.death_cause || 'Deceased',
          loss,
        });
      }
    });
    goats
      .filter(g => g.status === 'Dead' && !handledTags.has((g.tag_number || '').trim().toUpperCase()))
      .forEach(dg => {
        const loss = Number(dg.purchase_price || 0);
        if (loss > 0) {
          rows.push({
            date: dg.death_date || (dg.created_at ? dg.created_at.split('T')[0] : '—'),
            goatTag: (dg.tag_number || 'Goat').replace(/^#+/, ''),
            breed: dg.breed || 'Goat',
            cause: dg.death_cause || 'Deceased',
            loss,
          });
        }
      });
    const q = searchQuery.trim().toLowerCase();
    return rows.filter(r => {
      if (!matchesDateFilter(r.date, dateFilter)) return false;
      if (!q) return true;
      return (
        r.goatTag.toLowerCase().includes(q) ||
        r.cause.toLowerCase().includes(q) ||
        r.date.toLowerCase().includes(q)
      );
    });
  }, [mortalities, goats, searchQuery, dateFilter]);

  // Pagination for financial transactions
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number | 'all'>(25);

  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredLedger.length / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [unifiedLedger.length, activeFilter, searchQuery, dateFilter]);

  const paginatedLedger = useMemo(() => {
    if (pageSize === 'all') return filteredLedger;
    const start = (currentPage - 1) * pageSize;
    return filteredLedger.slice(start, start + pageSize);
  }, [filteredLedger, currentPage, pageSize]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || !expAmount || Number(expAmount) <= 0) return;

    setIsSubmitting(true);
    try {
      await addExpense({
        category: expCategory,
        title: expTitle.trim(),
        amount: Number(expAmount),
        date: expDate || todayStr,
        notes: expNotes.trim() || undefined,
        receipt_number: expReceipt.trim() || undefined,
      });

      setExpTitle('');
      setExpAmount('');
      setExpReceipt('');
      setExpNotes('');
      setShowAddExpenseModal(false);
      setSuccessToast(`Expense "${expTitle.trim()}" logged successfully!`);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateRevenue = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError(null);
    if (revItems.length === 0) {
      setRevError('Please select at least one goat or kid to sell.');
      return;
    }

    for (const item of revItems) {
      const numericPrice = Number(item.salePrice);
      if (!item.salePrice || isNaN(numericPrice) || numericPrice <= 0) {
        setRevError(`Please enter a valid sale price for ${item.tag}.`);
        return;
      }
      if (item.kind === 'goat') {
        const g = goats.find(x => x.id === item.goatId || x.tag_number === item.tag);
        if (!g) {
          setRevError(`"${item.tag}" was not found in your herd.`);
          return;
        }
        if (g.status === 'Sold' || g.status === 'Dead') {
          setRevError(`${item.tag} is marked as ${g.status}.`);
          return;
        }
      } else {
        const k = kidGrowthRecords.find(x => x.kid_tag === item.tag);
        if (k && (k.status === 'Sold' || k.status === 'Dead')) {
          setRevError(`${item.tag} is marked as ${k.status}.`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      const saleDateVal = revDate || todayStr;
      const buyerNameVal = revBuyer.trim() || 'Verified Buyer';
      const sharedInvoiceNo = generateInvoiceNumber(saleDateVal);
      const createdSales: SaleRecord[] = [];
      let totalSale = 0;
      let totalBuying = 0;

      for (const item of revItems) {
        const numericPrice = Number(item.salePrice);
        const existingGoat = item.kind === 'goat' ? goats.find(g => g.id === item.goatId || g.tag_number === item.tag) : undefined;
        const baseCost = existingGoat ? Number(existingGoat.purchase_price || 0) : 0;
        const buyingCost = item.buyingPrice !== '' ? (Number(item.buyingPrice) || 0) : baseCost;
        const profitLossVal = numericPrice - buyingCost;

        const created = await addSale({
          goat_id: item.tag,
          buyer_name: buyerNameVal,
          invoice_number: sharedInvoiceNo,
          price: numericPrice,
          purchase_price: buyingCost,
          profit_loss: profitLossVal,
          sale_date: saleDateVal,
          seller_name: existingGoat?.seller_name,
          group: existingGoat?.group,
        });

        if (existingGoat && item.buyingPrice !== '' && existingGoat.purchase_price !== buyingCost) {
          await updateGoat(existingGoat.id, { purchase_price: buyingCost }).catch(() => {});
        }

        createdSales.push(created);
        totalSale += numericPrice;
        totalBuying += buyingCost;
      }

      const netTotal = totalSale - totalBuying;
      const soldCount = createdSales.length;
      setRevItems([]);
      setRevBuyer('');
      setRevError(null);
      setShowAddRevenueModal(false);
      if (autoOpenInvoice && createdSales.length > 0) {
        setInvoiceSales(createdSales);
      }
      setSuccessToast(
        soldCount > 1
          ? `${soldCount} animals sold under ${sharedInvoiceNo}! Total: ${formatCurrency(totalSale)} • Net: ${netTotal >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netTotal))}.`
          : `${createdSales[0]?.goat_id} sold! Total: ${formatCurrency(totalSale)} • Net: ${netTotal >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netTotal))}.`
      );
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err: any) {
      setRevError(err?.message || 'Failed to record sale');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = (entry: LedgerEntry) => {
    if (entry.category === 'Mortality Loss') {
      showToast('Mortality losses are managed directly in the livestock mortality register.', 'info');
      return;
    }
    confirmDelete({
      title: entry.type === 'revenue' ? 'Delete Sale Record?' : 'Delete Record?',
      itemName: `${entry.type === 'expense' ? 'Expense' : 'Sale'}: "${entry.title}" (${formatCurrency(entry.amount)})`,
      message: entry.type === 'revenue'
        ? 'Do you want to return this animal back to the farm herd, or delete only the transaction record?'
        : 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: entry.type === 'revenue' ? 'Back to the farm' : 'Cancel',
      onCancel: entry.type === 'revenue' ? async () => {
        try {
          await deleteSale(entry.originalId, true);
          showToast(`Animal returned back to the farm herd and sale record removed.`, 'success');
          setSuccessToast(`Animal returned back to the farm herd.`);
        } catch (err: any) {
          showToast(err?.message || 'Failed to return animal to herd', 'error');
        }
      } : undefined,
      onConfirm: async () => {
        try {
          if (entry.type === 'expense') {
            await deleteExpense(entry.originalId);
            showToast(`Expense "${entry.title}" removed.`, 'info');
            setSuccessToast(`Expense "${entry.title}" removed.`);
          } else {
            await deleteSale(entry.originalId, false);
            showToast(`Sale record "${entry.title}" removed.`, 'info');
            setSuccessToast(`Sale record "${entry.title}" removed.`);
          }
        } catch (err: any) {
          showToast(err?.message || 'Failed to remove transaction', 'error');
        }
        setTimeout(() => setSuccessToast(null), 3000);
      },
    });
  };

  const handleExportFinancialCsv = () => {
    let csv = `# SMART GOAT MANAGEMENT - ${farmName.toUpperCase()} FINANCIAL LEDGER\n`;
    csv += `# Export Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}\n`;
    csv += `# Total Revenue: ${formatCurrency(totalRevenue)}\n`;
    csv += `# Total Expenses: ${formatCurrency(totalExpenses)}\n`;
    csv += `# Net Farm Profit: ${formatCurrency(netProfit)}\n\n`;

    csv += ['Transaction ID', 'Date', 'Type', 'Category', 'Description', 'Reference / Buyer', `Buying Price (${currency})`, `Selling Price / Inflow (${currency})`, `Net Profit (${currency})`, `Cash Outflow (${currency})`].map(val => `"${val}"`).join(',') + '\n';

    unifiedLedger.forEach(entry => {
      csv += [
        entry.id,
        entry.date || '—',
        entry.type.toUpperCase(),
        entry.category,
        entry.title,
        entry.reference,
        entry.type === 'revenue' ? (entry.purchase_price ?? 0) : '',
        entry.type === 'revenue' ? entry.amount : 0,
        entry.type === 'revenue' ? (entry.profit_loss ?? entry.amount) : '',
        entry.type === 'expense' ? entry.amount : 0,
      ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const sanitized = farmName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.setAttribute('download', `${sanitized}_financial_ledger_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setSuccessToast('Financial Ledger exported to CSV!');
    setTimeout(() => setSuccessToast(null), 3000);
  };

  const getCategoryBadge = (category: string, type: 'revenue' | 'expense') => {
    if (type === 'revenue') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-black dark:text-white border border-white dark:border-stone-800">
          <ArrowUpRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-black dark:text-white" />
          Revenue: {category}
        </span>
      );
    }
    switch (category) {
      case 'Mortality Loss':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <AlertCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-600 dark:text-rose-400" />
            Mortality Loss
          </span>
        );
      case 'Feed':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Wheat className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600 dark:text-amber-400" />
            Feed Expense
          </span>
        );
      case 'Vet':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
            <Stethoscope className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-600 dark:text-sky-400" />
            Vet Care
          </span>
        );
      case 'Equipment':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <Wrench className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-600 dark:text-indigo-400" />
            Equipment
          </span>
        );
      case 'Labor':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-purple-100 dark:bg-purple-950/80 text-purple-900 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
            <Briefcase className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-600 dark:text-purple-400" />
            Farm Labor
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
            <Tag className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-stone-500 dark:text-stone-400" />
            {category || 'Operating Cost'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast && (
        <div className="p-3.5 bg-emerald-50 border border-white rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold shadow-xs animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Top Action Bar styled per active mode */}
      {mode === 'sales_only' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                Sales Records
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Goat sales tracking with purchase cost recognition and net profit/loss calculations.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <OwnerExportMenu
                onExportPDF={async () => {
                  if (filteredSalesForExport.length === 0) {
                    showToast('No sales records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const farmLogo = await resolveFarmLogoDataUrl(user?.logo_url);
                  const ok = exportSalesReportPDF({
                    sales: filteredSalesForExport,
                    goats,
                    farmName: resolvedFarmName,
                    userEmail: user?.email || 'farmlula7@gmail.com',
                    farmLocation: user?.location || 'Sidindi, Kenya',
                    farmLogo: farmLogo || undefined,
                    periodStr: [
                      dateFilter.mode !== 'all' ? formatDateFilterLabel(dateFilter) : '',
                      searchQuery.trim() ? `Filtered: "${searchQuery.trim()}"` : '',
                    ].filter(Boolean).join(' • ') || `${filteredSalesForExport.length} Sale(s)`,
                    filename: 'sales_report',
                  });
                  if (ok) showToast(`Exported ${filteredSalesForExport.length} sales records to PDF.`, 'success');
                }}
                onExportExcel={async () => {
                  if (filteredSalesForExport.length === 0) {
                    showToast('No sales records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const ok = await downloadSalesReportExcel(
                    filteredSalesForExport,
                    goats,
                    resolvedFarmName,
                    undefined,
                    [
                      dateFilter.mode !== 'all' ? formatDateFilterLabel(dateFilter) : '',
                      searchQuery.trim() ? `Filtered: "${searchQuery.trim()}"` : '',
                    ].filter(Boolean).join(' • ') || `${filteredSalesForExport.length} Sale(s)`,
                    'sales_report'
                  );
                  if (ok) showToast(`Exported ${filteredSalesForExport.length} sales records to Excel (.xlsx).`, 'success');
                }}
              />
              {selectedSaleIds.length > 0 && (
                <button
                  type="button"
                  id="btn-generate-bulk-invoice"
                  onClick={() => {
                    const picked = sales.filter(s => selectedSaleIds.includes(s.id));
                    if (picked.length > 0) setInvoiceSales(picked);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Generate Invoice ({selectedSaleIds.length})</span>
                </button>
              )}
              <button
                type="button"
                id="btn-log-revenue-trigger"
                onClick={() => setShowAddRevenueModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Record Sale</span>
              </button>
            </div>
          </div>

          {/* Sales Specific KPI Cards: Buying Price vs Sale Price = Net Profit/Loss */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
            <StatCard
              label="Gross Sales Receipts"
              value={formatCurrency(grossSalesRevenue)}
              variant="emerald"
              icon={<TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />}
              subtext={
                <div className="text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{sales.length} goat sale transaction(s)</span>
                </div>
              }
            />

            <StatCard
              label="Total Buying Cost (Goats Sold)"
              value={formatCurrency(totalSalesBuyingCost)}
              variant="default"
              icon={<Tag className="w-4 h-4 text-stone-600 dark:text-stone-300" />}
              subtext="Acquisition cost carried by sold goats (KES 0 for kids)"
            />

            <StatCard
              label="Total Revenue (Net Sales Profit / Loss)"
              value={`${netSalesProfitLoss >= 0 ? '+' : ''}${formatCurrency(netSalesProfitLoss)}`}
              variant={netSalesProfitLoss >= 0 ? 'emerald' : 'rose'}
              icon={
                netSalesProfitLoss >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-700 dark:text-rose-300" />
                )
              }
              badge={
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold ${
                    netSalesProfitLoss >= 0
                      ? 'bg-emerald-100 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800'
                      : 'bg-rose-100 dark:bg-rose-950/90 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-700'
                  }`}
                >
                  {netSalesProfitLoss >= 0 ? 'Net Sales Profit' : 'Net Sales Loss'}
                </span>
              }
              subtext={
                totalSalesBuyingCost > 0
                  ? `${Math.round((netSalesProfitLoss / totalSalesBuyingCost) * 100)}% return on acquisition cost`
                  : 'Pure profit on farm-born kids / stock'
              }
            />
          </div>
        </div>
      ) : mode === 'expenses_only' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Operating Expenses
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <OwnerExportMenu
              onExportPDF={async () => {
                if (filteredExpensesForExport.length === 0 && filteredMortalityLossesForExport.length === 0) {
                  showToast('No expenditure records match the current filter.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const ok = await exportExpenditurePDF({
                  expenses: filteredExpensesForExport,
                  mortalities: filteredMortalityLossesForExport,
                  currency,
                  farmName: resolvedFarmName,
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  periodStr: [
                    dateFilter.mode !== 'all' ? formatDateFilterLabel(dateFilter) : '',
                    searchQuery.trim() ? `Filtered: "${searchQuery.trim()}"` : '',
                  ].filter(Boolean).join(' • ') || undefined,
                  filename: 'expenditure_report',
                });
                if (ok) showToast('Exported Expenditure Report to PDF.', 'success');
              }}
              onExportExcel={async () => {
                if (filteredExpensesForExport.length === 0 && filteredMortalityLossesForExport.length === 0) {
                  showToast('No expenditure records match the current filter.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const ok = await downloadExpenditureExcel({
                  expenses: filteredExpensesForExport,
                  mortalities: filteredMortalityLossesForExport,
                  currency,
                  farmName: resolvedFarmName,
                  periodStr: [
                    dateFilter.mode !== 'all' ? formatDateFilterLabel(dateFilter) : '',
                    searchQuery.trim() ? `Filtered: "${searchQuery.trim()}"` : '',
                  ].filter(Boolean).join(' • ') || undefined,
                  filename: 'expenditure_report',
                });
                if (ok) showToast('Exported Expenditure Report to Excel (.xlsx).', 'success');
              }}
            />
            <button
              type="button"
              id="btn-log-expense-trigger"
              onClick={() => setShowAddExpenseModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Record Expense</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Financial Inflow, Cash Flow & Operational Ledger</span>
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Monitor commercial cash flow, operating disbursements, mortality asset losses, and revenue transactions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-log-expense-trigger"
              onClick={() => setShowAddExpenseModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0 text-stone-500" />
              <span>Record Expense</span>
            </button>

            <button
              type="button"
              id="btn-log-revenue-trigger"
              onClick={() => setShowAddRevenueModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0 text-stone-500" />
              <span>Record Sale</span>
            </button>

            <OwnerExportMenu
              onExportPDF={async () => {
                if (filteredLedger.length === 0) {
                  showToast('No financial ledger entries match the current filter.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const totalInflows = filteredLedger
                  .filter(e => e.type === 'revenue')
                  .reduce((s, e) => s + Number(e.amount || 0), 0);
                const totalOutflows = filteredLedger
                  .filter(e => e.type === 'expense')
                  .reduce((s, e) => s + Number(e.amount || 0), 0);

                const ok = await exportBrandedSectionPDF({
                  title: 'FINANCIAL LEDGER & CASH FLOW',
                  subtitle: [
                    dateFilter.mode !== 'all' ? formatDateFilterLabel(dateFilter) : '',
                    `${filteredLedger.length} transaction(s)`,
                  ].filter(Boolean).join(' • '),
                  orientation: 'landscape',
                  farmName: resolvedFarmName,
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'financial_ledger_report',
                  kpis: [
                    { label: 'Gross Inflows', value: `${currency} ${totalInflows.toLocaleString()}` },
                    { label: 'Total Outflows', value: `${currency} ${totalOutflows.toLocaleString()}` },
                    { label: 'Net Sales Profit', value: `${currency} ${totalRevenue.toLocaleString()}` },
                    { label: 'Net Farm Position', value: `${currency} ${netProfit.toLocaleString()}` },
                  ],
                  sections: [
                    {
                      headers: ['NO', 'DATE', 'TYPE', 'CATEGORY', 'DESCRIPTION', 'REFERENCE / BUYER', `INFLOW (${currency})`, `OUTFLOW (${currency})`],
                      rows: filteredLedger.map((entry, idx) => [
                        idx + 1,
                        entry.date || '—',
                        entry.type === 'revenue' ? 'Inflow' : 'Outflow',
                        entry.category,
                        entry.title,
                        entry.reference,
                        entry.type === 'revenue' ? `+${Number(entry.amount).toLocaleString()}` : '—',
                        entry.type === 'expense' ? `-${Number(entry.amount).toLocaleString()}` : '—',
                      ]),
                      statusColumnIndexes: [2, 6, 7],
                      centerAlignColumnIndexes: [0, 1],
                      rightAlignColumnIndexes: [6, 7],
                      totalsRow: [
                        { content: 'FILTERED LEDGER TOTALS', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `+${totalInflows.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `-${totalOutflows.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${filteredLedger.length} financial transactions to PDF.`, 'success');
              }}
              onExportExcel={async () => {
                if (filteredLedger.length === 0) {
                  showToast('No financial ledger entries match the current filter.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const totalInflows = filteredLedger
                  .filter(e => e.type === 'revenue')
                  .reduce((s, e) => s + Number(e.amount || 0), 0);
                const totalOutflows = filteredLedger
                  .filter(e => e.type === 'expense')
                  .reduce((s, e) => s + Number(e.amount || 0), 0);

                const ok = await downloadBrandedExcel({
                  farmName: resolvedFarmName,
                  filename: 'financial_ledger_report',
                  sheets: [
                    {
                      sheetName: 'Financial Ledger',
                      title: 'Financial Inflow, Cash Flow & Operational Ledger',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Date', width: 14, align: 'center' },
                        { header: 'Type', width: 12, align: 'left', statusStyled: true },
                        { header: 'Category', width: 18, align: 'left' },
                        { header: 'Description', width: 32, align: 'left', bold: true },
                        { header: 'Reference / Buyer', width: 28, align: 'left' },
                        { header: `Cash Inflow (${currency})`, width: 18, align: 'right', numFmt: '#,##0' },
                        { header: `Cash Outflow (${currency})`, width: 18, align: 'right', numFmt: '#,##0' },
                      ],
                      rows: filteredLedger.map((entry, idx) => [
                        idx + 1,
                        entry.date || '—',
                        entry.type === 'revenue' ? 'Inflow' : 'Outflow',
                        entry.category,
                        entry.title,
                        entry.reference,
                        entry.type === 'revenue' ? Number(entry.amount || 0) : 0,
                        entry.type === 'expense' ? Number(entry.amount || 0) : 0,
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 6, value: 'FILTERED LEDGER TOTALS', align: 'right' },
                        { colIndex: 7, value: totalInflows, align: 'right', numFmt: '#,##0' },
                        { colIndex: 8, value: totalOutflows, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${filteredLedger.length} financial transactions to Excel (.xlsx).`, 'success');
              }}
              onExportCSV={handleExportFinancialCsv}
            />
          </div>
        </div>
      )}

      {/* KPI Cards: Rendered only in full mode / analytical reports */}
      {mode === 'full' && (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            {/* Total Revenue */}
            <StatCard
              label="Total Revenue (Net Profit from Sales)"
              value={`${totalRevenue >= 0 ? '+' : ''}${formatCurrency(totalRevenue)}`}
              variant="emerald"
              icon={<TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />}
              subtext={
                <div className="text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Gross: {formatCurrency(grossSalesRevenue)} • Buying Cost: -{formatCurrency(totalSalesBuyingCost)}</span>
                </div>
              }
            />

            {/* Total Expenses (Operating + Mortality) */}
            <StatCard
              label="Total Operating Expenses & Outflows"
              value={formatCurrency(totalExpenses)}
              icon={<TrendingDown className="w-4 h-4 text-rose-700 dark:text-rose-300" />}
              variant="rose"
              subtext={
                <div className="text-rose-800 dark:text-rose-300 font-medium flex items-center gap-1">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  <span>{expenses.length} expense log(s){totalMortalityLoss > 0 ? ` + ${formatCurrency(totalMortalityLoss)} mortality loss` : ''}</span>
                </div>
              }
            />

            {/* Livestock Mortality Loss */}
            {totalMortalityLoss > 0 && (
              <StatCard
                label="Livestock Mortality Losses"
                value={formatCurrency(totalMortalityLoss)}
                icon={<AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-300" />}
                variant="rose"
                badge={
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    Loss Record
                  </span>
                }
                subtext={
                  <div className="text-rose-700 dark:text-rose-400 font-medium flex items-center gap-1">
                    <span>{mortalities.length} deceased goat(s) original purchase value</span>
                  </div>
                }
              />
            )}

            {/* Net Profit / Margin */}
            <StatCard
              label="Net Farm Operating Profit"
              value={`${netProfit >= 0 ? '+' : ''}${formatCurrency(netProfit)}`}
              variant={netProfit >= 0 ? 'blue' : 'amber'}
              badge={
                <span
                  className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold ${
                    netProfit >= 0
                      ? 'bg-emerald-100 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800'
                      : 'bg-rose-100 dark:bg-rose-950/90 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-700'
                  }`}
                >
                  {profitMargin}% Margin
                </span>
              }
              subtext={netProfit >= 0 ? 'Total revenue minus expenses & mortalities' : 'Operating investment deficit'}
            />
          </div>

          {/* Operating Expense Breakdown by Category: auto-fit minmax(160px, 1fr) */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
            <div className="p-3.5 bg-amber-50/80 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/80">
              <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-300 text-xs font-semibold">
                <Wheat className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">Feed &amp; Forage</span>
              </div>
              <div className="text-base font-bold text-amber-950 dark:text-amber-100 font-mono mt-1">
                {formatCurrency(categoryTotals.Feed)}
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                {totalExpenses > 0 ? Math.round((categoryTotals.Feed / totalExpenses) * 100) : 0}% of expenses
              </div>
            </div>

            <div className="p-3.5 bg-sky-50/80 dark:bg-sky-950/40 rounded-xl border border-sky-200 dark:border-sky-800/80">
              <div className="flex items-center gap-1.5 text-sky-900 dark:text-sky-300 text-xs font-semibold">
                <Stethoscope className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="truncate">Vet &amp; Healthcare</span>
              </div>
              <div className="text-base font-bold text-sky-950 dark:text-sky-100 font-mono mt-1">
                {formatCurrency(categoryTotals.Vet)}
              </div>
              <div className="text-[11px] text-sky-700 dark:text-sky-400 mt-0.5">
                {totalExpenses > 0 ? Math.round((categoryTotals.Vet / totalExpenses) * 100) : 0}% of expenses
              </div>
            </div>

            <div className="p-3.5 bg-indigo-50/80 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800/80">
              <div className="flex items-center gap-1.5 text-indigo-900 dark:text-indigo-300 text-xs font-semibold">
                <Wrench className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="truncate">Equipment &amp; Tools</span>
              </div>
              <div className="text-base font-bold text-indigo-950 dark:text-indigo-100 font-mono tabular-nums mt-1">
                {formatCurrency(categoryTotals.Equipment)}
              </div>
              <div className="text-[11px] text-indigo-700 dark:text-indigo-400 mt-0.5">
                {totalExpenses > 0 ? Math.round((categoryTotals.Equipment / totalExpenses) * 100) : 0}% of expenses
              </div>
            </div>

            <div className="p-3.5 bg-purple-50/80 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800/80">
              <div className="flex items-center gap-1.5 text-purple-900 dark:text-purple-300 text-xs font-semibold">
                <Tag className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="truncate">Labor &amp; Other</span>
              </div>
              <div className="text-base font-bold text-purple-950 dark:text-purple-100 font-mono mt-1">
                {formatCurrency(categoryTotals.Labor + categoryTotals.Other)}
              </div>
              <div className="text-[11px] text-purple-700 dark:text-purple-400 mt-0.5">
                {totalExpenses > 0 ? Math.round(((categoryTotals.Labor + categoryTotals.Other) / totalExpenses) * 100) : 0}% of expenses
              </div>
            </div>
          </div>
        </>
      )}

      {/* Summary Table with Filtering & Search */}
      <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Table Filter Tabs, Period Filter and Search Bar */}
        <div className="p-3.5 sm:p-4 border-b border-white dark:border-stone-800 bg-emerald-50/40 dark:bg-emerald-950/30 flex flex-col gap-3">
          {mode === 'sales_only' ? (
            <DatePeriodFilterBar
              dateFilter={dateFilter}
              onApplyDateFilter={setDateFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search sales by tag, buyer, invoice #..."
              idPrefix="sales-filter"
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {mode === 'expenses_only' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 shrink-0 max-w-full">
                    <button
                      type="button"
                      id="filter-all-expenses"
                      onClick={() => setActiveFilter('expense')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'expense'
                          ? 'bg-[#0F6E56] text-white shadow-xs'
                          : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                      }`}
                    >
                      All Expenses ({expenses.length})
                    </button>
                    <button
                      type="button"
                      id="filter-feed-only"
                      onClick={() => setActiveFilter('feed')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'feed'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      Feed ({expenses.filter(e => e.category === 'Feed').length})
                    </button>
                    <button
                      type="button"
                      id="filter-vet-only"
                      onClick={() => setActiveFilter('vet')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'vet'
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100'
                      }`}
                    >
                      Vet Care ({expenses.filter(e => e.category === 'Vet').length})
                    </button>
                    <button
                      type="button"
                      id="filter-equipment-only"
                      onClick={() => setActiveFilter('equipment')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'equipment'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100'
                      }`}
                    >
                      Equipment ({expenses.filter(e => e.category === 'Equipment').length})
                    </button>
                  </div>
                )}

                {mode === 'full' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 shrink-0 max-w-full">
                    <button
                      type="button"
                      id="filter-all-financials"
                      onClick={() => setActiveFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'all'
                          ? 'bg-[#0e382c] dark:bg-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-white dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700'
                      }`}
                    >
                      All Logs ({unifiedLedger.length})
                    </button>
                    <button
                      type="button"
                      id="filter-revenue-only"
                      onClick={() => setActiveFilter('revenue')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'revenue'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                      }`}
                    >
                      Revenue ({sales.length})
                    </button>
                    <button
                      type="button"
                      id="filter-expense-only"
                      onClick={() => setActiveFilter('expense')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        activeFilter === 'expense'
                          ? 'bg-rose-700 text-white shadow-xs'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                      }`}
                    >
                      Expenses ({expenses.length})
                    </button>
                  </div>
                )}
              </div>

              <DatePeriodFilterBar
                dateFilter={dateFilter}
                onApplyDateFilter={setDateFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder={
                  mode === 'expenses_only'
                    ? 'Search expenses by title, receipt...'
                    : 'Search description, buyer, invoice #...'
                }
                idPrefix={mode === 'expenses_only' ? 'expenses-filter' : 'ledger-filter'}
              />
            </div>
          )}
        </div>

        {/* Mobile View (<768px): Stacked Cards */}
        <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 p-3 space-y-3">
          {filteredLedger.length > 0 ? (
            paginatedLedger.map((entry, index) => (
              <div
                key={`mobile-${entry.id}-${index}`}
                className="p-3 bg-white dark:bg-stone-850 rounded-xl border border-stone-200/80 dark:border-stone-700 shadow-2xs space-y-2 hover:border-stone-300 transition-colors"
              >
                {/* Top line: Date + Category pill */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                    {entry.date || '—'}
                  </span>
                  <div>{getCategoryBadge(entry.category, entry.type)}</div>
                </div>

                {/* Description as Title */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-stone-900 dark:text-stone-100 text-sm leading-snug">
                      {entry.title}
                    </div>
                    {mode === 'sales_only' && entry.type === 'revenue' && (
                      <input
                        type="checkbox"
                        aria-label={`Select sale ${entry.invoiceNumber || entry.title}`}
                        checked={selectedSaleIds.includes(entry.originalId)}
                        onChange={e => {
                          setSelectedSaleIds(prev =>
                            e.target.checked
                              ? [...prev, entry.originalId]
                              : prev.filter(id => id !== entry.originalId)
                          );
                        }}
                        className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-500 mt-0.5 cursor-pointer"
                      />
                    )}
                  </div>
                  {entry.invoiceNumber && (
                    <div className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {entry.invoiceNumber}
                    </div>
                  )}
                  {entry.reference && (
                    <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {mode === 'sales_only' ? 'Buyer: ' : 'Ref: '}
                      <span className="font-medium text-stone-700 dark:text-stone-300">{entry.reference}</span>
                    </div>
                  )}
                </div>

                {/* Sales with purchase price & profit/loss calculation */}
                {entry.type === 'revenue' && entry.purchase_price !== undefined ? (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-1">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>Buying Price:</span>
                      <span className="font-mono font-medium text-stone-700 dark:text-stone-300">
                        {entry.purchase_price === 0 ? 'KES 0 (Kid)' : formatCurrency(entry.purchase_price)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>Selling Price:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatCurrency(entry.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-dashed border-stone-100 dark:border-stone-800">
                      <span className="text-[11px] font-semibold uppercase text-stone-400">Net Profit:</span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold text-[10px] sm:text-xs font-mono px-1.5 sm:px-2 py-0.5 rounded-full ${
                            (entry.profit_loss ?? 0) >= 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          {(entry.profit_loss ?? 0) >= 0 ? '+' : ''}
                          {formatCurrency(entry.profit_loss ?? 0)}
                        </span>
                        {entry.type === 'revenue' && (
                          <button
                            type="button"
                            onClick={() => {
                              const found = sales.find(s => s.id === entry.originalId);
                              if (found) openInvoiceForSale(found);
                            }}
                            className="p-1 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            title="Generate invoice"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(entry)}
                            className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Delete record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Standard Bottom line: Single colored amount & action */
                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="text-[11px] font-medium text-stone-400 uppercase tracking-wider">
                      {entry.type === 'revenue' ? 'Inflow' : 'Outflow'}
                    </div>
                    <div className="flex items-center gap-2">
                      {entry.type === 'revenue' ? (
                        <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400 font-mono">
                          +{formatCurrency(entry.amount)}
                        </span>
                      ) : (
                        <span className="font-bold text-sm text-rose-700 dark:text-rose-400 font-mono">
                          -{formatCurrency(entry.amount)}
                        </span>
                      )}
                      {entry.type === 'revenue' && (
                        <button
                          type="button"
                          onClick={() => {
                            const found = sales.find(s => s.id === entry.originalId);
                            if (found) openInvoiceForSale(found);
                          }}
                          className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                          title="Generate invoice"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isOwner && entry.category !== 'Mortality Loss' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(entry)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors ml-1"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-stone-400 text-xs">
              No financial records match the filter criteria.
            </div>
          )}
        </div>

        {/* Tablet and Desktop Table */}
        <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto relative">
          <table className="w-full text-left text-sm record-table-grid min-w-[700px]">
            <thead className="sticky top-0 z-20 select-none text-xs font-bold uppercase tracking-wider bg-[#0F6E56] text-white">
              <tr>
                {mode === 'sales_only' && (
                  <th className="px-3 py-3 w-10 text-center bg-[#0F6E56] text-white">
                    <input
                      type="checkbox"
                      aria-label="Select all visible sales"
                      checked={
                        paginatedLedger.length > 0 &&
                        paginatedLedger.every(e => selectedSaleIds.includes(e.originalId))
                      }
                      onChange={e => {
                        const pageIds = paginatedLedger.map(en => en.originalId);
                        if (e.target.checked) {
                          setSelectedSaleIds(prev => Array.from(new Set([...prev, ...pageIds])));
                        } else {
                          setSelectedSaleIds(prev => prev.filter(id => !pageIds.includes(id)));
                        }
                      }}
                      className="rounded border-emerald-300 text-emerald-700 focus:ring-emerald-300 cursor-pointer"
                    />
                  </th>
                )}
                <th className="px-4 py-3 sticky left-0 z-30 min-w-[110px] bg-[#0F6E56] text-white font-bold">Date</th>
                {mode !== 'sales_only' && (
                  <th className="px-4 py-3 sticky left-[110px] z-30 min-w-[140px] bg-[#0F6E56] text-white font-bold">Category</th>
                )}
                <th className="px-4 py-3 min-w-[180px] text-white font-bold">
                  {mode === 'sales_only' ? 'Goat / Tag' : 'Description / Item'}
                </th>
                <th className="px-4 py-3 min-w-[150px] text-white font-bold">
                  {mode === 'sales_only' ? 'Buyer Name' : 'Reference / Notes'}
                </th>
                {mode === 'sales_only' ? (
                  <>
                    <th className="px-4 py-3 text-right min-w-[120px] text-white font-bold">Buying Price</th>
                    <th className="px-4 py-3 text-right min-w-[120px] text-white font-bold">Selling Price</th>
                    <th className="px-4 py-3 text-right min-w-[130px] text-white font-bold">Net Profit</th>
                  </>
                ) : (
                  <>
                    {mode !== 'expenses_only' && (
                      <th className="px-4 py-3 text-right min-w-[120px] text-white font-bold">Inflow (Revenue)</th>
                    )}
                    <th className="px-4 py-3 text-right min-w-[120px] text-white font-bold">
                      {mode === 'expenses_only' ? 'Amount' : 'Outflow (Expense)'}
                    </th>
                  </>
                )}
                <th className="px-4 py-3 text-center min-w-[92px] text-white font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-[#131F1A]">
              {filteredLedger.length > 0 ? (
                paginatedLedger.map((entry, idx) => {
                  const isEven = idx % 2 === 1;
                  const rowBg = isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]';
                  return (
                  <tr key={entry.id} className={`group ${rowBg} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}>
                    {mode === 'sales_only' && (
                      <td className={`px-3 py-3.5 text-center ${rowBg} group-hover:bg-stone-100 dark:group-hover:bg-stone-800 transition-colors`}>
                        <input
                          type="checkbox"
                          aria-label={`Select sale ${entry.invoiceNumber || entry.title}`}
                          checked={selectedSaleIds.includes(entry.originalId)}
                          onChange={e => {
                            setSelectedSaleIds(prev =>
                              e.target.checked
                                ? [...prev, entry.originalId]
                                : prev.filter(id => id !== entry.originalId)
                            );
                          }}
                          className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                    )}
                    {/* Sticky Column 1: Date */}
                    <td className={`px-4 py-3.5 text-xs text-stone-500 dark:text-stone-400 font-mono whitespace-nowrap sticky left-0 z-10 ${rowBg} group-hover:bg-stone-100 dark:group-hover:bg-stone-800 transition-colors`}>
                      {entry.date || '—'}
                    </td>
                    {/* Sticky Column 2: Category (hidden in sales_only) */}
                    {mode !== 'sales_only' && (
                      <td className={`px-4 py-3.5 whitespace-nowrap sticky left-[110px] z-10 ${rowBg} group-hover:bg-stone-100 dark:group-hover:bg-stone-800 transition-colors`}>
                        {getCategoryBadge(entry.category, entry.type)}
                      </td>
                    )}
                    <td className="px-4 py-3.5 font-semibold text-stone-900 dark:text-stone-100">
                      <div>{entry.title}</div>
                      {entry.invoiceNumber && (
                        <div className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {entry.invoiceNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-500 dark:text-stone-400">
                      {entry.reference || '—'}
                    </td>
                    {mode === 'sales_only' ? (
                      <>
                        <td className="px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap text-stone-600 dark:text-stone-300">
                          {entry.purchase_price !== undefined ? (entry.purchase_price === 0 ? 'KES 0 (Kid)' : formatCurrency(entry.purchase_price)) : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap font-bold text-black dark:text-white">
                          +{formatCurrency(entry.amount)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap">
                          {entry.profit_loss !== undefined ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full font-bold text-[10px] sm:text-xs ${
                                entry.profit_loss >= 0
                                  ? 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {entry.profit_loss >= 0 ? '+' : ''}
                              {formatCurrency(entry.profit_loss)}
                            </span>
                          ) : (
                            <span className="text-stone-300 dark:text-stone-600">—</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        {mode !== 'expenses_only' && (
                          <td className="px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap">
                            {entry.type === 'revenue' ? (
                              <div className="flex flex-col items-end">
                                <span className="font-bold text-black dark:text-white">
                                  +{formatCurrency(entry.amount)}
                                </span>
                                {entry.purchase_price !== undefined && (
                                  <span className="text-[10px] text-stone-500 dark:text-stone-400">
                                    Buy: {formatCurrency(entry.purchase_price)} · Net:{' '}
                                    <span className={(entry.profit_loss ?? 0) >= 0 ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'}>
                                      {(entry.profit_loss ?? 0) >= 0 ? '+' : ''}{formatCurrency(entry.profit_loss ?? 0)}
                                    </span>
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-300 dark:text-stone-600">—</span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap">
                          {entry.type === 'expense' ? (
                            <span className="font-bold text-rose-700 dark:text-rose-400">
                              -{formatCurrency(entry.amount)}
                            </span>
                          ) : (
                            <span className="text-stone-300 dark:text-stone-600">—</span>
                          )}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1">
                        {entry.type === 'revenue' && (
                          <button
                            type="button"
                            onClick={() => {
                              const found = sales.find(s => s.id === entry.originalId);
                              if (found) openInvoiceForSale(found);
                            }}
                            className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            title="Generate invoice"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isOwner && entry.category !== 'Mortality Loss' ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(entry)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Delete record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : entry.type !== 'revenue' ? (
                          <span className="text-stone-300 dark:text-stone-600 text-xs">—</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={mode === 'sales_only' ? 8 : 7} className="px-5 py-8 text-center text-stone-400 text-sm">
                    No financial records match the filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
            {/* Table Footer Totals */}
            {filteredLedger.length > 0 && (
              <tfoot className="bg-emerald-50/60 dark:bg-emerald-950/50 font-semibold text-xs border-t border-white dark:border-stone-800">
                {mode === 'sales_only' ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-3 text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                      Total Filtered ({filteredLedger.length} sales)
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-stone-700 dark:text-stone-300">
                      {formatCurrency(filteredLedger.reduce((sum, e) => sum + (e.purchase_price || 0), 0))}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-black dark:text-white">
                      +{formatCurrency(filteredLedger.reduce((sum, e) => sum + e.amount, 0))}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {(() => {
                        const netP = filteredLedger.reduce((sum, e) => sum + (e.profit_loss || 0), 0);
                        return (
                          <span className={netP >= 0 ? 'text-black dark:text-white' : 'text-rose-700 dark:text-rose-400'}>
                            {netP >= 0 ? '+' : ''}{formatCurrency(netP)}
                          </span>
                        );
                      })()}
                    </td>
                    <td></td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={mode === 'expenses_only' ? 3 : 4} className="px-4 py-3 text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                      Total Filtered ({filteredLedger.length} items)
                    </td>
                    {mode !== 'expenses_only' && (
                      <td className="px-4 py-3 text-right font-mono font-bold text-black dark:text-white">
                        +{formatCurrency(filteredLedger
                          .filter(e => e.type === 'revenue')
                          .reduce((sum, e) => sum + e.amount, 0))}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-mono font-bold text-rose-700 dark:text-rose-400">
                      -{formatCurrency(filteredLedger
                        .filter(e => e.type === 'expense')
                        .reduce((sum, e) => sum + e.amount, 0))}
                    </td>
                    <td></td>
                  </tr>
                )}
              </tfoot>
            )}
          </table>
        </div>

        {/* Financial Transactions Pagination */}
        {filteredLedger.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalRecords={filteredLedger.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100, 'all']}
            itemName="transactions"
            className="mt-4"
          />
        )}
      </div>

      {/* LOG EXPENSE MODAL */}
      {showAddExpenseModal && (
        <div
          id="modal-log-expense"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div className="bg-white dark:bg-[#131F1A] rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-white dark:border-stone-800 animate-scale-in">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-stone-900 text-base">Log Farm Expense</h4>
                  <p className="text-xs text-stone-500">Record costs for feed, vet care, equipment, or labor</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExpenseModal(false)}
                className="text-stone-400 hover:text-stone-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Expense Category *
                </label>
                <select
                  id="select-expense-category"
                  value={expCategory}
                  onChange={e => setExpCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                >
                  <option value="Feed">🌾 Feed & Forage</option>
                  <option value="Vet">⚕️ Veterinary & Health</option>
                  <option value="Equipment">🛠️ Equipment & Infrastructure</option>
                  <option value="Labor">💼 Farm Staff & Labor</option>
                  <option value="Other">🏷️ Other Operating Cost</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Expense Title / Description *
                </label>
                <input
                  id="input-expense-title"
                  type="text"
                  required
                  value={expTitle}
                  onChange={e => setExpTitle(e.target.value)}
                  placeholder="e.g. Dairy Meal 10 bags, CCPP Vaccines, Mineral Salt"
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Amount ({currency}) *
                  </label>
                  <input
                    id="input-expense-amount"
                    type="number"
                    min="1"
                    required
                    value={expAmount}
                    onChange={e => setExpAmount(e.target.value)}
                    placeholder="e.g. 14500"
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Date *
                  </label>
                  <input
                    id="input-expense-date"
                    type="date"
                    required
                    value={expDate}
                    onChange={e => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Receipt / Invoice Number (Optional)
                </label>
                <input
                  id="input-expense-receipt"
                  type="text"
                  value={expReceipt}
                  onChange={e => setExpReceipt(e.target.value)}
                  placeholder="e.g. REC-8921 or VET-440"
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Additional Notes (Optional)
                </label>
                <textarea
                  id="input-expense-notes"
                  rows={2}
                  value={expNotes}
                  onChange={e => setExpNotes(e.target.value)}
                  placeholder="e.g. Purchased from Nakuru Millers, supplier delivery included"
                  className="w-full px-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowAddExpenseModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  id="btn-submit-expense"
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
                >
                  {isSubmitting ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOG REVENUE (SALE) MODAL */}
      {showAddRevenueModal && (
        <div
          id="modal-log-revenue"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-5 sm:p-6 space-y-4 border border-stone-200 animate-scale-in">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-stone-900 text-base">Log Farm Revenue / Sale</h4>
                  <p className="text-xs text-stone-500">Select one or multiple goats/kids for a single invoice</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRevenueModal(false)}
                className="text-stone-400 hover:text-stone-600 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateRevenue} className="space-y-3">
              {revError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{revError}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700">
                    Add Goat / Kid *
                  </label>
                  <span className="text-[11px] text-stone-500">
                    {goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead').length +
                      nurseryKidsForSale.filter(k => k.status !== 'Sold' && k.status !== 'Dead').length}{' '}
                    available
                  </span>
                </div>

                {goats.length === 0 && nurseryKidsForSale.length === 0 ? (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                    No goats or kids currently registered.
                  </div>
                ) : (
                  <select
                    id="input-revenue-goat-id"
                    value=""
                    onChange={e => handleAddRevAnimal(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  >
                    <option value="">
                      {revItems.length > 0 ? '+ Add another Goat or Kid...' : '-- Select Goat or Kid --'}
                    </option>
                    {goats.length > 0 && (
                      <optgroup label="Goats">
                        {goats.map(g => {
                          const alreadyPicked = revItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === g.tag_number.replace(/^#+/, '').toUpperCase());
                          const unavailable = g.status === 'Sold' || g.status === 'Dead' || alreadyPicked;
                          return (
                            <option
                              key={`g-${g.id}`}
                              value={g.tag_number}
                              disabled={unavailable}
                            >
                              {g.tag_number}{g.name ? ` (${g.name})` : ''} - {g.breed}
                              {alreadyPicked ? ' [Added]' : g.status === 'Sold' ? ' [Sold]' : g.status === 'Dead' ? ' [Dead]' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    {nurseryKidsForSale.length > 0 && (
                      <optgroup label="Kids">
                        {nurseryKidsForSale.map(k => {
                          const alreadyPicked = revItems.some(i => i.tag.replace(/^#+/, '').toUpperCase() === (k.kid_tag || '').replace(/^#+/, '').toUpperCase());
                          const unavailable = k.status === 'Sold' || k.status === 'Dead' || alreadyPicked;
                          return (
                            <option
                              key={`k-${k.id}`}
                              value={k.kid_tag}
                              disabled={unavailable}
                            >
                              {k.kid_tag}{k.kid_name ? ` (${k.kid_name})` : ''} - {k.breed} [Kid]
                              {alreadyPicked ? ' [Added]' : k.status === 'Sold' ? ' [Sold]' : k.status === 'Dead' ? ' [Dead]' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                  </select>
                )}
              </div>

              {revItems.length > 0 && (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <div className="grid grid-cols-12 gap-2 px-2.5 py-1.5 bg-stone-50 border-b border-stone-200 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                    <div className="col-span-5">Animal</div>
                    <div className="col-span-3">Buying</div>
                    <div className="col-span-3">Sale Price *</div>
                    <div className="col-span-1" />
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-stone-100">
                    {revItems.map(item => (
                      <div key={item.key} className="grid grid-cols-12 gap-2 px-2.5 py-1.5 items-center">
                        <div className="col-span-5 text-xs font-medium text-stone-800 truncate" title={item.label}>
                          {item.label}
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={item.buyingPrice}
                            onChange={e => {
                              const val = e.target.value;
                              setRevItems(prev => prev.map(r => (r.key === item.key ? { ...r, buyingPrice: val } : r)));
                            }}
                            className="w-full px-2 py-1 text-xs bg-white border border-stone-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min="1"
                            required
                            placeholder="0"
                            value={item.salePrice}
                            onChange={e => {
                              const val = e.target.value;
                              setRevItems(prev => prev.map(r => (r.key === item.key ? { ...r, salePrice: val } : r)));
                            }}
                            className="w-full px-2 py-1 text-xs bg-white border border-stone-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600"
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setRevItems(prev => prev.filter(r => r.key !== item.key))}
                            className="text-stone-400 hover:text-rose-600 text-sm leading-none p-1 cursor-pointer"
                            title="Remove"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(() => {
                    const totalS = revItems.reduce((s, r) => s + (Number(r.salePrice) || 0), 0);
                    const totalB = revItems.reduce((s, r) => s + (Number(r.buyingPrice) || 0), 0);
                    const net = totalS - totalB;
                    return (
                      <div className="px-2.5 py-1.5 bg-emerald-50/80 border-t border-emerald-200/70 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-emerald-900">
                          {revItems.length} item{revItems.length === 1 ? '' : 's'} • Total: <span className="font-bold">{formatCurrency(totalS)}</span>
                        </span>
                        {totalS > 0 && (
                          <span className={`font-semibold ${net >= 0 ? 'text-emerald-800' : 'text-rose-700'}`}>
                            Net: {net >= 0 ? '+' : '-'}{formatCurrency(Math.abs(net))}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Buyer Name *
                  </label>
                  <input
                    id="input-revenue-buyer"
                    type="text"
                    required
                    value={revBuyer}
                    onChange={e => setRevBuyer(e.target.value)}
                    placeholder="Buyer name"
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Sale Date *
                  </label>
                  <input
                    id="input-revenue-date"
                    type="date"
                    required
                    value={revDate}
                    onChange={e => setRevDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
                <label className="flex items-center gap-1.5 text-xs font-medium text-stone-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoOpenInvoice}
                    onChange={e => setAutoOpenInvoice(e.target.checked)}
                    className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-500"
                  />
                  <span>Generate invoice</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddRevenueModal(false)}
                    className="px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    id="btn-submit-revenue"
                    type="submit"
                    disabled={isSubmitting || revItems.length === 0}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F6E56] hover:bg-[#085041] disabled:opacity-50 rounded-lg shadow-xs transition-colors"
                  >
                    {isSubmitting ? 'Saving...' : revItems.length > 1 ? `Save Sale (${revItems.length})` : 'Save Sale'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sales Invoice Preview & PDF Modal */}
      <SalesInvoiceModal
        isOpen={!!invoiceSales && invoiceSales.length > 0}
        onClose={() => setInvoiceSales(null)}
        sales={invoiceSales || []}
        goats={goats}
        kids={kidGrowthRecords}
      />
    </div>
  );
};
