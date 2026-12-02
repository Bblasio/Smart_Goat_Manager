import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { FinancialTrackingModule } from '../components/FinancialTrackingModule';
import { FarmReportModal } from '../components/FarmReportModal';
import { GenerateFarmReportView } from '../components/GenerateFarmReportView';
import { FarmAdvisorView } from '../components/FarmAdvisorView';
import { StatCard } from '../components/StatCard';
import { Pagination } from '../components/Pagination';
import { GoatRecord, HealthRecord } from '../types';
import { getUnifiedMedicalTreatmentSummary, getSoldOrDeadIdentifiers } from '../utils/healthMetricsHelper';
import {
  PawPrint,
  ChevronDown,
  ChevronUp,
  Award,
  AlertTriangle,
  TrendingUp,
  BrainCircuit,
  Lightbulb,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Download,
  FileText,
  DollarSign,
  Stethoscope,
  Printer,
  ClipboardList,
  Search,
  X,
  Eye
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

interface ReportsViewProps {
  initialTab?: 'sales' | 'expenses' | 'analytics' | 'analytical' | 'farm_advisor';
  onNavigate?: (tab: any, subTab?: string) => void;
  onSelectGoatRecord?: (goat: GoatRecord) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  initialTab = 'sales',
  onNavigate,
  onSelectGoatRecord,
}) => {
  const { farmName, user, goats, breeding, sales, expenses, health, milk, workers, kidGrowthRecords = [], mortalities = [], feeds = [], fodder = [], medications = [], activeRole } = useFarm();
  const { currency, weightUnit, formatCurrency, formatWeight } = useUnits();

  const normalizeSection = (tab?: string): 'sales' | 'expenses' | 'analytics' | 'farm_advisor' => {
    if (activeRole === 'Staff') {
      return tab === 'expenses' ? 'expenses' : 'sales';
    }
    if (tab === 'farm_advisor' && activeRole === 'Owner') return 'farm_advisor';
    if (tab === 'expenses') return 'expenses';
    if (tab === 'analytics' || tab === 'analytical') return 'analytics';
    return 'sales';
  };

  const [activeSection, setActiveSection] = useState<'sales' | 'expenses' | 'analytics' | 'farm_advisor'>(() => normalizeSection(initialTab));

  React.useEffect(() => {
    if (initialTab) {
      setActiveSection(normalizeSection(initialTab));
    }
  }, [initialTab, activeRole]);

  // Collapsible section states
  const [expandFinancialTracking, setExpandFinancialTracking] = useState(true);
  const [expandHealthOverview, setExpandHealthOverview] = useState(true);
  const [expandBreedingOverview, setExpandBreedingOverview] = useState(true);
  const [expandPredictedBirths, setExpandPredictedBirths] = useState(true);
  const [expandAnomalyDetection, setExpandAnomalyDetection] = useState(true);
  const [expandRevenueForecast, setExpandRevenueForecast] = useState(true);
  const [expandFarmRecommendations, setExpandFarmRecommendations] = useState(true);
  const [expandFarmSummary, setExpandFarmSummary] = useState(true);

  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [modalInitialCategory, setModalInitialCategory] = useState<'summary' | 'sales' | 'expenditure' | 'milk' | 'health' | 'breeding'>('summary');
  const [selectedHealthRecordForModal, setSelectedHealthRecordForModal] = useState<HealthRecord | null>(null);

  const openReportModalWithCategory = (category: 'summary' | 'sales' | 'expenditure' | 'milk' | 'health' | 'breeding') => {
    setModalInitialCategory(category);
    setIsReportModalOpen(true);
  };

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '""';
    let str = String(val);
    const trimmed = str.trimStart();
    if (
      trimmed.startsWith('=') ||
      trimmed.startsWith('@') ||
      trimmed.startsWith('\t') ||
      trimmed.startsWith('\r') ||
      ((trimmed.startsWith('+') || trimmed.startsWith('-')) && !/^[+-]?\d[\d\s,.:/-]*$/.test(trimmed))
    ) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const handleDownloadReport = (format: 'all' | 'sales' | 'gestation' | 'inventory' | 'financial' | 'herd_health' | 'herd' | 'health' = 'herd_health') => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dateReadable = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    let csv = '';

    const totalGrossSales = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const totalSalesBuyingCost = sales.reduce((sum, s) => {
      const cleanTag = (s.goat_id || '').trim().toUpperCase();
      const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === s.goat_id);
      return sum + Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    }, 0);
    // Total revenue when calculating report is net profit from sales
    const totalRev = totalGrossSales - totalSalesBuyingCost;
    const totalOperatingExp = expenses.filter(e => !e.id.startsWith('exp-mort-')).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const handledMortTags = new Set<string>();
    let totalMortalityLoss = 0;
    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      handledMortTags.add(cleanTag);
      const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id);
      totalMortalityLoss += Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    });
    goats.filter(g => g.status === 'Dead' && !handledMortTags.has((g.tag_number || '').trim().toUpperCase())).forEach(dg => {
      totalMortalityLoss += Number(dg.purchase_price || 0);
    });
    const totalExp = totalOperatingExp + totalMortalityLoss;
    const netProfit = totalRev - totalExp;

    if (format === 'all' || format === 'herd_health') {
      csv += `# SMART GOAT MANAGEMENT - ${farmName.toUpperCase()} EXPORT\n`;
      csv += `# Generated Date: ${dateReadable} at ${new Date().toLocaleTimeString()}\n`;
      csv += `# Farm Owner: ${user?.owner_name || 'Registered Farm Manager'}\n`;
      csv += `# Location: ${user?.location || 'Main Farm'}\n`;
      csv += `# Total Registered Goats: ${goats.length}\n`;
      csv += `# Total Health Records: ${health.length}\n`;
      if (format === 'all') {
        csv += `# Total Sales Receipts: ${formatCurrency(totalGrossSales)}\n`;
        csv += `# Total Buying Cost: ${formatCurrency(totalSalesBuyingCost)}\n`;
        csv += `# Total Revenue (Net Profit from Sales): ${formatCurrency(totalRev)}\n`;
        csv += `# Total Operating Expenses: ${formatCurrency(totalOperatingExp)}\n`;
        csv += `# Livestock Mortality Losses: ${formatCurrency(totalMortalityLoss)}\n`;
        csv += `# Net Farm Profit: ${formatCurrency(netProfit)}\n`;
      }
      csv += `\n`;
    }

    // 1. HERD INVENTORY SECTION
    if (format === 'all' || format === 'herd_health' || format === 'herd' || format === 'inventory') {
      if (format === 'herd') {
        csv += `# ${farmName.toUpperCase()} - HERD LIVESTOCK INVENTORY\n`;
        csv += `# Export Date: ${dateReadable}\n`;
        csv += `# Total Registered Goats: ${goats.length}\n\n`;
      }
      csv += `--- HERD LIVESTOCK INVENTORY ---\n`;
      csv += ['Goat Tag ID', 'Name / Alias', 'Breed', 'Gender', 'Date of Birth', 'Weight (kg)', 'Current Status', 'Registration Date'].map(escapeCsv).join(',') + '\n';
      if (goats.length === 0) {
        csv += ['No goats registered in herd', '', '', '', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        goats.forEach(g => {
          csv += [
            g.tag_number,
            g.name || '—',
            g.breed,
            g.gender,
            g.dob,
            g.weight_kg != null ? g.weight_kg : '—',
            g.status || 'Active',
            g.created_at || '—',
          ].map(escapeCsv).join(',') + '\n';
        });
      }
      csv += '\n';
    }

    // 2. HEALTH & MEDICAL SECTION
    if (format === 'all' || format === 'herd_health' || format === 'health' || format === 'inventory') {
      if (format === 'health') {
        csv += `# ${farmName.toUpperCase()} - VETERINARY & HEALTH RECORDS\n`;
        csv += `# Export Date: ${dateReadable}\n`;
        csv += `# Total Health Interventions: ${health.length}\n\n`;
      }
      csv += `--- VETERINARY & HEALTH RECORDS ---\n`;
      csv += [
        'Health ID',
        'Goat Tag ID',
        'Checkup Date',
        'Diagnosis / Condition',
        'Treatment Administered',
        'Health Status',
        'Checkup Type',
        'Attending Vet',
        'Pregnant',
        'Fetal Age (Days)',
      ].map(escapeCsv).join(',') + '\n';
      if (health.length === 0) {
        csv += ['No health records registered', '', '', '', '', '', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        health.forEach(h => {
          csv += [
            h.id,
            h.goat_id,
            h.checkup_date,
            h.condition,
            h.treatment,
            h.status || 'Healthy',
            h.checkup_type || 'Routine',
            h.vet_name || '—',
            h.is_pregnant ? 'Yes' : 'No',
            h.fetal_age_days != null ? h.fetal_age_days : '—',
          ].map(escapeCsv).join(',') + '\n';
        });
      }
      csv += '\n';
    }

    // 3. FINANCIAL EXPENSES
    if (format === 'all' || format === 'financial') {
      if (format === 'financial') {
        csv += `# ${farmName.toUpperCase()} - FINANCIAL LEDGER & OPERATING EXPENSES\n`;
        csv += `# Export Date: ${dateReadable}\n`;
        csv += `# Total Sales Receipts: ${formatCurrency(totalGrossSales)}\n`;
        csv += `# Total Buying Cost: ${formatCurrency(totalSalesBuyingCost)}\n`;
        csv += `# Total Revenue (Net Profit from Sales): ${formatCurrency(totalRev)}\n`;
        csv += `# Total Operating Expenses: ${formatCurrency(totalOperatingExp)}\n`;
        csv += `# Livestock Mortality Losses: ${formatCurrency(totalMortalityLoss)}\n`;
        csv += `# Net Farm Profit: ${formatCurrency(netProfit)}\n\n`;
      }
      csv += `--- OPERATING EXPENSES (FEED, VET, EQUIPMENT, LABOR) ---\n`;
      csv += ['Expense ID', 'Category', 'Description / Item', `Amount (${currency})`, 'Date', 'Receipt Number', 'Notes'].map(escapeCsv).join(',') + '\n';
      if (expenses.length === 0) {
        csv += ['No expenses recorded', '', '', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        expenses.forEach(e => {
          csv += [e.id, e.category, e.title, e.amount, e.date || '—', e.receipt_number || '—', e.notes || '—'].map(escapeCsv).join(',') + '\n';
        });
      }
      csv += '\n';
    }

    // 4. SALES & REVENUE
    if (format === 'all' || format === 'sales') {
      if (format === 'sales') {
        csv += `# ${farmName.toUpperCase()} - SALES TRANSACTIONS\n`;
        csv += `# Export Date: ${dateReadable}\n`;
        csv += `# Gross Sales Receipts: ${formatCurrency(totalGrossSales)}\n`;
        csv += `# Total Buying Cost: ${formatCurrency(totalSalesBuyingCost)}\n`;
        csv += `# Total Revenue (Net Profit from Sales): ${formatCurrency(totalRev)}\n\n`;
      }
      csv += `--- SALES & REVENUE TRANSACTIONS ---\n`;
      csv += ['Sale ID', 'Goat Tag ID', 'Group', 'Seller / Origin', `Purchase Cost (${currency})`, `Sale Price (${currency})`, `Profit / Loss (${currency})`, 'Buyer Name', 'Sale Date'].map(escapeCsv).join(',') + '\n';
      if (sales.length === 0) {
        csv += ['No sales recorded', '', '', '', '', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        sales.forEach(s => {
          const matchedGoat = goats.find(g => (g.tag_number || '').toUpperCase() === (s.goat_id || '').toUpperCase() || g.id === s.goat_id);
          const pCost = s.purchase_price ?? matchedGoat?.purchase_price ?? 0;
          const pLoss = s.profit_loss ?? (s.price - pCost);
          const seller = s.seller_name || matchedGoat?.seller_name || '—';
          const group = s.group || matchedGoat?.group || '—';
          csv += [s.id, s.goat_id, group, seller, pCost, s.price, pLoss, s.buyer_name || '—', s.sale_date || '—'].map(escapeCsv).join(',') + '\n';
        });
      }
      csv += '\n';
    }

    // 5. BREEDING & GESTATION
    if (format === 'all' || format === 'gestation') {
      csv += `--- BREEDING & PREDICTED GESTATION RECORDS ---\n`;
      csv += ['Breeding ID', 'Female Tag', 'Male Buck Tag', 'Mating Date', 'Expected Kidding Date', 'Gestation Days', 'Status', 'Kids Born', 'Clinical Notes'].map(escapeCsv).join(',') + '\n';
      if (breeding.length === 0) {
        csv += ['No breeding records', '', '', '', '', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        breeding.forEach(b => {
          csv += [
            b.id,
            b.female_id,
            b.male_id,
            b.mating_date,
            b.expected_birth || '—',
            b.gestation_days || 150,
            b.status || 'Active',
            b.kids_born != null ? b.kids_born : '—',
            b.notes || '—',
          ].map(escapeCsv).join(',') + '\n';
        });
      }
      csv += '\n';
    }

    if (format === 'all') {
      if (milk.length > 0) {
        csv += `--- MILK YIELD PRODUCTION ---\n`;
        csv += ['Log ID', 'Goat Tag ID', 'Date', 'Morning Liters', 'Evening Liters', 'Total Liters'].map(escapeCsv).join(',') + '\n';
        milk.forEach(m => {
          csv += [m.id, m.goat_id, m.date, m.morning_liters, m.evening_liters, m.total_liters].map(escapeCsv).join(',') + '\n';
        });
        csv += '\n';
      }

      if (workers.length > 0) {
        csv += `--- FARM STAFF & WORKERS ---\n`;
        csv += ['Staff ID', 'Full Name', 'Phone Contact', 'Station / Location'].map(escapeCsv).join(',') + '\n';
        workers.forEach(w => {
          csv += [w.id, w.full_name, w.phone || '—', w.location || '—'].map(escapeCsv).join(',') + '\n';
        });
        csv += '\n';
      }

      if (kidGrowthRecords.length > 0) {
        csv += `--- KIDS & WEANERS REGISTRY ---\n`;
        csv += ['Kid Tag', 'Name', 'Dam Tag', 'Sire Tag', 'Gender', 'DOB', 'Birth Weight (kg)', 'Weaning / 30d Weight (kg)', 'Status'].map(escapeCsv).join(',') + '\n';
        kidGrowthRecords.forEach(k => {
          csv += [k.kid_tag, k.kid_name || '—', k.dam_tag || '—', k.sire_tag || '—', k.gender || '—', k.dob || '—', k.birth_weight_kg ?? '—', k.weaning_weight_kg ?? k.thirty_day_weight_kg ?? '—', k.status || 'Nursing'].map(escapeCsv).join(',') + '\n';
        });
        csv += '\n';
      }

      if (mortalities.length > 0) {
        csv += `--- MORTALITY & LIVESTOCK ASSET LOSS RECORDS ---\n`;
        csv += ['Record ID', 'Goat Tag', 'Group', 'Seller / Origin', `Purchase Price / Loss (${currency})`, 'Date of Death', 'Cause of Death', 'Breed', 'Age at Death', 'Examiner / Vet'].map(escapeCsv).join(',') + '\n';
        mortalities.forEach(m => {
          const matchedGoat = goats.find(g => (g.tag_number || '').toUpperCase() === (m.goat_id || '').toUpperCase() || g.id === m.goat_id);
          const loss = m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0;
          const seller = m.seller_name || matchedGoat?.seller_name || '—';
          const grp = m.group || matchedGoat?.group || '—';
          csv += [m.id, m.goat_id, grp, seller, loss, m.death_date, m.death_cause, m.breed || '—', m.death_age || '—', m.death_examiner || '—'].map(escapeCsv).join(',') + '\n';
        });
        csv += '\n';
      }

      if (feeds.length > 0 || fodder.length > 0 || medications.length > 0) {
        csv += `--- FEED, FORAGE & MEDICATION INVENTORY ---\n`;
        csv += ['Type', 'Item Name', 'Category', 'Current Quantity', 'Unit', 'Min Threshold', 'Status'].map(escapeCsv).join(',') + '\n';
        feeds.forEach(f => {
          csv += ['Feed Stock', f.name, f.category, f.quantity, f.unit, f.min_threshold, f.quantity <= f.min_threshold ? 'Low Stock' : 'Stocked'].map(escapeCsv).join(',') + '\n';
        });
        fodder.forEach(f => {
          csv += ['Forage / Fodder', f.name, f.fodder_type, f.quantity, f.unit, f.min_threshold, f.quantity <= f.min_threshold ? 'Low Reserve' : 'Stocked'].map(escapeCsv).join(',') + '\n';
        });
        medications.forEach(m => {
          csv += ['Medication', m.name, m.category, m.quantity, m.unit, m.min_threshold, m.quantity <= m.min_threshold ? 'Low Stock' : 'Stocked'].map(escapeCsv).join(',') + '\n';
        });
        csv += '\n';
      }
    }

    // Trigger instant browser download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const sanitizedFarm = farmName.replace(/[^a-z0-9]/gi, '_').toLowerCase();

    let downloadFilename = `${sanitizedFarm}_farm_report_${timestamp.slice(0, 10)}.csv`;
    let successText = 'Farm report exported to CSV successfully!';

    if (format === 'herd_health') {
      downloadFilename = `${sanitizedFarm}_herd_and_health_records_${timestamp.slice(0, 10)}.csv`;
      successText = `Herd and health records exported to CSV (${goats.length} goats, ${health.length} health logs)!`;
    } else if (format === 'herd') {
      downloadFilename = `${sanitizedFarm}_herd_inventory_${timestamp.slice(0, 10)}.csv`;
      successText = `Herd records exported to CSV (${goats.length} goats)!`;
    } else if (format === 'health') {
      downloadFilename = `${sanitizedFarm}_health_records_${timestamp.slice(0, 10)}.csv`;
      successText = `Health records exported to CSV (${health.length} logs)!`;
    } else if (format === 'financial') {
      downloadFilename = `${sanitizedFarm}_financial_ledger_${timestamp.slice(0, 10)}.csv`;
      successText = 'Financial ledger exported to CSV successfully!';
    } else if (format === 'sales') {
      downloadFilename = `${sanitizedFarm}_sales_transactions_${timestamp.slice(0, 10)}.csv`;
      successText = 'Sales transactions exported to CSV successfully!';
    } else if (format === 'gestation') {
      downloadFilename = `${sanitizedFarm}_gestation_calendar_${timestamp.slice(0, 10)}.csv`;
      successText = 'Breeding & gestation calendar exported to CSV successfully!';
    }

    link.setAttribute('download', downloadFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    setShowExportMenu(false);
    setDownloadSuccess(successText);
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  // 1. Predicted Birth Dates (Strictly from the confirmed active list on pregnancy & kidding records)
  const confirmedBreedingList = breeding.filter(b => 
    (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
    (b.status === 'Active' || !b.status) &&
    !b.actual_birth_date
  );

  const awaitingConfirmationBreeding = breeding.filter(b => b.conception_status === 'Pending' || b.conception_status === 'Suspected' || !b.conception_status);
  const deliveredBreedingList = breeding.filter(b => b.status === 'Delivered' || Boolean(b.actual_birth_date));
  const failedBreedingList = breeding.filter(b => b.conception_status === 'Failed' || b.status === 'Failed');
  const totalKidsBornFromBreeding = deliveredBreedingList.reduce((acc, curr) => acc + (curr.kids_born || 1), 0);
  const activeKidsCount = (kidGrowthRecords || []).filter(k => k.status !== 'Sold' && (k as any).status !== 'Dead').length;
  const conceptionRate = breeding.length > 0
    ? Math.round(((confirmedBreedingList.length + deliveredBreedingList.length) / breeding.length) * 100)
    : 100;

  const predictedBirthsList = confirmedBreedingList
    .map(b => {
      if (!b.expected_birth && !b.mating_date) return null;
      let expDate: Date;
      if (b.expected_birth) {
        expDate = new Date(b.expected_birth);
      } else {
        expDate = new Date(b.mating_date);
        expDate.setDate(expDate.getDate() + 150);
      }
      const expMidnight = new Date(expDate.getFullYear(), expDate.getMonth(), expDate.getDate()).getTime();
      const daysLeft = Math.ceil((expMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
      return {
        femaleId: b.female_id,
        maleId: b.male_id,
        matingDate: b.mating_date,
        expectedBirthFormatted: expDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        daysLeft,
        isOverdue: daysLeft < 0,
        isDueSoon: daysLeft >= 0 && daysLeft <= 7,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const dueSoonBirths = predictedBirthsList.filter(b => b.isDueSoon);
  const overdueBirths = predictedBirthsList.filter(b => b.isOverdue);

  // 3. Statistical Anomaly Detection (Statistical Outlier Model on sales)
  let anomalies: typeof sales = [];
  if (sales.length >= 3) {
    const prices = sales.map(s => s.price);
    const mean = prices.reduce((acc, p) => acc + p, 0) / prices.length;
    const stdDev = Math.sqrt(
      prices.reduce((acc, p) => acc + Math.pow(p - mean, 2), 0) / prices.length
    );
    // Flag items > 1.3 std deviations away from mean (mimicking outlier detection)
    anomalies = sales.filter(s => Math.abs(s.price - mean) > 1.3 * (stdDev || 1));
  }

  // 4. Trend Projection: Predict Future Revenue (Linear Regression)
  // Aggregate sales by month
  const monthlyRevenueMap: Record<string, number> = {};
  sales.forEach(s => {
    if (!s.sale_date) return;
    try {
      const d = new Date(s.sale_date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyRevenueMap[key] = (monthlyRevenueMap[key] || 0) + s.price;
    } catch {
      // ignore
    }
  });

  const sortedMonthKeys = Object.keys(monthlyRevenueMap).sort();
  const historicalData = sortedMonthKeys.map((key, index) => {
    const [year, month] = key.split('-');
    const dateObj = new Date(parseInt(year), parseInt(month) - 1, 1);
    const label = dateObj.toLocaleString('default', { month: 'short', year: '2-digit' });
    return {
      t: index,
      label,
      revenue: monthlyRevenueMap[key],
    };
  });

  // Calculate Linear Regression if we have at least 2 data points
  let forecastRows: { month: string; predictedRevenue: number }[] = [];
  let forecastChartData: any[] = [];

  if (historicalData.length >= 2) {
    const n = historicalData.length;
    const sumX = historicalData.reduce((acc, d) => acc + d.t, 0);
    const sumY = historicalData.reduce((acc, d) => acc + d.revenue, 0);
    const sumXY = historicalData.reduce((acc, d) => acc + d.t * d.revenue, 0);
    const sumX2 = historicalData.reduce((acc, d) => acc + d.t * d.t, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX || 1);
    const intercept = (sumY - slope * sumX) / n;

    // Project next 3 months
    forecastRows = [1, 2, 3].map(i => {
      const futureT = n - 1 + i;
      const pred = Math.max(0, Math.round(slope * futureT + intercept));
      return {
        month: `Next Month +${i}`,
        predictedRevenue: pred,
      };
    });

    forecastChartData = [
      ...historicalData.map(d => ({
        name: d.label,
        ActualRevenue: d.revenue,
        ForecastRevenue: null,
      })),
      ...forecastRows.map(f => ({
        name: f.month,
        ActualRevenue: null,
        ForecastRevenue: f.predictedRevenue,
      })),
    ];
  }

  // Fast goat lookup map
  const goatMap = React.useMemo(() => {
    const map = new Map<string, typeof goats[0]>();
    goats.forEach(g => {
      if (g.tag_number) map.set(g.tag_number.trim().toUpperCase(), g);
      if (g.id) map.set(g.id.trim().toUpperCase(), g);
    });
    return map;
  }, [goats]);

  // 5. Smart Recommendations & Accurate Clinical / Herd Status Evaluation
  const soldOrDeadSet = React.useMemo(() => {
    return getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords);
  }, [goats, sales, mortalities, kidGrowthRecords]);

  const activeOnFarmGoats = React.useMemo(() => {
    return goats.filter(g => {
      const tag = (g.tag_number || '').trim().toUpperCase();
      const id = (g.id || '').trim().toUpperCase();
      return g.status !== 'Dead' && g.status !== 'Sold' && !soldOrDeadSet.has(tag) && !soldOrDeadSet.has(id);
    });
  }, [goats, soldOrDeadSet]);

  const totalGoats = activeOnFarmGoats.length;
  const activeNurseryKids = kidGrowthRecords.filter(k => k.status !== 'Sold' && (k as any).status !== 'Dead');
  const totalGrossSalesAmount = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const totalSalesAcquisitionCost = sales.reduce((sum, s) => {
    const cleanTag = (s.goat_id || '').trim().toUpperCase();
    const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === s.goat_id);
    return sum + Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
  }, 0);
  // Total revenue is net profit from sales (gross sales minus acquisition price; 0 for kids)
  const totalSalesAmount = totalGrossSalesAmount - totalSalesAcquisitionCost;
  const totalExpensesAmount = expenses.filter(e => !e.id.startsWith('exp-mort-')).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalMortalityLossesAmount = React.useMemo(() => {
    const handled = new Set<string>();
    let sum = 0;
    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      handled.add(cleanTag);
      const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id);
      sum += Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    });
    goats.filter(g => g.status === 'Dead' && !handled.has((g.tag_number || '').trim().toUpperCase())).forEach(dg => {
      sum += Number(dg.purchase_price || 0);
    });
    return sum;
  }, [mortalities, goats]);
  const netCashFlow = totalSalesAmount - (totalExpensesAmount + totalMortalityLossesAmount);
  const avgPricePerGoat = sales.length > 0 ? Math.round(totalGrossSalesAmount / sales.length) : 0;

  // Synchronized clinical summary strictly matching HealthCareView & healthMetricsHelper
  const unifiedHealthSummary = React.useMemo(() => {
    return getUnifiedMedicalTreatmentSummary(goats, health, sales, mortalities, kidGrowthRecords);
  }, [goats, health, sales, mortalities, kidGrowthRecords]);

  const underTreatmentRecords = unifiedHealthSummary.activeTreatmentRecords;
  const quarantinedGoats = unifiedHealthSummary.quarantinedGoats;
  const activeSickOrTreatedLabels = unifiedHealthSummary.combinedCareLabels;

  // Breakdown of clinical records
  const routineCheckupRecords = React.useMemo(() => {
    return health.filter(
      h =>
        h.checkup_type === 'Routine' ||
        (!h.checkup_type && h.status !== 'Under Treatment' && h.status !== 'Critical')
    );
  }, [health]);

  const vaccinationRecords = React.useMemo(() => {
    return health.filter(
      h =>
        h.checkup_type === 'Vaccination' ||
        (h.treatment && (h.treatment.toLowerCase().includes('vaccin') || h.treatment.toLowerCase().includes('cd/t')))
    );
  }, [health]);

  const clinicalTreatmentRecords = React.useMemo(() => {
    return health.filter(
      h =>
        h.checkup_type === 'Illness' ||
        h.checkup_type === 'Deworming' ||
        h.status === 'Under Treatment' ||
        h.status === 'Critical' ||
        h.status === 'Observation'
    );
  }, [health]);

  const pregnancyExamRecords = React.useMemo(() => {
    return health.filter(
      h =>
        h.checkup_type === 'Pregnancy Check' ||
        (h.condition && (h.condition.toLowerCase().includes('pregnancy') || h.condition.toLowerCase().includes('ultrasound') || h.condition.toLowerCase().includes('gestat'))) ||
        (h.treatment && h.treatment.toLowerCase().includes('gestat'))
    );
  }, [health]);

  // Unified Mortality & Herd Survival Metrics
  const deadGoatsFromHerd = goats.filter(g => g.status === 'Dead');
  const recordedDeadTagSet = new Set(mortalities.map(m => (m.goat_id || '').trim().toUpperCase()));
  const unrecordedDeadGoats = deadGoatsFromHerd.filter(g => !recordedDeadTagSet.has((g.tag_number || '').trim().toUpperCase()));
  const totalMortalityCount = mortalities.length + unrecordedDeadGoats.length;
  const totalRegisteredHerd = Math.max(goats.length, activeOnFarmGoats.length + sales.length + totalMortalityCount);
  const annualMortalityRate = totalRegisteredHerd > 0
    ? Number(((totalMortalityCount / totalRegisteredHerd) * 100).toFixed(1))
    : 0;
  const herdSurvivalRate = Number((100 - annualMortalityRate).toFixed(1));
  const vetExpensesTotal = expenses
    .filter(e => e.category === 'Vet')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Detailed Breeding & Reproductive Breakdown
  const confirmedBreedingDoeSet = React.useMemo(() => {
    const set = new Set<string>();
    confirmedBreedingList.forEach(b => {
      if (b.female_id) set.add(b.female_id.trim().toUpperCase());
    });
    activeOnFarmGoats.forEach(g => {
      if (g.status === 'Pregnant' && g.gender?.toLowerCase().startsWith('f')) {
        const cleanTag = (g.tag_number || '').trim().toUpperCase();
        if (cleanTag) set.add(cleanTag);
      }
    });
    return set;
  }, [confirmedBreedingList, activeOnFarmGoats]);

  const activeConfirmedBreedingCount = confirmedBreedingDoeSet.size;
  const breedingDoesCount = activeOnFarmGoats.filter(g => g.gender?.toLowerCase().startsWith('f')).length;
  const breedingDoeRatio = breedingDoesCount > 0 ? (activeConfirmedBreedingCount / breedingDoesCount) : 0;

  // Clinical Table Controls & Pagination
  const [clinicalTabFilter, setClinicalTabFilter] = useState<'all' | 'routine' | 'vaccination' | 'treatment' | 'pregnancy'>('all');
  const [clinicalSearchQuery, setClinicalSearchQuery] = useState('');
  const [clinicalPage, setClinicalPage] = useState(1);
  const [clinicalPageSize, setClinicalPageSize] = useState<number | 'all'>(15);

  const sortedAndFilteredHealth = React.useMemo(() => {
    let list = [...health];

    // Filter by clinical category
    if (clinicalTabFilter === 'routine') {
      list = routineCheckupRecords;
    } else if (clinicalTabFilter === 'vaccination') {
      list = vaccinationRecords;
    } else if (clinicalTabFilter === 'treatment') {
      list = clinicalTreatmentRecords;
    } else if (clinicalTabFilter === 'pregnancy') {
      list = pregnancyExamRecords;
    }

    // Filter by search query
    if (clinicalSearchQuery.trim()) {
      const q = clinicalSearchQuery.toLowerCase().trim();
      list = list.filter(h =>
        h.goat_id.toLowerCase().includes(q) ||
        h.condition.toLowerCase().includes(q) ||
        h.treatment.toLowerCase().includes(q) ||
        (h.vet_name && h.vet_name.toLowerCase().includes(q)) ||
        ((h as any).administered_by && (h as any).administered_by.toLowerCase().includes(q))
      );
    }

    // Sort chronologically descending (newest clinical logs first)
    return list.sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
  }, [health, clinicalTabFilter, clinicalSearchQuery, routineCheckupRecords, vaccinationRecords, clinicalTreatmentRecords, pregnancyExamRecords]);

  const totalClinicalPages = clinicalPageSize === 'all'
    ? 1
    : Math.max(1, Math.ceil(sortedAndFilteredHealth.length / clinicalPageSize));

  React.useEffect(() => {
    setClinicalPage(1);
  }, [clinicalTabFilter, clinicalSearchQuery, health.length]);

  const paginatedHealthRecords = React.useMemo(() => {
    if (clinicalPageSize === 'all') return sortedAndFilteredHealth;
    const start = (clinicalPage - 1) * clinicalPageSize;
    return sortedAndFilteredHealth.slice(start, start + clinicalPageSize);
  }, [sortedAndFilteredHealth, clinicalPage, clinicalPageSize]);

  // Generate Farm Recommendations & Advisories grounded in real fields
  const recs: { id: string; text: string; type: 'warning' | 'info' | 'success' }[] = [];

  // 1. Biosecurity & Active Medical Treatment
  if (activeSickOrTreatedLabels.length > 0) {
    recs.push({
      id: 'rec-sick',
      text: `⚕️ Active clinical care alert: ${activeSickOrTreatedLabels.length} animal(s) currently under active veterinary treatment or quarantine (${activeSickOrTreatedLabels.join(', ')}) — administer prescribed dosages on schedule and observe isolation.`,
      type: 'warning',
    });
  } else {
    recs.push({
      id: 'rec-healthy',
      text: '✅ Clean biosecurity status: All active animals on the farm are cleared and healthy with zero clinical infections or animals in quarantine.',
      type: 'success',
    });
  }

  // 2. Upcoming & Overdue Kidding Window
  if (dueSoonBirths.length > 0) {
    recs.push({
      id: 'rec-due-soon',
      text: `🐐 Parturition window alert: ${dueSoonBirths.length} doe(s) due within next 7 days (${dueSoonBirths.map(b => `${b.femaleId} due ${b.daysLeft === 0 ? 'Today' : `in ${b.daysLeft}d`} (${b.expectedBirthFormatted})`).join(', ')}) — prepare warm kidding pens, fresh bedding, and colostrum reserves.`,
      type: 'info',
    });
  }
  if (overdueBirths.length > 0) {
    recs.push({
      id: 'rec-overdue',
      text: `⏰ Gestation schedule alert: ${overdueBirths.length} doe(s) have passed their expected delivery date (${overdueBirths.map(b => `${b.femaleId} expected ${b.expectedBirthFormatted}, ${Math.abs(b.daysLeft)}d overdue`).join(', ')}) — perform physical palpation/ultrasound or log completed delivery in Pregnancy & Kidding.`,
      type: 'warning',
    });
  }

  // 3. Reproductive Efficiency & Breeding Does Ratio
  if (breedingDoesCount > 0) {
    if (breedingDoeRatio < 0.35) {
      recs.push({
        id: 'rec-low-ratio',
        text: `🔁 Breeding doe utilization: Only ${Math.round(breedingDoeRatio * 100)}% of mature females (${activeConfirmedBreedingCount}/${breedingDoesCount} does) are confirmed gestating. Consider synchronizing estrus cycles with conditioned prime bucks.`,
        type: 'warning',
      });
    } else if (breedingDoeRatio > 0.65) {
      recs.push({
        id: 'rec-high-preg',
        text: `📈 Strong pregnancy index: ${Math.round(breedingDoeRatio * 100)}% of breeding does are gestating. Ensure gestational nutrition flushing and pre-kidding CD/T vaccinations.`,
        type: 'info',
      });
    } else {
      recs.push({
        id: 'rec-balanced-preg',
        text: `🐐 Balanced reproductive cycle: ${Math.round(breedingDoeRatio * 100)}% of mature females (${activeConfirmedBreedingCount}/${breedingDoesCount} does) are confirmed gestating with ${conceptionRate}% overall conception rate.`,
        type: 'info',
      });
    }
  }

  // 4. Mortality Rate vs Veterinary Benchmark (< 8.0%)
  if (annualMortalityRate > 8.0) {
    recs.push({
      id: 'rec-high-mortality',
      text: `⚠️ Mortality rate alert: Annual mortality is ${annualMortalityRate}% (${totalMortalityCount} deceased), which exceeds the standard < 8.0% veterinary ceiling. Review post-mortem records and strengthen parasite and respiratory biosecurity.`,
      type: 'warning',
    });
  } else if (totalMortalityCount > 0 && annualMortalityRate <= 5.0) {
    recs.push({
      id: 'rec-good-survival',
      text: `🛡️ Excellent herd survival rate (${herdSurvivalRate}%): Annual mortality of ${annualMortalityRate}% (${totalMortalityCount} deceased) strictly complies with the < 5.0% optimum target.`,
      type: 'success',
    });
  } else if (totalMortalityCount === 0) {
    recs.push({
      id: 'rec-zero-mortality',
      text: `🛡️ 100% Herd survival rate: Zero mortalities logged across the entire registered herd inventory.`,
      type: 'success',
    });
  }

  // 5. Feed, Fodder & Medicine Safety Stock Alert
  const lowFeeds = feeds.filter(f => f.quantity <= f.min_threshold);
  const lowFodder = fodder.filter(f => f.quantity <= f.min_threshold);
  const lowMeds = medications.filter(m => m.quantity <= m.min_threshold);
  const totalLowSupplies = lowFeeds.length + lowFodder.length + lowMeds.length;
  if (totalLowSupplies > 0) {
    const lowDetails = [
      lowFeeds.length > 0 ? `${lowFeeds.length} feed(s): ${lowFeeds.map(f => `${f.name} (${f.quantity} ${f.unit || 'kg'} left)`).join(', ')}` : '',
      lowFodder.length > 0 ? `${lowFodder.length} forage plot(s): ${lowFodder.map(f => `${f.name} (${f.quantity} ${f.unit || 'kg'})`).join(', ')}` : '',
      lowMeds.length > 0 ? `${lowMeds.length} med(s): ${lowMeds.map(m => `${m.name} (${m.quantity} ${m.unit || 'doses'})`).join(', ')}` : '',
    ].filter(Boolean).join('; ');
    recs.push({
      id: 'rec-low-supplies',
      text: `📦 Inventory safety alert: ${totalLowSupplies} item(s) at or below minimum threshold — ${lowDetails}. Restock before depletion.`,
      type: 'warning',
    });
  } else {
    recs.push({
      id: 'rec-stocks-good',
      text: `🌾 Fully provisioned inventory: All ${feeds.length} feed stockpiles, ${fodder.length} forage resources, and ${medications.length} veterinary medications are above safety reserve thresholds.`,
      type: 'success',
    });
  }

  // 6. Commercial Performance
  if (sales.length > 0) {
    recs.push({
      id: 'rec-revenue',
      text: `💰 Commercial performance: ${formatCurrency(totalGrossSalesAmount)} gross sales across ${sales.length} verified animal sale(s) (Total Revenue / Net Sales Profit: ${formatCurrency(totalSalesAmount)}). Operating expenditures: ${formatCurrency(totalExpensesAmount)}${totalMortalityLossesAmount > 0 ? ` + ${formatCurrency(totalMortalityLossesAmount)} mortality loss` : ''} with net farm profit of ${formatCurrency(netCashFlow)}.`,
      type: 'info',
    });
  }

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* Printable Report Header for Standard A4 Paper (hidden on screen, visible only when printing) */}
      <div className="hidden print:block mb-8 pb-4 border-b-2 border-black text-stone-950">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <div className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[9px] uppercase tracking-wider">
              Smart Goat Enterprise • Official Audit Document
            </div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-stone-950 mt-1">{farmName}</h1>
            <p className="text-xs font-semibold text-emerald-800">Livestock Herd Census, Clinical Health & Financial Analytics</p>
            <p className="text-[11px] text-stone-600">
              Location: {user?.location || 'Main Farm Facility'} • Operator: {user?.owner_name || 'Farm Administrator'} • Contact: {user?.phone || user?.email || 'Registered Herd Office'}
            </p>
          </div>
          <div className="text-right text-xs text-stone-700 space-y-1">
            <span className="inline-block px-2.5 py-0.5 border border-white bg-emerald-50 text-emerald-900 font-mono font-bold text-[10px] uppercase rounded">
              Standard A4 Audit
            </span>
            <p className="font-mono text-[11px] text-stone-900 font-bold">
              Report Date: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <p className="text-[11px] text-stone-600">
              Total Herd: <strong>{goats.length}</strong> | Clinical Logs: <strong>{health.length}</strong> | Breeding: <strong>{breeding.length}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Staff Simplified Mode Banner */}
      {activeRole === 'Staff' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span>Operational Ledger</span>
              <span className="text-[9px] sm:text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-1.5 sm:px-2.5 py-0.5 rounded-full border border-white dark:border-stone-800">
                Staff Simplified
              </span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Record small sales transactions and daily operational expenses directly.
            </p>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 1. SALES SECTION: Sales records list & Add Sale only          */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'sales' && (
        <div className="space-y-6">
          <div className="no-print">
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Sales Records &amp; Commercial Inflows
            </h2>
            <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5">
              Verified transaction ledger for goat sales, buyer accounts, and commercial livestock revenue generation.
            </p>
          </div>
          {/* Sales Transaction Ledger only (table of sales + record sale) */}
          <FinancialTrackingModule mode="sales_only" />
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. EXPENSES SECTION: Operational expenses & Add Expense only  */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'expenses' && (
        <div className="space-y-6">
          <div className="no-print">
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Operational Expenditures
            </h2>
            <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5">
              Comprehensive farm expense ledger tracking feed supplies, veterinary healthcare, labor, and farm maintenance.
            </p>
          </div>
          {/* Expenses Ledger only (table of expenses + record expense) */}
          <FinancialTrackingModule mode="expenses_only" />
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. FARM REPORTS: Complete Reports, Projections, Audits        */}
      {/* ------------------------------------------------------------- */}
      {/* ------------------------------------------------------------- */}
      {/* 3. FARM REPORTS: Generate Farm Report (Non-Repetitive UI)   */}
      {/* ------------------------------------------------------------- */}
      {/* 3. FARM REPORTS: Complete Reports, Projections, Audits        */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'analytics' && (
        <div className="space-y-6">
          {/* Title & Action Bar (screen only) */}
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                Farm Reports &amp; Projections
              </h2>
              <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5">
                Comprehensive livestock audit, clinical health interventions, breeding projections, and financial performance analytics.
              </p>
            </div>

            {/* Download & Print Report Actions */}
            <div className="shrink-0 w-full sm:w-auto flex flex-wrap items-center gap-2.5">
              <button
                id="btn-generate-duration-report"
                type="button"
                onClick={() => openReportModalWithCategory('summary')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
                title="Generate custom duration report dialog"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Generate Farm Report</span>
              </button>

              {/* Download CSV / Audit Dropdown Menu */}
              <div className="relative">
                <button
                  type="button"
                  id="btn-download-reports-dropdown"
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Download Report (CSV)</span>
                  <ChevronDown className="w-3 h-3 text-stone-400" />
                </button>

                {showExportMenu && (
                  <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xl z-30 py-2 animate-in fade-in">
                    <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-stone-400 dark:text-stone-500 tracking-wider">
                      Export Direct Data Sheets
                    </div>
                    {[
                      { id: 'all', label: 'Complete Farm Audit Report', desc: 'All financial, herd, and clinical data' },
                      { id: 'herd_health', label: 'Herd & Health Records', desc: 'Active goats & medical treatments' },
                      { id: 'herd', label: 'Herd Livestock Inventory', desc: 'All registered goat records' },
                      { id: 'health', label: 'Veterinary & Clinical Logs', desc: 'Diagnoses, vaccines & checkups' },
                      { id: 'financial', label: 'Financial Expenses Ledger', desc: 'All farm operational expenditures' },
                      { id: 'sales', label: 'Sales & Commercial Inflow', desc: 'All animal sales transactions' },
                      { id: 'gestation', label: 'Breeding & Gestation Calendar', desc: 'Matings & upcoming kidding dates' },
                      { id: 'inventory', label: 'Feed & Supplies Inventory', desc: 'Feed, fodder & medicine stock' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          handleDownloadReport(opt.id as any);
                          setShowExportMenu(false);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors cursor-pointer flex flex-col"
                      >
                        <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 flex items-center justify-between">
                          <span>{opt.label}</span>
                          <Download className="w-3 h-3 text-emerald-600 opacity-60" />
                        </span>
                        <span className="text-[10px] text-stone-500 dark:text-stone-400">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Financial Tracking Inflow, Cash Flow, and Outflow Badges + Unified Ledger */}
          <FinancialTrackingModule mode="full" />

          {downloadSuccess && (
            <div className="p-3 bg-emerald-50 border border-white rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {/* 1. VETERINARY CARE, CLINICAL HEALTH & BIOSECURITY AUDIT OVERVIEW */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandHealthOverview(!expandHealthOverview)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Health &amp; Veterinary Care Overview Report
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Comprehensive audit of clinical checkups, vaccinations, active treatments, medication stock &amp; mortality rate
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('health')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer border border-stone-200 dark:border-stone-700"
                  title="Download Health Records CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => openReportModalWithCategory('health')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Generate Health Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandHealthOverview(!expandHealthOverview)}
                  className="p-1 text-stone-400 hover:text-stone-600"
                >
                  {expandHealthOverview ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {expandHealthOverview && (
              <div className="p-6 space-y-5">
                {/* Health & Vet Executive KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/35 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      Total Clinical Logs
                    </div>
                    <div className="text-2xl font-black text-teal-950 dark:text-teal-100 font-mono mt-1">
                      {health.length}
                    </div>
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      {routineCheckupRecords.length} routine checkup(s)
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Vaccinations Given
                    </div>
                    <div className="text-2xl font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1">
                      {vaccinationRecords.length}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Immunization coverage
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Under Treatment
                    </div>
                    <div className="text-2xl font-black text-amber-950 dark:text-amber-100 font-mono mt-1">
                      {underTreatmentRecords.length}
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                      {quarantinedGoats.length} in quarantine
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/25 border border-rose-200/75 dark:border-rose-800/50">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                      Mortality Rate
                    </div>
                    <div className="text-2xl font-black text-rose-950 dark:text-rose-100 font-mono mt-1">
                      {annualMortalityRate}%
                    </div>
                    <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                      Benchmark &lt; 8.0%
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      Herd Survival
                    </div>
                    <div className="text-2xl font-black text-teal-950 dark:text-teal-100 font-mono mt-1">
                      {herdSurvivalRate}%
                    </div>
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      Target &gt; 95.0%
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                      Vet Expenses
                    </div>
                    <div className="text-lg font-black text-rose-950 dark:text-rose-100 font-mono mt-1 truncate" title={formatCurrency(vetExpensesTotal)}>
                      {formatCurrency(vetExpensesTotal)}
                    </div>
                    <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                      Medical &amp; clinical cost
                    </div>
                  </div>
                </div>

                {/* Clinical Table Controls & Search */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                  {/* Category Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-emerald-50/75 dark:bg-emerald-950/50 border border-white dark:border-stone-800 rounded-xl text-xs font-semibold">
                    {[
                      { id: 'all', label: `All Logs (${health.length})` },
                      { id: 'routine', label: `Routine (${routineCheckupRecords.length})` },
                      { id: 'vaccination', label: `Vaccine (${vaccinationRecords.length})` },
                      { id: 'treatment', label: `Treatment (${clinicalTreatmentRecords.length})` },
                      { id: 'pregnancy', label: `Pregnancy (${pregnancyExamRecords.length})` },
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setClinicalTabFilter(tab.id as any)}
                        className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                          clinicalTabFilter === tab.id
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Search bar */}
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search tag, disease, drug..."
                      value={clinicalSearchQuery}
                      onChange={e => setClinicalSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-emerald-50/40 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                    {clinicalSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setClinicalSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Mobile Health Cards (< 768px) */}
                <div className="md:hidden space-y-2.5">
                  {paginatedHealthRecords.length === 0 ? (
                    <div className="p-8 text-center border border-white dark:border-stone-800 rounded-xl text-stone-400 text-xs italic">
                      No clinical records found matching filter.
                    </div>
                  ) : (
                    paginatedHealthRecords.map((h: HealthRecord) => {
                      const goat = goatMap.get((h.goat_id || '').toUpperCase());
                      return (
                        <div
                          key={`mob-rep-h-${h.id}`}
                          className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100">{h.goat_id}</span>
                              {goat && <span className="ml-1.5 text-[11px] text-stone-500">({goat.breed} · {goat.gender})</span>}
                            </div>
                            <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold shrink-0 ${
                              h.status === 'Healthy'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white'
                                : h.status === 'Under Treatment' || h.status === 'Critical'
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                                : 'bg-teal-100 dark:bg-teal-950 text-black dark:text-white'
                            }`}>
                              {h.status || 'Routine'}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-stone-800 dark:text-stone-200">{h.condition}</div>
                          <div className="text-xs text-stone-600 dark:text-stone-400">{h.treatment}</div>
                          <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1.5 border-t border-stone-100 dark:border-stone-800">
                            <span className="font-mono">{h.checkup_date}</span>
                            <span>{h.vet_name || '—'}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Health Records Desktop Table */}
                <div className="hidden md:block border border-white dark:border-stone-800 rounded-xl overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto shadow-2xs">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white uppercase font-bold text-[10px] tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5 text-white font-bold">Goat Tag</th>
                        <th className="px-3 py-2.5 text-white font-bold">Date</th>
                        <th className="px-3 py-2.5 text-white font-bold">Condition / Purpose</th>
                        <th className="px-3 py-2.5 text-white font-bold">Treatment / Drug</th>
                        <th className="px-3 py-2.5 text-white font-bold">Vet / Examiner</th>
                        <th className="px-3 py-2.5 text-white font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {paginatedHealthRecords.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-stone-400 italic">
                            No clinical records found matching filter.
                          </td>
                        </tr>
                      ) : (
                        paginatedHealthRecords.map((h: HealthRecord, idx: number) => {
                          const goat = goatMap.get((h.goat_id || '').toUpperCase());
                          return (
                            <tr key={h.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                              <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">
                                <div className="flex items-center gap-1.5">
                                  <span>{h.goat_id}</span>
                                  {goat && (
                                    <span className="text-[10px] font-normal text-stone-500">
                                      ({goat.breed} · {goat.gender})
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{h.checkup_date}</td>
                              <td className="px-3 py-2 font-semibold text-stone-800 dark:text-stone-200">{h.condition}</td>
                              <td className="px-3 py-2 text-stone-700 dark:text-stone-300">{h.treatment}</td>
                              <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.vet_name || <span className="text-stone-400 italic">—</span>}</td>
                              <td className="px-3 py-2">
                                <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                                  h.status === 'Healthy'
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white'
                                    : h.status === 'Under Treatment' || h.status === 'Critical'
                                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                                    : 'bg-teal-100 dark:bg-teal-950 text-black dark:text-white'
                                }`}>
                                  {h.status || 'Routine'}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {sortedAndFilteredHealth.length > 0 && (
                  <Pagination
                    currentPage={clinicalPage}
                    totalPages={totalClinicalPages}
                    totalRecords={sortedAndFilteredHealth.length}
                    pageSize={clinicalPageSize}
                    onPageChange={setClinicalPage}
                    onPageSizeChange={setClinicalPageSize}
                    itemName="clinical logs"
                  />
                )}
              </div>
            )}
          </div>

          {/* 2. BREEDING, GESTATION & REPRODUCTIVE PERFORMANCE */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandBreedingOverview(!expandBreedingOverview)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <PawPrint className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Breeding &amp; Reproductive Performance
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Mating efficiency, confirmed doe gestations, kidding yield and conception rate analytics
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('gestation')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer border border-stone-200 dark:border-stone-700"
                  title="Download Breeding & Gestation CSV"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => openReportModalWithCategory('breeding')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Generate Breeding Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandBreedingOverview(!expandBreedingOverview)}
                  className="p-1 text-stone-400 hover:text-stone-600"
                >
                  {expandBreedingOverview ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {expandBreedingOverview && (
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Doe Utilization
                    </div>
                    <div className="text-2xl font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1">
                      {Math.round(breedingDoeRatio * 100)}%
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {activeConfirmedBreedingCount}/{breedingDoesCount} mature females
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Conception Rate
                    </div>
                    <div className="text-2xl font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1">
                      {conceptionRate}%
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Target &gt; 85%
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/35 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      Total Kids Born
                    </div>
                    <div className="text-2xl font-black text-teal-950 dark:text-teal-100 font-mono mt-1">
                      {totalKidsBornFromBreeding}
                    </div>
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      {deliveredBreedingList.length} successful deliveries
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Active Nursery Kids
                    </div>
                    <div className="text-2xl font-black text-amber-950 dark:text-amber-100 font-mono mt-1">
                      {activeKidsCount}
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                      Nursing &amp; growing
                    </div>
                  </div>
                </div>

                {/* Mobile Breeding Cards (< 768px) */}
                <div className="md:hidden space-y-2.5">
                  {breeding.length === 0 ? (
                    <div className="p-8 text-center border border-white dark:border-stone-800 rounded-xl text-stone-400 text-xs italic">
                      No breeding logs recorded yet.
                    </div>
                  ) : (
                    breeding.slice(0, 10).map(b => (
                      <div
                        key={`mob-rep-b-${b.id}`}
                        className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-xs text-stone-900 dark:text-stone-100">
                            ♀ {b.female_id} × ♂ {b.male_id}
                          </span>
                          <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold shrink-0 ${
                            b.conception_status === 'Confirmed'
                              ? 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                              : b.conception_status === 'Failed'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {b.conception_status || b.status || 'Pending'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1.5 border-t border-stone-100 dark:border-stone-800">
                          <span className="font-mono">Mated: {b.mating_date}</span>
                          <span className="font-mono">Due: {b.expected_birth || '—'}</span>
                        </div>
                        <div className="text-[11px] text-stone-600 dark:text-stone-300">
                          Kids Born: <strong className="font-mono">{b.kids_born != null ? b.kids_born : '—'}</strong>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Breeding summary desktop table */}
                <div className="hidden md:block border border-white dark:border-stone-800 rounded-xl overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto shadow-2xs">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white uppercase font-bold text-[10px] tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5 text-white font-bold">Female Doe</th>
                        <th className="px-3 py-2.5 text-white font-bold">Sire Buck</th>
                        <th className="px-3 py-2.5 text-white font-bold">Mating Date</th>
                        <th className="px-3 py-2.5 text-white font-bold">Expected Kidding</th>
                        <th className="px-3 py-2.5 text-white font-bold">Conception</th>
                        <th className="px-3 py-2.5 text-white font-bold">Kids Born</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {breeding.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-stone-400 italic">
                            No breeding logs recorded yet.
                          </td>
                        </tr>
                      ) : (
                        breeding.slice(0, 10).map((b, idx) => (
                          <tr key={b.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                            <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{b.female_id}</td>
                            <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{b.male_id}</td>
                            <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{b.mating_date}</td>
                            <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{b.expected_birth || '—'}</td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                                b.conception_status === 'Confirmed'
                                  ? 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                                  : b.conception_status === 'Failed'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}>
                                {b.conception_status || b.status || 'Pending'}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-stone-800 dark:text-stone-200">{b.kids_born != null ? b.kids_born : '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* 3. PREDICTED PARTURITION & GESTATION WATCH */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandPredictedBirths(!expandPredictedBirths)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Predicted Parturition &amp; Gestation Schedule
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Target kidding windows calculated from mating dates and 150-day biological gestation cycle
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExpandPredictedBirths(!expandPredictedBirths)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                {expandPredictedBirths ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
            </div>

            {expandPredictedBirths && (
              <div className="p-6 space-y-4">
                {dueSoonBirths.length > 0 && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{dueSoonBirths.length} doe(s) due within next 7 days — prepare warm kidding pens and colostrum.</span>
                  </div>
                )}
                {overdueBirths.length > 0 && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-800 dark:text-rose-300 text-xs font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{overdueBirths.length} doe(s) past predicted delivery date — verify clinical status or log delivery.</span>
                  </div>
                )}

                {/* Mobile Predicted Parturition Cards (< 768px) */}
                <div className="md:hidden space-y-2.5">
                  {predictedBirthsList.length === 0 ? (
                    <div className="p-8 text-center border border-white dark:border-stone-800 rounded-xl text-stone-400 text-xs italic">
                      No active gestating does scheduled for parturition.
                    </div>
                  ) : (
                    predictedBirthsList.slice(0, 8).map((b, i) => (
                      <div
                        key={`mob-rep-p-${i}`}
                        className="p-3.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-xs text-stone-900 dark:text-stone-100">
                            ♀ {b.femaleId} × ♂ {b.maleId}
                          </span>
                          <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold shrink-0 ${
                            b.isOverdue
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : b.isDueSoon
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                          }`}>
                            {b.daysLeft < 0 ? `${Math.abs(b.daysLeft)}d overdue` : b.daysLeft === 0 ? 'Due Today' : `in ${b.daysLeft} days`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500 pt-1.5 border-t border-stone-100 dark:border-stone-800">
                          <span className="font-mono">Mated: {b.matingDate}</span>
                          <span className="font-mono font-semibold text-stone-800 dark:text-stone-200">Due: {b.expectedBirthFormatted}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block border border-white dark:border-stone-800 rounded-xl overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto shadow-2xs">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white uppercase font-bold text-[10px] tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5 text-white font-bold">Female Doe</th>
                        <th className="px-3 py-2.5 text-white font-bold">Sire Buck</th>
                        <th className="px-3 py-2.5 text-white font-bold">Mating Date</th>
                        <th className="px-3 py-2.5 text-white font-bold">Expected Kidding</th>
                        <th className="px-3 py-2.5 text-white font-bold">Window / Countdown</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {predictedBirthsList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-stone-400 italic">
                            No active gestating does scheduled for parturition.
                          </td>
                        </tr>
                      ) : (
                        predictedBirthsList.slice(0, 8).map((b, i) => (
                          <tr key={i} className={`${i % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                            <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{b.femaleId}</td>
                            <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{b.maleId}</td>
                            <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{b.matingDate}</td>
                            <td className="px-3 py-2 font-mono text-stone-800 dark:text-stone-200 font-semibold">{b.expectedBirthFormatted}</td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                                b.isOverdue
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                  : b.isDueSoon
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                              }`}>
                                {b.daysLeft < 0 ? `${Math.abs(b.daysLeft)}d overdue` : b.daysLeft === 0 ? 'Due Today' : `in ${b.daysLeft} days`}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* 4. STATISTICAL OUTLIER & ANOMALY DETECTION */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandAnomalyDetection(!expandAnomalyDetection)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Livestock Commercial Pricing Anomaly Detection
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Statistical standard deviation model identifying commercial pricing outliers
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExpandAnomalyDetection(!expandAnomalyDetection)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                {expandAnomalyDetection ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
            </div>

            {expandAnomalyDetection && (
              <div className="p-6">
                {anomalies.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-white dark:border-stone-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>All recorded goat sales fall within expected normal commercial price distribution.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      The following transactions deviate significantly (&gt;1.3σ) from the farm average sale price of <strong>{formatCurrency(avgPricePerGoat)}</strong>:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {anomalies.map(a => (
                        <div key={a.id} className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs">
                          <div className="flex justify-between items-start font-bold">
                            <span className="font-mono text-stone-900 dark:text-white">#{a.goat_id}</span>
                            <span className="text-amber-800 dark:text-amber-300 font-mono">{formatCurrency(a.price)}</span>
                          </div>
                          <div className="text-[11px] text-stone-500 mt-1">
                            Buyer: {a.buyer_name} • Date: {a.sale_date}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. REVENUE TREND & LINEAR REGRESSION FORECAST */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandRevenueForecast(!expandRevenueForecast)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Revenue Trend &amp; Predictive Forecast
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Linear regression forecast of commercial sales trajectory based on historical transaction volumes
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExpandRevenueForecast(!expandRevenueForecast)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                {expandRevenueForecast ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
            </div>

            {expandRevenueForecast && (
              <div className="p-6 space-y-5">
                {forecastChartData.length >= 2 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={forecastChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="name" stroke="#888888" fontSize={11} />
                        <YAxis stroke="#888888" fontSize={11} tickFormatter={val => `${currency} ${val}`} />
                        <Tooltip formatter={(value: any) => [`${currency} ${Number(value).toLocaleString()}`, 'Revenue']} />
                        <Legend />
                        <Line type="monotone" dataKey="ActualRevenue" stroke="#0F6E56" strokeWidth={2.5} name="Actual Revenue" />
                        <Line type="monotone" dataKey="ForecastRevenue" stroke="#10B981" strokeDasharray="5 5" strokeWidth={2.5} name="Predicted Forecast" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-stone-500 bg-emerald-50/40 dark:bg-emerald-950/30 rounded-xl">
                    Need at least two months of historical sales transactions to project linear regression forecast.
                  </div>
                )}

                {forecastRows.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                    {forecastRows.map((f, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-teal-50/65 dark:bg-teal-950/30 border border-white dark:border-stone-800">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                          {f.month}
                        </div>
                        <div className="text-xl font-black text-teal-950 dark:text-teal-100 font-mono mt-1">
                          {formatCurrency(f.predictedRevenue)}
                        </div>
                        <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                          Estimated commercial revenue
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 6. ENTERPRISE BIOSECURITY & ADVISORIES */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandFarmRecommendations(!expandFarmRecommendations)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Enterprise Biosecurity &amp; Operational Advisories
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Data-driven farm health, reproductive timing, and financial optimization directives
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExpandFarmRecommendations(!expandFarmRecommendations)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                {expandFarmRecommendations ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
            </div>

            {expandFarmRecommendations && (
              <div className="p-6 space-y-3">
                {recs.map(r => (
                  <div
                    key={r.id}
                    className={`p-4 rounded-xl border text-xs leading-relaxed ${
                      r.type === 'warning'
                        ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                        : r.type === 'success'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-white dark:border-stone-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-teal-50/80 dark:bg-teal-950/40 border-white dark:border-stone-800 text-teal-900 dark:text-teal-200'
                    }`}
                  >
                    {r.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 7. HERD CENSUS & OVERALL PERFORMANCE SUMMARY */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-white dark:border-stone-800 bg-emerald-50/45 dark:bg-emerald-950/35">
              <button
                type="button"
                onClick={() => setExpandFarmSummary(!expandFarmSummary)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Herd Census &amp; Commercial Performance Summary
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Consolidated herd asset inventory, active living census, and financial yield
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setExpandFarmSummary(!expandFarmSummary)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                {expandFarmSummary ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
            </div>

            {expandFarmSummary && (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      Total Registered
                    </div>
                    <div className="text-2xl font-black text-stone-900 dark:text-stone-100 font-mono mt-1">
                      {goats.length}
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      All-time herd records
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Active On Farm
                    </div>
                    <div className="text-2xl font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1">
                      {totalGoats}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {activeNurseryKids.length} nursing kids
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                      Gross Sales Inflow
                    </div>
                    <div className="text-lg font-black text-teal-950 dark:text-teal-100 font-mono mt-1 truncate">
                      {formatCurrency(totalGrossSalesAmount)}
                    </div>
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                      {sales.length} goat sale(s)
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-white dark:border-stone-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Net Cash Flow
                    </div>
                    <div className="text-lg font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1 truncate">
                      {formatCurrency(netCashFlow)}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Revenue minus expenses
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. FARM ADVISOR (Owner-only)                                  */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'farm_advisor' && activeRole === 'Owner' && (
        <FarmAdvisorView
          onNavigate={onNavigate}
          onSelectGoatRecord={onSelectGoatRecord}
        />
      )}

      {/* Farm Performance, Sales, Expenditure & Operations Report Modal */}
      <FarmReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        initialCategory={modalInitialCategory}
      />
    </div>
  );
};
