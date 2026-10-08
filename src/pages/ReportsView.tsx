import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { FinancialTrackingModule } from '../components/FinancialTrackingModule';
import { FarmReportModal } from '../components/FarmReportModal';
import { StatCard } from '../components/StatCard';
import { getUnifiedMedicalTreatmentSummary } from '../utils/healthMetricsHelper';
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
  ClipboardList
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
  initialTab?: 'sales' | 'expenses' | 'analytics' | 'analytical';
  onNavigate?: (tab: any, subTab?: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ initialTab = 'sales' }) => {
  const { farmName, user, goats, breeding, sales, expenses, health, milk, workers, kidGrowthRecords = [], mortalities = [], feeds = [], fodder = [], medications = [] } = useFarm();
  const { currency, weightUnit, formatCurrency, formatWeight } = useUnits();

  const normalizeSection = (tab?: string): 'sales' | 'expenses' | 'analytics' => {
    if (tab === 'expenses') return 'expenses';
    if (tab === 'analytics' || tab === 'analytical') return 'analytics';
    return 'sales';
  };

  const [activeSection, setActiveSection] = useState<'sales' | 'expenses' | 'analytics'>(() => normalizeSection(initialTab));

  React.useEffect(() => {
    if (initialTab) {
      setActiveSection(normalizeSection(initialTab));
    }
  }, [initialTab]);

  // Collapsible section states
  const [expandFinancialTracking, setExpandFinancialTracking] = useState(true);
  const [expandPredictedBirths, setExpandPredictedBirths] = useState(true);
  const [expandAnomalyDetection, setExpandAnomalyDetection] = useState(true);
  const [expandRevenueForecast, setExpandRevenueForecast] = useState(true);
  const [expandFarmRecommendations, setExpandFarmRecommendations] = useState(true);
  const [expandFarmSummary, setExpandFarmSummary] = useState(true);

  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const handleDownloadReport = (format: 'all' | 'sales' | 'gestation' | 'inventory' | 'financial' | 'herd_health' | 'herd' | 'health' = 'herd_health') => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dateReadable = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    let csv = '';

    const totalRev = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const totalExp = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netProfit = totalRev - totalExp;

    if (format === 'all' || format === 'herd_health') {
      csv += `# SMART GOAT MANAGEMENT - ${farmName.toUpperCase()} EXPORT\n`;
      csv += `# Generated Date: ${dateReadable} at ${new Date().toLocaleTimeString()}\n`;
      csv += `# Farm Owner: ${user?.owner_name || 'Registered Farm Manager'}\n`;
      csv += `# Location: ${user?.location || 'Main Farm'}\n`;
      csv += `# Total Registered Goats: ${goats.length}\n`;
      csv += `# Total Health Records: ${health.length}\n`;
      if (format === 'all') {
        csv += `# Total Revenue: ${formatCurrency(totalRev)}\n`;
        csv += `# Total Operating Expenses: ${formatCurrency(totalExp)}\n`;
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
        csv += `# Total Revenue: ${formatCurrency(totalRev)}\n`;
        csv += `# Total Expenses: ${formatCurrency(totalExp)}\n`;
        csv += `# Net Profit: ${formatCurrency(netProfit)}\n\n`;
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
        csv += `# Total Sales Revenue: ${formatCurrency(totalRev)}\n\n`;
      }
      csv += `--- SALES & REVENUE TRANSACTIONS ---\n`;
      csv += ['Sale ID', 'Goat Tag ID', `Price (${currency})`, 'Buyer Name', 'Sale Date'].map(escapeCsv).join(',') + '\n';
      if (sales.length === 0) {
        csv += ['No sales recorded', '', '', '', ''].map(escapeCsv).join(',') + '\n';
      } else {
        sales.forEach(s => {
          csv += [s.id, s.goat_id, s.price, s.buyer_name || '—', s.sale_date || '—'].map(escapeCsv).join(',') + '\n';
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
        csv += `--- MORTALITY RECORDS ---\n`;
        csv += ['Record ID', 'Goat Tag', 'Date of Death', 'Cause of Death', 'Breed', 'Age at Death', 'Examiner / Vet'].map(escapeCsv).join(',') + '\n';
        mortalities.forEach(m => {
          csv += [m.id, m.goat_id, m.death_date, m.death_cause, m.breed || '—', m.death_age || '—', m.death_examiner || '—'].map(escapeCsv).join(',') + '\n';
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
    URL.revokeObjectURL(url);

    setShowExportMenu(false);
    setDownloadSuccess(successText);
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  const today = new Date();

  // 1. Predicted Birth Dates (Strictly from the confirmed list on pregnancy & kidding records)
  const confirmedBreedingList = breeding.filter(b => 
    (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
    (b.status === 'Active' || !b.status)
  );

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
      const daysLeft = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return {
        femaleId: b.female_id,
        maleId: b.male_id,
        matingDate: b.mating_date,
        expectedBirthFormatted: expDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        daysLeft: Math.max(0, daysLeft),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a!.daysLeft - b!.daysLeft);

  const dueSoonBirths = predictedBirthsList.filter(b => b!.daysLeft <= 7);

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

  // 5. Smart Recommendations & Accurate Clinical / Herd Status Evaluation
  const recs: { id: string; text: string; type: 'warning' | 'info' | 'success' }[] = [];
  const medicalSummary = getUnifiedMedicalTreatmentSummary(
    goats,
    health,
    sales,
    mortalities,
    kidGrowthRecords
  );
  const soldOrDeadSet = medicalSummary.soldOrDeadSet;
  const activeOnFarmGoats = goats.filter(g => {
    const tag = (g.tag_number || '').trim().toUpperCase();
    const id = (g.id || '').trim().toUpperCase();
    return g.status !== 'Dead' && g.status !== 'Sold' && !soldOrDeadSet.has(tag) && !soldOrDeadSet.has(id);
  });
  const totalGoats = activeOnFarmGoats.length;
  const totalSalesAmount = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

  const activeSickOrTreatedLabels = medicalSummary.combinedCareLabels;
  const underTreatmentCount = medicalSummary.underTreatmentRecordsCount;
  const quarantineCount = medicalSummary.quarantinedCount;

  if (totalGoats > 0 && breeding.length > 0) {
    const activeBreedingCount = breeding.filter(b => b.status === 'Active' || !b.status).length;
    const ratio = activeBreedingCount / totalGoats;
    if (ratio < 0.2) {
      recs.push({
        id: 'rec-low-ratio',
        text: '🔁 Low breeding ratio (< 20%) — consider synchronizing mating schedules with prime bucks.',
        type: 'warning',
      });
    } else if (ratio > 0.6) {
      recs.push({
        id: 'rec-high-preg',
        text: 'High pregnancy rate (> 60%) — ensure sufficient maternity pen space, creep feed, and colostrum supplies.',
        type: 'info',
      });
    }
  }

  if (underTreatmentCount > 0 || quarantineCount > 0) {
    recs.push({
      id: 'rec-sick',
      text: `⚕️ ${underTreatmentCount} active medical treatment record(s) and ${quarantineCount} quarantined animal(s) (${activeSickOrTreatedLabels.join(', ')}) — follow prescribed veterinary dosages and monitor recovery closely.`,
      type: 'warning',
    });
  } else {
    recs.push({
      id: 'rec-healthy',
      text: '✅ All active goats on the farm are healthy with no animals currently under treatment or quarantine.',
      type: 'success',
    });
  }

  const lowFeedsCount = feeds.filter(f => f.quantity <= f.min_threshold).length;
  const lowFodderCount = fodder.filter(f => f.quantity <= f.min_threshold).length;
  const lowMedsCount = medications.filter(m => m.quantity <= m.min_threshold).length;
  if (lowFeedsCount + lowFodderCount + lowMedsCount > 0) {
    recs.push({
      id: 'rec-low-supplies',
      text: `📦 Inventory alert: ${lowFeedsCount} feed item(s), ${lowFodderCount} forage variety(s), and ${lowMedsCount} medication(s) are at or below minimum safety stock levels.`,
      type: 'warning',
    });
  }

  if (totalSalesAmount > 0) {
    recs.push({
      id: 'rec-revenue',
      text: `💰 Commercial revenue to date: ${formatCurrency(totalSalesAmount)} across ${sales.length} sale transaction(s).`,
      type: 'info',
    });
  }

  if (totalGoats < 5) {
    recs.push({
      id: 'rec-herd-size',
      text: '📉 Low herd size (< 5 goats) — consider acquiring breeding stock to improve commercial economies of scale.',
      type: 'warning',
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Printable Report Header for Standard A4 Paper (hidden on screen, visible only when printing) */}
      <div className="hidden print:block mb-8 pb-4 border-b-2 border-emerald-800 text-stone-950">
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
            <span className="inline-block px-2.5 py-0.5 border border-emerald-700 bg-emerald-50 text-emerald-900 font-mono font-bold text-[10px] uppercase rounded">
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

      {/* ------------------------------------------------------------- */}
      {/* 1. SALES SECTION: Sales records list & Add Sale only          */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'sales' && (
        <div className="space-y-6">
          {/* Sales Transaction Ledger only (table of sales + record sale) */}
          <FinancialTrackingModule mode="sales_only" />
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. EXPENSES SECTION: Operational expenses & Add Expense only  */}
      {/* ------------------------------------------------------------- */}
      {activeSection === 'expenses' && (
        <div className="space-y-6">
          {/* Expenses Ledger only (table of expenses + record expense) */}
          <FinancialTrackingModule mode="expenses_only" />
        </div>
      )}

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
            </div>

            {/* Download & Print Report Actions */}
            <div className="shrink-0 w-full min-[1100px]:w-auto grid grid-cols-1 sm:grid-cols-2 min-[1100px]:flex min-[1100px]:items-center gap-2">
              <button
                id="btn-generate-duration-report"
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="w-full min-[1100px]:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
                title="Generate custom duration report (Yesterday, Today, Specific Day, 2 Days, 1 Month) for Sales, Expenses, Milk, or Summary"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="truncate">Generate Duration Report</span>
              </button>

              <button
                id="btn-print-report"
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="w-full min-[1100px]:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-stone-200 text-white dark:text-stone-900 text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                title="Open printable report document with farm branding"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span className="truncate">Print Report</span>
              </button>

              <button
                id="btn-export-herd-health-csv"
                type="button"
                onClick={() => handleDownloadReport('herd_health')}
                className="w-full min-[1100px]:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-colors"
                title="Download herd livestock and health records in CSV format"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="truncate">Export Herd & Health</span>
              </button>

              <div className="relative inline-block text-left w-full min-[1100px]:w-auto">
                <button
                  id="btn-toggle-export-menu"
                  type="button"
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="w-full min-[1100px]:w-auto px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs sm:text-sm font-medium rounded-xl border border-stone-200 dark:border-stone-700 shadow-xs transition-colors flex items-center justify-center gap-1.5"
                  aria-label="More CSV export options"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5] shrink-0" />
                  <span>More Exports</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </button>

                {showExportMenu && (
                  <div
                    id="export-options-menu"
                    className="absolute right-0 mt-2 w-72 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-2xl shadow-xl z-20 py-2 text-xs font-medium animate-fade-in"
                  >
                    <div className="px-3 py-1.5 text-[11px] font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">
                      CSV Export Options
                    </div>
                    <button
                      type="button"
                      id="btn-export-herd-health-menu"
                      onClick={() => handleDownloadReport('herd_health')}
                      className="w-full px-4 py-2.5 text-left text-emerald-900 dark:text-emerald-300 bg-emerald-50/70 hover:bg-emerald-50 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                      <div>
                        <div className="font-bold text-emerald-950 dark:text-emerald-200">Herd & Health Records (Combined)</div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400">All livestock tags, weights, and health checkups</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-herd-only-csv"
                      onClick={() => handleDownloadReport('herd')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2.5 border-t border-stone-100 dark:border-stone-800"
                    >
                      <FileText className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                      <div>
                        <div className="font-semibold text-stone-900 dark:text-stone-100">Herd Inventory Only</div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">Goat tag numbers, breeds, weights & statuses</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-health-only-csv"
                      onClick={() => handleDownloadReport('health')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2.5 border-t border-stone-100 dark:border-stone-800"
                    >
                      <Stethoscope className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                      <div>
                        <div className="font-semibold text-stone-900 dark:text-stone-100">Health & Veterinary Records Only</div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">Diagnoses, treatments, clinical status & vet logs</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-all-csv"
                      onClick={() => handleDownloadReport('all')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2.5 border-t border-stone-100 dark:border-stone-800"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-stone-500" />
                      <div>
                        <div className="font-semibold text-stone-900">Complete Farm Dossier</div>
                        <div className="text-[11px] text-stone-500">All herd, sales, breeding, expenses & health data</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-financial-csv"
                      onClick={() => handleDownloadReport('financial')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 hover:bg-stone-50 flex items-center gap-2.5 border-t border-stone-100"
                    >
                      <DollarSign className="w-4 h-4 text-stone-500" />
                      <div>
                        <div className="font-semibold text-stone-900">Financial Ledger & Expenses (P&L)</div>
                        <div className="text-[11px] text-stone-500">Feed, vet, equipment costs vs sales revenue</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-sales-csv"
                      onClick={() => handleDownloadReport('sales')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 hover:bg-stone-50 flex items-center gap-2.5 border-t border-stone-100"
                    >
                      <TrendingUp className="w-4 h-4 text-stone-500" />
                      <div>
                        <div className="font-semibold text-stone-900">Sales & Valuation Only</div>
                        <div className="text-[11px] text-stone-500">Financial transactions and buyer log</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      id="btn-export-gestation-csv"
                      onClick={() => handleDownloadReport('gestation')}
                      className="w-full px-4 py-2.5 text-left text-stone-700 hover:bg-stone-50 flex items-center gap-2.5 border-t border-stone-100"
                    >
                      <Calendar className="w-4 h-4 text-stone-500" />
                      <div>
                        <div className="font-semibold text-stone-900">Breeding & Gestation Calendar</div>
                        <div className="text-[11px] text-stone-500">Sire, dam, mating & expected delivery</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Financial Tracking Inflow, Cash Flow, and Outflow Badges + Unified Ledger */}
          <FinancialTrackingModule mode="full" />

          {downloadSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

      {/* 2. PREDICTED BIRTH DATES (GESTATION TRACKER) */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandPredictedBirths(!expandPredictedBirths)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-850 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">🤰</span>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Predicted Birth Dates (Gestation Schedule)</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">150-day biological gestation countdown per breeding record</p>
            </div>
          </div>
          {expandPredictedBirths ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandPredictedBirths && (
          <div className="p-6 pt-2 border-t border-stone-100 dark:border-stone-800 space-y-4">
            {dueSoonBirths.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center gap-3 text-amber-900 dark:text-amber-200 text-sm font-semibold">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  ⚠️ {dueSoonBirths.length} birth(s) due within 7 days! Prepare maternity pen and sterile kits.
                </span>
              </div>
            )}

            {predictedBirthsList.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                <table className="w-full text-left text-sm record-table-grid">
                  <thead className="bg-emerald-50 dark:bg-emerald-950/70 text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider border-b border-emerald-200 dark:border-emerald-800">
                    <tr>
                      <th className="px-5 py-3">Female Tag</th>
                      <th className="px-5 py-3">Sire (Male Tag)</th>
                      <th className="px-5 py-3">Mating Date</th>
                      <th className="px-5 py-3">Predicted Birth</th>
                      <th className="px-5 py-3">Days Left</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-stone-900">
                    {predictedBirthsList.map((item, idx) => (
                      <tr key={idx} className="hover:bg-stone-50/50 dark:hover:bg-stone-850/50">
                        <td className="px-5 py-3 font-bold text-stone-900 dark:text-stone-100">{item!.femaleId}</td>
                        <td className="px-5 py-3 text-stone-600 dark:text-stone-300">{item!.maleId}</td>
                        <td className="px-5 py-3 text-stone-500 dark:text-stone-400 font-mono text-xs">{item!.matingDate}</td>
                        <td className="px-5 py-3 font-semibold text-stone-900 dark:text-stone-100 font-mono text-xs">
                          {item!.expectedBirthFormatted}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono ${
                              item!.daysLeft <= 7
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {item!.daysLeft === 0 ? 'Today!' : `${item!.daysLeft} days`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-stone-400 text-sm py-4">No active breeding records available.</p>
            )}
          </div>
        )}
      </div>

      {/* 3. TRANSACTION ANOMALY DETECTION */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandAnomalyDetection(!expandAnomalyDetection)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-850 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📊</span>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Transaction Anomaly Detection</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">Statistical outlier detection for transaction pricing</p>
            </div>
          </div>
          {expandAnomalyDetection ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandAnomalyDetection && (
          <div className="p-6 pt-2 border-t border-stone-100 dark:border-stone-800 space-y-4">
            {sales.length < 3 ? (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 text-sm">
                ℹ️ Not enough sales data for anomaly detection (minimum 3 records required).
              </div>
            ) : anomalies.length > 0 ? (
              <>
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center gap-3 text-rose-900 dark:text-rose-200 text-sm font-semibold">
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>
                    🚨 Detected {anomalies.length} unusual sale(s) — possible pricing anomalies or premium outliers.
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                  <table className="w-full text-left text-sm record-table-grid">
                    <thead className="bg-rose-50 dark:bg-rose-950/70 text-xs font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wider border-b border-rose-200 dark:border-rose-800">
                      <tr>
                        <th className="px-5 py-3">Goat ID</th>
                        <th className="px-5 py-3">Price ({currency})</th>
                        <th className="px-5 py-3">Buyer Name</th>
                        <th className="px-5 py-3">Sale Date</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-stone-900">
                      {anomalies.map(a => (
                        <tr key={a.id} className="hover:bg-rose-50/20 dark:hover:bg-rose-950/20">
                          <td className="px-5 py-3 font-bold text-stone-900 dark:text-stone-100">{a.goat_id}</td>
                          <td className="px-5 py-3 font-bold text-rose-700 dark:text-rose-400">
                            {formatCurrency(a.price)}
                          </td>
                          <td className="px-5 py-3 text-stone-600 dark:text-stone-300">{a.buyer_name}</td>
                          <td className="px-5 py-3 text-stone-500 dark:text-stone-400 font-mono text-xs">{a.sale_date}</td>
                          <td className="px-5 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300">
                              Outlier Deviation
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-emerald-900 dark:text-emerald-200 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>✅ No anomalies detected in sales data. Transaction prices follow normal distribution.</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. REVENUE FORECAST (LINEAR REGRESSION) */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandRevenueForecast(!expandRevenueForecast)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-850 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📈</span>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Revenue Forecast & Projections</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">Ordinary Least Squares regression projecting future quarterly sales</p>
            </div>
          </div>
          {expandRevenueForecast ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandRevenueForecast && (
          <div className="p-6 pt-2 border-t border-stone-100 dark:border-stone-800 space-y-4">
            {forecastRows.length > 0 ? (
              <>
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>📊 Forecast generated using linear regression across historic monthly sales totals.</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {forecastRows.map((f, i) => (
                    <StatCard
                      key={i}
                      label={f.month}
                      value={formatCurrency(f.predictedRevenue)}
                      variant="emerald"
                      subtext="Predicted Yield"
                      icon={<TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-300" />}
                    />
                  ))}
                </div>

                {/* Forecast Chart */}
                <div className="h-64 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={forecastChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#78716c' }} />
                      <YAxis
                        tick={{ fontSize: 12, fill: '#78716c' }}
                        tickFormatter={(val: number) => `${Math.round(val / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(val: any) => val ? [formatCurrency(Number(val)), 'Revenue'] : ['—', '']}
                        contentStyle={{ borderRadius: '12px', fontSize: '12px', border: '1px solid #e7e5e4' }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="ActualRevenue"
                        name={`Actual Revenue (${currency})`}
                        stroke="#10b981"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="ForecastRevenue"
                        name={`Projected Forecast (${currency})`}
                        stroke="#f59e0b"
                        strokeWidth={2.5}
                        strokeDasharray="5 5"
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 text-sm">
                ℹ️ Not enough historical data for revenue forecasting (at least 2 months with sales required).
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. FARM RECOMMENDATIONS */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandFarmRecommendations(!expandFarmRecommendations)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-850 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">💡</span>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Farm Recommendations & Advisory</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">Heuristic rules for reproductive balance, biosecurity, and commercial scale</p>
            </div>
          </div>
          {expandFarmRecommendations ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandFarmRecommendations && (
          <div className="p-6 pt-2 border-t border-stone-100 dark:border-stone-800 space-y-3">
            {recs.length > 0 ? (
              recs.map(rec => (
                <div
                  key={rec.id}
                  className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
                    rec.type === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : rec.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                  }`}
                >
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>{rec.text}</span>
                </div>
              ))
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm">
                🌿 Your farm is performing optimally!
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. FARM SUMMARY */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandFarmSummary(!expandFarmSummary)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 dark:hover:bg-stone-850 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📋</span>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">Farm Summary Metrics</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">Core operational index count</p>
            </div>
          </div>
          {expandFarmSummary ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandFarmSummary && (
          <div className="p-6 pt-2 border-t border-stone-100 dark:border-stone-800 space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard
                label="Active Herd"
                value={totalGoats}
                variant="emerald"
                icon={<PawPrint className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />}
                subtext={`${goats.length} total registered`}
              />
              <StatCard
                label="Under Treatment"
                value={underTreatmentCount}
                icon={<Stethoscope className="w-5 h-5 text-rose-600 dark:text-rose-300" />}
                variant="rose"
                subtext={
                  underTreatmentCount > 0 || quarantineCount > 0
                    ? `${underTreatmentCount} medical treatment(s) • ${quarantineCount} quarantine`
                    : '0 under treatment'
                }
              />
              <StatCard
                label="Breeding & Pregnant"
                value={confirmedBreedingList.length}
                icon={<Calendar className="w-5 h-5 text-[#0F6E56] dark:text-[#5DCAA5]" />}
                variant="brand"
                subtext={`${breeding.length} total mating logs`}
              />
              <StatCard
                label="Sales Revenue"
                value={sales.length}
                icon={<TrendingUp className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
                variant="blue"
                subtext={formatCurrency(totalSalesAmount)}
              />
              <StatCard
                label="Expenses"
                value={expenses.length}
                icon={<DollarSign className="w-5 h-5 text-amber-600 dark:text-amber-300" />}
                variant="amber"
                subtext={formatCurrency(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0))}
              />
              <StatCard
                label="Quarantine"
                value={quarantineCount}
                icon={<AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-300" />}
                variant="amber"
                subtext={`${mortalities.length} mortality record(s)`}
              />
            </div>

            {/* Active Clinical / Treatment Snapshot inside Reports */}
            {underTreatmentRecords.length > 0 && (
              <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-rose-600" />
                    <span>Animals Currently Under Veterinary Treatment ({underTreatmentRecords.length})</span>
                  </h4>
                </div>
                <div className="overflow-x-auto rounded-lg border border-rose-200/80 dark:border-rose-800/60 bg-white dark:bg-stone-900">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-rose-50/90 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 font-bold uppercase border-b border-rose-200 dark:border-rose-800">
                      <tr>
                        <th className="px-3 py-2">Goat Tag</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Condition / Diagnosis</th>
                        <th className="px-3 py-2">Prescribed Treatment</th>
                        <th className="px-3 py-2">Attending Vet</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {underTreatmentRecords.map(h => (
                        <tr key={h.id}>
                          <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{h.goat_id}</td>
                          <td className="px-3 py-2 font-mono text-stone-600 dark:text-stone-400">{h.checkup_date}</td>
                          <td className="px-3 py-2 font-semibold text-rose-700 dark:text-rose-300">{h.condition}</td>
                          <td className="px-3 py-2 text-stone-700 dark:text-stone-300">{h.treatment}</td>
                          <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.vet_name || '—'}</td>
                          <td className="px-3 py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300">
                              {h.status || 'Under Treatment'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )}

      {/* Printable Report Footer */}
      <div className="hidden print:block mt-8 pt-4 border-t border-stone-300 text-stone-600 text-center text-xs">
        © {new Date().getFullYear()} {farmName}. All rights reserved. • Generated on {new Date().toLocaleDateString()}
      </div>

      {/* Farm Performance, Sales, Expenditure & Operations Report Modal */}
      <FarmReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />
    </div>
  );
};
