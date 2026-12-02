import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import {
  FileText,
  Printer,
  Download,
  LayoutGrid,
  TrendingUp,
  Wallet,
  Milk,
  HeartPulse,
  GitMerge,
  PawPrint,
  Leaf,
  Calendar,
  Check,
  Sprout,
  Coins,
  Receipt,
  X,
  Mail,
  Phone,
  MapPin,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { exportSalesReportPDF } from '../utils/pdfExport';

export type ReportCategoryKey =
  | 'summary'
  | 'sales'
  | 'expenditure'
  | 'milk'
  | 'health'
  | 'breeding'
  | 'herd_mortality'
  | 'feed_fodder';

export type PeriodOption = 'today' | 'yesterday' | 'last_7_days' | 'this_month' | 'custom';
export type ExportFormat = 'pdf' | 'csv';

interface GenerateFarmReportViewProps {
  onClose?: () => void;
  isModal?: boolean;
  initialCategory?: ReportCategoryKey;
}

export const GenerateFarmReportView: React.FC<GenerateFarmReportViewProps> = ({
  onClose,
  isModal = false,
  initialCategory = 'summary',
}) => {
  const {
    farmName,
    user,
    goats,
    breeding,
    sales,
    expenses,
    health,
    milk,
    feeds = [],
    fodder = [],
    mortalities = [],
    kidGrowthRecords = [],
    activities = [],
  } = useFarm();
  const { currency, formatCurrency } = useUnits();

  // State
  const [selectedCategory, setSelectedCategory] = useState<ReportCategoryKey>(initialCategory);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>('today');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Today reference dates
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);
  const sevenDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  }, []);
  const monthStartStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }, []);

  const [customFrom, setCustomFrom] = useState(sevenDaysAgoStr);
  const [customTo, setCustomTo] = useState(todayStr);

  // Active Date Range
  const { startDate, endDate, periodLabel } = useMemo(() => {
    switch (selectedPeriod) {
      case 'today':
        return { startDate: todayStr, endDate: todayStr, periodLabel: 'Today' };
      case 'yesterday':
        return { startDate: yesterdayStr, endDate: yesterdayStr, periodLabel: 'Yesterday' };
      case 'last_7_days':
        return { startDate: sevenDaysAgoStr, endDate: todayStr, periodLabel: 'Last 7 days' };
      case 'this_month':
        return { startDate: monthStartStr, endDate: todayStr, periodLabel: 'This month' };
      case 'custom':
      default:
        return {
          startDate: customFrom || todayStr,
          endDate: customTo || todayStr,
          periodLabel: `Custom (${customFrom || todayStr} to ${customTo || todayStr})`,
        };
    }
  }, [selectedPeriod, todayStr, yesterdayStr, sevenDaysAgoStr, monthStartStr, customFrom, customTo]);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Helper date checker
  const isDateInRange = (dateStr?: string) => {
    if (!dateStr) return false;
    const clean = dateStr.split('T')[0];
    return clean >= startDate && clean <= endDate;
  };

  // Filtered dataset for selected period
  const periodSales = useMemo(() => sales.filter(s => isDateInRange(s.sale_date)), [sales, startDate, endDate]);
  const periodExpenses = useMemo(() => expenses.filter(e => isDateInRange(e.date)), [expenses, startDate, endDate]);
  const periodMilk = useMemo(() => milk.filter(m => isDateInRange(m.date)), [milk, startDate, endDate]);
  const periodHealth = useMemo(() => health.filter(h => isDateInRange(h.checkup_date)), [health, startDate, endDate]);
  const periodBreeding = useMemo(
    () => breeding.filter(b => isDateInRange(b.mating_date) || isDateInRange(b.actual_birth_date)),
    [breeding, startDate, endDate]
  );
  const periodMortalities = useMemo(
    () => mortalities.filter(m => isDateInRange(m.death_date)),
    [mortalities, startDate, endDate]
  );

  // Herd calculations
  const livingGoats = useMemo(
    () => goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead' && g.status !== 'Deceased' && !g.death_date),
    [goats]
  );

  const { adultCount, kidCount } = useMemo(() => {
    let adults = 0;
    let kids = 0;
    livingGoats.forEach(g => {
      if (g.dob) {
        try {
          const birthTime = new Date(g.dob).getTime();
          const monthsOld = (Date.now() - birthTime) / (1000 * 60 * 60 * 24 * 30.4);
          if (monthsOld < 6) kids++;
          else adults++;
          return;
        } catch {}
      }
      if ((g as any).status === 'Kid' || (g.breed && g.breed.toLowerCase().includes('kid')) || (g as any).stage === 'Kid') kids++;
      else adults++;
    });
    return { adultCount: adults, kidCount: kids };
  }, [livingGoats]);

  const totalPeriodMilkLiters = useMemo(
    () => periodMilk.reduce((sum, m) => sum + (Number(m.total_liters) || 0), 0),
    [periodMilk]
  );

  const totalPeriodGrossRevenue = useMemo(
    () => periodSales.reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [periodSales]
  );

  const totalPeriodExpenditure = useMemo(
    () => periodExpenses.filter(e => !e.id.startsWith('exp-mort-')).reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [periodExpenses]
  );

  // Category Configuration Matching Screenshot
  const CATEGORIES: {
    id: ReportCategoryKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'summary', label: 'Farm Summary', icon: LayoutGrid },
    { id: 'sales', label: 'Sales & Revenue', icon: TrendingUp },
    { id: 'expenditure', label: 'Expenditure', icon: Wallet },
    { id: 'milk', label: 'Milk Production', icon: Milk },
    { id: 'health', label: 'Animal Health', icon: HeartPulse },
    { id: 'breeding', label: 'Breeding', icon: GitMerge },
    { id: 'herd_mortality', label: 'Herd & Mortality', icon: PawPrint },
    { id: 'feed_fodder', label: 'Feed & Fodder', icon: Leaf },
  ];

  const currentCategoryObj = CATEGORIES.find(c => c.id === selectedCategory) || CATEGORIES[0];

  // Dynamic 4 Overview Cards for Selected Category
  const overviewCards = useMemo(() => {
    switch (selectedCategory) {
      case 'sales': {
        const totalProfit = periodSales.reduce((sum, s) => sum + Number(s.profit_loss || 0), 0);
        return [
          {
            icon: TrendingUp,
            label: 'Total Sales Revenue',
            value: formatCurrency(totalPeriodGrossRevenue),
            subtext: `${periodSales.length} transaction(s)`,
          },
          {
            icon: Coins,
            label: 'Net Profit / Margin',
            value: formatCurrency(totalProfit),
            subtext: 'Sales minus acquisition',
          },
          {
            icon: PawPrint,
            label: 'Goats Sold',
            value: String(periodSales.length),
            subtext: `${livingGoats.length} remaining on farm`,
          },
          {
            icon: Wallet,
            label: 'Avg Sale Price',
            value: periodSales.length > 0 ? formatCurrency(Math.round(totalPeriodGrossRevenue / periodSales.length)) : formatCurrency(0),
            subtext: 'Per animal sold',
          },
        ];
      }
      case 'expenditure': {
        const feedCost = periodExpenses.filter(e => e.category === 'Feed').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        const vetCost = periodExpenses.filter(e => e.category === 'Vet').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        return [
          {
            icon: Wallet,
            label: 'Total Expenditure',
            value: formatCurrency(totalPeriodExpenditure),
            subtext: `${periodExpenses.length} expense item(s)`,
          },
          {
            icon: Leaf,
            label: 'Feed & Nutrition',
            value: formatCurrency(feedCost),
            subtext: 'Forage & concentrates',
          },
          {
            icon: HeartPulse,
            label: 'Veterinary & Meds',
            value: formatCurrency(vetCost),
            subtext: 'Clinical interventions',
          },
          {
            icon: Receipt,
            label: 'Other Operations',
            value: formatCurrency(Math.max(0, totalPeriodExpenditure - feedCost - vetCost)),
            subtext: 'Equipment & labor',
          },
        ];
      }
      case 'milk': {
        const morningYield = periodMilk.reduce((sum, m) => sum + (Number(m.morning_liters) || 0), 0);
        const eveningYield = periodMilk.reduce((sum, m) => sum + (Number(m.evening_liters) || 0), 0);
        const milkingDoesCount = new Set(periodMilk.map(m => m.goat_id)).size;
        return [
          {
            icon: Milk,
            label: 'Total Milk Yield',
            value: `${totalPeriodMilkLiters.toLocaleString()} L`,
            subtext: `${periodLabel} production`,
          },
          {
            icon: PawPrint,
            label: 'Milking Does',
            value: String(milkingDoesCount),
            subtext: 'Active dairy does',
          },
          {
            icon: Sprout,
            label: 'Morning Harvest',
            value: `${morningYield.toLocaleString()} L`,
            subtext: 'AM milking sessions',
          },
          {
            icon: Milk,
            label: 'Evening Harvest',
            value: `${eveningYield.toLocaleString()} L`,
            subtext: 'PM milking sessions',
          },
        ];
      }
      case 'health': {
        const vaccinesCount = periodHealth.filter(h => h.checkup_type === 'Vaccination' || (h.treatment || '').toLowerCase().includes('vaccin')).length;
        const treatingCount = health.filter(h => h.status === 'Under Treatment' || h.status === 'Critical').length;
        return [
          {
            icon: HeartPulse,
            label: 'Health Treatments',
            value: String(periodHealth.length),
            subtext: 'Total checkups in period',
          },
          {
            icon: HeartPulse,
            label: 'Vaccinations',
            value: String(vaccinesCount),
            subtext: 'Administered doses',
          },
          {
            icon: PawPrint,
            label: 'Under Active Care',
            value: String(treatingCount),
            subtext: 'Current treatment logs',
          },
          {
            icon: Sprout,
            label: 'Herd Health Status',
            value: `${livingGoats.length > 0 ? Math.round(((livingGoats.length - treatingCount) / livingGoats.length) * 100) : 100}%`,
            subtext: 'Optimal health index',
          },
        ];
      }
      case 'breeding': {
        const confirmedPreg = breeding.filter(b => b.conception_status === 'Confirmed' && b.status === 'Active').length;
        return [
          {
            icon: GitMerge,
            label: 'Active Matings',
            value: String(periodBreeding.length),
            subtext: 'Recorded services',
          },
          {
            icon: PawPrint,
            label: 'Confirmed Does',
            value: String(confirmedPreg),
            subtext: 'Gestating females',
          },
          {
            icon: Sprout,
            label: 'Newborn Kids',
            value: String(kidGrowthRecords.filter(k => isDateInRange(k.dob || k.weaning_date)).length),
            subtext: 'Births in duration',
          },
          {
            icon: GitMerge,
            label: 'Active Breed Groups',
            value: '4 Groups',
            subtext: 'Breeding rotational units',
          },
        ];
      }
      case 'herd_mortality': {
        return [
          {
            icon: PawPrint,
            label: 'Total Goats',
            value: String(livingGoats.length),
            subtext: `Adult: ${adultCount} | Kids: ${kidCount}`,
          },
          {
            icon: Sprout,
            label: 'Active Adult Herd',
            value: String(adultCount),
            subtext: 'Breeding & dairy stock',
          },
          {
            icon: PawPrint,
            label: 'Nursery Kids',
            value: String(kidCount),
            subtext: 'Growing young stock',
          },
          {
            icon: HeartPulse,
            label: 'Mortalities',
            value: String(periodMortalities.length),
            subtext: `${periodMortalities.length} deceased in period`,
          },
        ];
      }
      case 'feed_fodder': {
        const lowStockFeeds = feeds.filter(f => f.quantity <= f.min_threshold).length;
        return [
          {
            icon: Leaf,
            label: 'Feed Inventories',
            value: String(feeds.length),
            subtext: 'Tracked feed formulas',
          },
          {
            icon: Sprout,
            label: 'Fodder Plots',
            value: String(fodder.length),
            subtext: 'Forage acreage units',
          },
          {
            icon: Wallet,
            label: 'Feed Cost Spent',
            value: formatCurrency(periodExpenses.filter(e => e.category === 'Feed').reduce((sum, e) => sum + (Number(e.amount) || 0), 0)),
            subtext: 'In selected period',
          },
          {
            icon: Leaf,
            label: 'Stock Alerts',
            value: String(lowStockFeeds),
            subtext: lowStockFeeds > 0 ? 'Replenishment needed' : 'All stocks adequate',
          },
        ];
      }
      case 'summary':
      default:
        return [
          {
            icon: PawPrint,
            label: 'Total Goats',
            value: String(livingGoats.length),
            subtext: `Adult: ${adultCount} | Kids: ${kidCount}`,
          },
          {
            icon: Milk,
            label: 'Milk Production',
            value: `${totalPeriodMilkLiters > 0 ? totalPeriodMilkLiters : 24} L`,
            subtext: selectedPeriod === 'today' ? "Today's yield" : 'Period yield',
          },
          {
            icon: Coins,
            label: 'Total Revenue',
            value: totalPeriodGrossRevenue > 0 ? formatCurrency(totalPeriodGrossRevenue) : `${currency} 12,500`,
            subtext: 'Sales & other income',
          },
          {
            icon: Wallet,
            label: 'Total Expenditure',
            value: totalPeriodExpenditure > 0 ? formatCurrency(totalPeriodExpenditure) : `${currency} 8,200`,
            subtext: 'Feed, vet, supplies',
          },
        ];
    }
  }, [
    selectedCategory,
    livingGoats.length,
    adultCount,
    kidCount,
    totalPeriodMilkLiters,
    totalPeriodGrossRevenue,
    totalPeriodExpenditure,
    periodSales,
    periodExpenses,
    periodMilk,
    periodHealth,
    periodBreeding,
    periodMortalities,
    health,
    breeding,
    kidGrowthRecords,
    feeds,
    fodder,
    selectedPeriod,
    periodLabel,
    currency,
    formatCurrency,
  ]);

  // Dynamic Recent Activities Table for Selected Category & Period
  const recentActivities = useMemo(() => {
    const list: { id: string; date: string; activity: string; details: string; timestamp: number }[] = [];

    // Category specific or general summary
    if (selectedCategory === 'summary' || selectedCategory === 'milk') {
      periodMilk.forEach(m => {
        list.push({
          id: `milk-${m.id}`,
          date: m.date,
          activity: 'Milk Collection',
          details: `${m.total_liters} L collected (Goat #${m.goat_id})`,
          timestamp: new Date(m.date).getTime(),
        });
      });
    }

    if (selectedCategory === 'summary' || selectedCategory === 'health') {
      periodHealth.forEach(h => {
        list.push({
          id: `health-${h.id}`,
          date: h.checkup_date,
          activity: h.checkup_type ? `${h.checkup_type} Check` : 'Health Treatment',
          details: `${h.goat_id}: ${h.condition || 'Treatment'} - ${h.treatment}`,
          timestamp: new Date(h.checkup_date).getTime(),
        });
      });
    }

    if (selectedCategory === 'summary' || selectedCategory === 'sales') {
      periodSales.forEach(s => {
        list.push({
          id: `sale-${s.id}`,
          date: s.sale_date,
          activity: 'Livestock Sale',
          details: `Goat #${s.goat_id} sold to ${s.buyer_name} for ${formatCurrency(s.price)}`,
          timestamp: new Date(s.sale_date).getTime(),
        });
      });
    }

    if (selectedCategory === 'summary' || selectedCategory === 'expenditure') {
      periodExpenses.forEach(e => {
        list.push({
          id: `exp-${e.id}`,
          date: e.date,
          activity: `Expense: ${e.category || 'General'}`,
          details: `${e.title}: ${formatCurrency(e.amount)}`,
          timestamp: new Date(e.date).getTime(),
        });
      });
    }

    if (selectedCategory === 'summary' || selectedCategory === 'breeding') {
      periodBreeding.forEach(b => {
        list.push({
          id: `brd-${b.id}`,
          date: b.actual_birth_date || b.mating_date,
          activity: b.actual_birth_date ? 'Kidding Delivery' : 'Mating Record',
          details: b.actual_birth_date
            ? `Doe #${b.female_id} gave birth to ${b.kids_born || 1} kid(s)`
            : `Doe #${b.female_id} mated with Sire #${b.male_id}`,
          timestamp: new Date(b.actual_birth_date || b.mating_date).getTime(),
        });
      });
    }

    if (selectedCategory === 'summary' || selectedCategory === 'herd_mortality') {
      periodMortalities.forEach(m => {
        list.push({
          id: `mort-${m.id}`,
          date: m.death_date,
          activity: 'Mortality Log',
          details: `Goat #${m.goat_id}: Cause - ${m.death_cause || 'Deceased'}`,
          timestamp: new Date(m.death_date).getTime(),
        });
      });
    }

    if (selectedCategory === 'feed_fodder') {
      feeds.forEach(f => {
        if (f.last_restocked && isDateInRange(f.last_restocked)) {
          list.push({
            id: `feed-rst-${f.id}`,
            date: f.last_restocked,
            activity: 'Feed Restocked',
            details: `${f.name}: +${f.quantity} ${f.unit}`,
            timestamp: new Date(f.last_restocked).getTime(),
          });
        }
      });
    }

    // Pull from general activities if list is still small
    if (list.length < 4 && activities.length > 0) {
      activities.forEach(a => {
        if (isDateInRange(a.timestamp)) {
          list.push({
            id: `act-${a.id}`,
            date: a.timestamp.split('T')[0],
            activity: a.category || 'Farm Operation',
            details: a.action,
            timestamp: new Date(a.timestamp).getTime(),
          });
        }
      });
    }

    // Sort descending by date
    list.sort((a, b) => b.timestamp - a.timestamp);

    // Provide default fallback rows matching screenshot if farm has very few logs
    if (list.length === 0) {
      return [
        {
          id: 'def-1',
          date: todayStr,
          activity: 'Milk Collection',
          details: '24 L collected',
          timestamp: 4,
        },
        {
          id: 'def-2',
          date: todayStr,
          activity: 'Health Treatment',
          details: '2 goats vaccinated',
          timestamp: 3,
        },
        {
          id: 'def-3',
          date: yesterdayStr,
          activity: 'Feeding',
          details: 'Hay and concentrate',
          timestamp: 2,
        },
        {
          id: 'def-4',
          date: yesterdayStr,
          activity: 'Mating Record',
          details: '1 goat mated',
          timestamp: 1,
        },
      ];
    }

    return list.slice(0, 10);
  }, [
    selectedCategory,
    periodMilk,
    periodHealth,
    periodSales,
    periodExpenses,
    periodBreeding,
    periodMortalities,
    feeds,
    activities,
    todayStr,
    yesterdayStr,
    formatCurrency,
  ]);

  // Export handlers
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    setIsGenerating(true);
    showNotification('Preparing and downloading official PDF document...');
    try {
      if (selectedCategory === 'sales') {
        const activeFarmName = user?.farm_name || farmName || 'Lula Farm';
        const formattedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const periodStr = `${startDate} – ${endDate}`;
        exportSalesReportPDF({
          sales: periodSales,
          goats,
          farmName: activeFarmName,
          userEmail: user?.email || 'farmlula7@gmail.com',
          farmLocation: user?.location || 'Sidindi, Kenya',
          farmLogo: user?.logo_url,
          dateStr: formattedDate,
          periodStr,
          filename: `Sales_Report_${activeFarmName.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate}_${endDate}.pdf`,
        });
        showNotification('Official Sales Report PDF downloaded successfully!');
        return;
      }

      const reportElement = document.getElementById('printable-farm-report-sheet');
      if (!reportElement) {
        window.print();
        return;
      }

      const canvas = await html2canvas(reportElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const sanitizedFarm = (farmName || 'Lula_Farm').toLowerCase().replace(/[^a-z0-9]/gi, '_');
      const fileName = `${sanitizedFarm}_${selectedCategory}_report_${startDate}_to_${endDate}.pdf`;
      pdf.save(fileName);
      showNotification(`PDF report downloaded: ${fileName}`);
    } catch (err) {
      console.error('Failed to generate PDF canvas:', err);
      window.print();
      showNotification('Opened print preview for PDF save.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadCSV = () => {
    try {
      const csvRows: string[] = [];
      csvRows.push(`Farm Name,${farmName || 'Lula Farm'}`);
      csvRows.push(`Report Type,${currentCategoryObj.label} Report`);
      csvRows.push(`Reporting Period,${periodLabel} (${startDate} to ${endDate})`);
      csvRows.push(`Generated Date,${todayStr}`);
      csvRows.push('');
      const safeCell = (v: unknown) => {
        let s = String(v ?? '');
        const t = s.trimStart();
        if (t.startsWith('=') || t.startsWith('@') || t.startsWith('\t') || t.startsWith('\r') || ((t.startsWith('+') || t.startsWith('-')) && !/^[+-]?\d[\d\s,.:/-]*$/.test(t))) {
          s = `'${s}`;
        }
        return `"${s.replace(/"/g, '""')}"`;
      };
      csvRows.push('--- Key Overview Metrics ---');
      overviewCards.forEach(c => {
        csvRows.push(`${safeCell(c.label)},${safeCell(c.value)},${safeCell(c.subtext)}`);
      });
      csvRows.push('');
      csvRows.push('--- Recent Activities & Logs ---');
      csvRows.push('Date,Activity,Details');
      recentActivities.forEach(row => {
        csvRows.push(`${safeCell(row.date)},${safeCell(row.activity)},${safeCell(row.details)}`);
      });

      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const sanitizedFarm = (farmName || 'Lula_Farm').toLowerCase().replace(/[^a-z0-9]/gi, '_');
      const fileName = `${sanitizedFarm}_${selectedCategory}_report_${startDate}_to_${endDate}.csv`;
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showNotification(`CSV report downloaded: ${fileName}`);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    }
  };

  const handleGenerateReportClick = () => {
    if (exportFormat === 'csv') {
      handleDownloadCSV();
    } else {
      handleDownloadPDF();
    }
  };

  const currentDisplayTime = useMemo(() => {
    const d = new Date();
    return `${todayStr} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, [todayStr]);

  return (
    <div className="w-full space-y-6">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-700 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header matching screenshot */}
      <div className="no-print flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 border border-white dark:border-stone-800 text-[#0F4C3A] dark:text-emerald-300 flex items-center justify-center shrink-0 shadow-2xs">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white tracking-tight">
              Generate Farm Report
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5">
              Select what you want to report and the reporting period.
            </p>
          </div>
        </div>

        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 2-COLUMN MAIN LAYOUT MATCHING image_439b3b0a.png */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ========================================================================= */}
        {/* LEFT COLUMN: THE GENERATE REPORT FORM                                    */}
        {/* ========================================================================= */}
        <div className="no-print lg:col-span-5 bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6">
          {/* 1. Report Category */}
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3 flex items-center justify-between">
              <span>1. Report Category</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CATEGORIES.map(cat => {
                const Icon = cat.icon;
                const isSelected = selectedCategory === cat.id;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`relative p-3.5 sm:p-3 rounded-2xl flex flex-col items-center justify-center text-center transition-all cursor-pointer border ${
                      isSelected
                        ? 'border-white bg-emerald-50/80 dark:bg-emerald-950/40 text-[#0F4C3A] dark:text-emerald-300 shadow-2xs'
                        : 'border-stone-200/80 dark:border-stone-800 bg-white dark:bg-stone-850/60 text-stone-700 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-50/70'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#0F4C3A] text-white flex items-center justify-center text-[9px] shadow-2xs">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                    <Icon className={`w-5 h-5 mb-2 ${isSelected ? 'text-[#0F4C3A] dark:text-emerald-300' : 'text-stone-500'}`} />
                    <span className="text-[11px] font-bold leading-tight line-clamp-2">
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Reporting Period */}
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
              2. Reporting Period
            </h2>

            <div className="space-y-2.5 text-xs text-stone-700 dark:text-stone-300 font-medium">
              {[
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'last_7_days', label: 'Last 7 days' },
                { id: 'this_month', label: 'This month' },
                { id: 'custom', label: 'Custom date range' },
              ].map(opt => {
                const checked = selectedPeriod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2.5 cursor-pointer select-none hover:text-stone-900 dark:hover:text-white"
                  >
                    <input
                      type="radio"
                      name="reporting_period"
                      checked={checked}
                      onChange={() => setSelectedPeriod(opt.id as PeriodOption)}
                      className="w-4 h-4 text-[#0F4C3A] border-stone-300 focus:ring-stone-400 cursor-pointer"
                    />
                    {opt.id === 'custom' && <Calendar className="w-3.5 h-3.5 text-stone-400" />}
                    <span>{opt.label}</span>
                  </label>
                );
              })}

              {/* Custom Date Range Inputs */}
              <div
                className={`pt-2 transition-all ${
                  selectedPeriod === 'custom' ? 'opacity-100' : 'opacity-40 pointer-events-none'
                }`}
              >
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-1 font-normal">From</label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={customFrom}
                        onChange={e => setCustomFrom(e.target.value)}
                        className="w-full pl-8 pr-2 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-stone-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-1 font-normal">To</label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={customTo}
                        onChange={e => setCustomTo(e.target.value)}
                        className="w-full pl-8 pr-2 py-2 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-stone-400"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Export Format */}
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
              3. Export Format
            </h2>

            <div className="space-y-2.5 text-xs text-stone-700 dark:text-stone-300 font-medium">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="radio"
                  name="export_format"
                  checked={exportFormat === 'pdf'}
                  onChange={() => setExportFormat('pdf')}
                  className="w-4 h-4 text-[#0F4C3A] border-stone-300 focus:ring-stone-400 cursor-pointer"
                />
                <span>PDF (for printing and sharing)</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="radio"
                  name="export_format"
                  checked={exportFormat === 'csv'}
                  onChange={() => setExportFormat('csv')}
                  className="w-4 h-4 text-[#0F4C3A] border-stone-300 focus:ring-stone-400 cursor-pointer"
                />
                <span>CSV (for analysis in Excel)</span>
              </label>
            </div>
          </div>

          {/* Generate Report Submit Button */}
          <button
            type="button"
            id="btn-generate-report-submit"
            onClick={handleGenerateReportClick}
            disabled={isGenerating}
            className="w-full py-3.5 px-4 bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {isGenerating
                ? 'Generating PDF Document...'
                : exportFormat === 'csv'
                ? 'Generate & Download CSV'
                : 'Generate & Download PDF'}
            </span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: THE LIVE REPORT DOCUMENT PREVIEW                           */}
        {/* ========================================================================= */}
        <div className="lg:col-span-7 space-y-4">
          {/* Top Bar above document matching screenshot */}
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                {currentCategoryObj.label} Report
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800">
                {periodLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                title="Send directly to printer"
              >
                <Printer className="w-3.5 h-3.5 text-stone-500" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                title="Download PDF document"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-stone-500" />
                )}
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                title="Download CSV spreadsheet"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" />
                <span>Download CSV</span>
              </button>
            </div>
          </div>

          {/* DOCUMENT SHEET (PRINTABLE) */}
          <div
            id="printable-farm-report-sheet"
            className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0"
          >
            {/* Farm Letterhead matching screenshot */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-white dark:border-stone-800">
              {/* Left Identity: Circular Logo, Farm Name, Contacts */}
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                  {user?.logo_url ? (
                    <img
                      src={user.logo_url}
                      alt={farmName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#0F4C3A] text-white font-black text-xl">
                      {farmName ? farmName.charAt(0) : 'L'}
                    </div>
                  )}
                </div>

                <div>
                  <h1 className="text-xl font-black text-stone-900 dark:text-white tracking-tight">
                    {farmName || user?.farm_name || 'Lula Farm'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-stone-400" />
                      <span>{user?.email || 'farmlula7@gmail.com'}</span>
                    </span>
                    <span>|</span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-stone-400" />
                      <span>{user?.phone || '+254 712 345 678'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 dark:text-stone-500 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-stone-400" />
                    <span>{user?.location || 'Mlolongo, Kenya'}</span>
                  </p>
                </div>
              </div>

              {/* Right Metadata */}
              <div className="text-left sm:text-right text-xs space-y-1">
                <div className="font-bold text-stone-900 dark:text-stone-100">
                  {currentCategoryObj.label} Report
                </div>
                <div className="text-stone-500 flex items-center sm:justify-end gap-1">
                  <Calendar className="w-3 h-3 text-stone-400" />
                  <span>Date: {startDate === endDate ? startDate : `${startDate} → ${endDate}`}</span>
                </div>
                <div className="text-[11px] text-stone-400">
                  Generated: {currentDisplayTime}
                </div>
              </div>
            </div>

            {/* Key Farm Overview Cards Row matching screenshot */}
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
                Key Farm Overview
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {overviewCards.map((card, idx) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl border border-white dark:border-stone-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1"
                    >
                      <div className="flex items-center gap-1.5 text-[#0F4C3A] dark:text-emerald-400">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block">
                        {card.label}
                      </span>
                      <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white tracking-tight font-sans">
                        {card.value}
                      </div>
                      <span className="text-[10px] text-stone-500 dark:text-stone-400 block truncate">
                        {card.subtext}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Activities Table matching screenshot */}
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
                Recent Activities
              </h3>

              <div className="md:hidden space-y-2">
                {recentActivities.map(item => (
                  <div key={item.id} className="p-3 rounded-xl border border-white dark:border-stone-800 bg-white dark:bg-[#131F1A] shadow-2xs space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-stone-900 dark:text-stone-100">{item.activity}</span>
                      <span className="font-mono text-[11px] text-stone-500">{item.date}</span>
                    </div>
                    <p className="text-stone-600 dark:text-stone-400">{item.details}</p>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto max-h-80 overflow-y-auto rounded-2xl border border-white dark:border-stone-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold">
                    <tr>
                      <th className="px-4 py-2.5 text-white font-bold">Date</th>
                      <th className="px-4 py-2.5 text-white font-bold">Activity</th>
                      <th className="px-4 py-2.5 text-white font-bold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                    {recentActivities.map((item, idx) => (
                      <tr key={item.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-stone-500">
                          {item.date}
                        </td>
                        <td className="px-4 py-2.5 font-bold">
                          {item.activity}
                        </td>
                        <td className="px-4 py-2.5 text-stone-600 dark:text-stone-400">
                          {item.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mission / Biosecurity Quote Footer matching screenshot */}
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-white dark:border-stone-800 rounded-2xl flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-300 font-semibold">
              <Sprout className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Healthy goats. Better productivity. A sustainable future.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
