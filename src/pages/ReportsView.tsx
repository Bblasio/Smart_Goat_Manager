import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { FinancialTrackingModule } from '../components/FinancialTrackingModule';
import { FarmReportModal } from '../components/FarmReportModal';
import { StatCard } from '../components/StatCard';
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
  const { farmName, user, goats, breeding, sales, expenses, health, milk, workers, kidGrowthRecords = [], mortalities = [], feeds = [], fodder = [], medications = [], activeRole } = useFarm();
  const { currency, weightUnit, formatCurrency, formatWeight } = useUnits();

  const normalizeSection = (tab?: string): 'sales' | 'expenses' | 'analytics' => {
    if (activeRole === 'Staff') {
      return tab === 'expenses' ? 'expenses' : 'sales';
    }
    if (tab === 'expenses') return 'expenses';
    if (tab === 'analytics' || tab === 'analytical') return 'analytics';
    return 'sales';
  };

  const [activeSection, setActiveSection] = useState<'sales' | 'expenses' | 'analytics'>(() => normalizeSection(initialTab));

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

  const openReportModalWithCategory = (category: 'summary' | 'sales' | 'expenditure' | 'milk' | 'health' | 'breeding') => {
    setModalInitialCategory(category);
    setIsReportModalOpen(true);
  };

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
  const deadTags = new Set(mortalities.map(m => (m.goat_id || '').toUpperCase()));
  const soldTags = new Set(sales.map(s => (s.goat_id || '').toUpperCase()));
  const activeOnFarmGoats = goats.filter(g => {
    const tag = (g.tag_number || '').toUpperCase();
    return g.status !== 'Dead' && g.status !== 'Sold' && !deadTags.has(tag) && !soldTags.has(tag);
  });
  const totalGoats = activeOnFarmGoats.length;
  const totalSalesAmount = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

  // Accurately identify all animals currently under treatment, sick, or in quarantine
  const underTreatmentRecords = health.filter(h => {
    const goat = goats.find(
      g => (g.tag_number || '').toUpperCase() === (h.goat_id || '').toUpperCase() || g.id === h.goat_id
    );
    if (goat && (goat.status === 'Dead' || goat.status === 'Sold')) return false;
    if (deadTags.has((h.goat_id || '').toUpperCase()) || soldTags.has((h.goat_id || '').toUpperCase())) return false;

    const statusLower = (h.status || '').toLowerCase();
    const typeLower = (h.checkup_type || '').toLowerCase();
    const condLower = (h.condition || '').toLowerCase();

    // Explicitly resolved or routine checkup records are not active illnesses
    if (statusLower === 'recovered' || statusLower === 'healthy') return false;

    if (
      statusLower === 'under treatment' ||
      statusLower === 'quarantined' ||
      statusLower === 'critical' ||
      statusLower === 'observation' ||
      typeLower === 'illness' ||
      typeLower === 'emergency' ||
      typeLower === 'treatment'
    ) {
      return true;
    }

    const isRoutineOrVaccine =
      typeLower === 'routine' ||
      typeLower === 'vaccination' ||
      typeLower === 'deworming' ||
      condLower.includes('routine') ||
      condLower.includes('healthy') ||
      condLower.includes('normal') ||
      condLower.includes('general check') ||
      condLower.includes('preventive');

    return !isRoutineOrVaccine && Boolean(condLower.trim());
  });

  const quarantinedGoats = activeOnFarmGoats.filter(g => g.status === 'Quarantine');

  // Unique goat tags under treatment or quarantine
  const animalsUnderCareMap = new Map<string, string>();
  underTreatmentRecords.forEach(h => {
    const tag = (h.goat_id || '').toUpperCase();
    if (tag) {
      animalsUnderCareMap.set(tag, `${h.goat_id} (${h.condition || h.status || 'Under Treatment'})`);
    }
  });
  quarantinedGoats.forEach(g => {
    const tag = (g.tag_number || '').toUpperCase();
    if (tag && !animalsUnderCareMap.has(tag)) {
      animalsUnderCareMap.set(tag, `${g.tag_number} (Quarantine)`);
    }
  });

  const activeSickOrTreatedLabels = Array.from(animalsUnderCareMap.values());

  // Detailed Health & Vet Breakdown matching HealthCareView
  const routineCheckupRecords = health.filter(
    h => h.checkup_type === 'Routine' || (!h.checkup_type && h.status !== 'Under Treatment' && h.status !== 'Critical')
  );
  const vaccinationRecords = health.filter(
    h => h.checkup_type === 'Vaccination' || (h.treatment && (h.treatment.toLowerCase().includes('vaccin') || h.treatment.toLowerCase().includes('cd/t')))
  );
  const clinicalTreatmentRecords = health.filter(
    h => h.checkup_type === 'Illness' || h.checkup_type === 'Deworming' || h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
  );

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
  const awaitingConfirmationBreeding = breeding.filter(
    b => b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Confirmed' && (b as any).pregnancy_status !== 'Confirmed' && b.conception_status !== 'Failed'
  );
  const deliveredBreedingList = breeding.filter(b => b.status === 'Delivered' || Boolean(b.actual_birth_date));
  const failedBreedingList = breeding.filter(b => b.status === 'Failed' || b.conception_status === 'Failed');
  const totalKidsBornFromBreeding = breeding.reduce((sum, b) => sum + (Number(b.kids_born) || (b.registered_kids ? b.registered_kids.length : 0)), 0);
  const activeKidsCount = kidGrowthRecords.filter(k => k.status !== 'Sold').length;
  const conceptionRate = breeding.length > 0
    ? Math.round(((confirmedBreedingList.length + deliveredBreedingList.length) / breeding.length) * 100)
    : 0;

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

  if (activeSickOrTreatedLabels.length > 0) {
    recs.push({
      id: 'rec-sick',
      text: `⚕️ ${activeSickOrTreatedLabels.length} animal(s) currently under treatment or medical isolation: ${activeSickOrTreatedLabels.join(', ')} — follow prescribed veterinary dosages and monitor recovery closely.`,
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

      {/* Staff Simplified Mode Banner */}
      {activeRole === 'Staff' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span>Operational Ledger</span>
              <span className="text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                Staff Simplified
              </span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Record small sales transactions and daily operational expenses directly.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSection('sales')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSection === 'sales'
                  ? 'bg-white dark:bg-stone-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Record Sales
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('expenses')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSection === 'expenses'
                  ? 'bg-white dark:bg-stone-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Record Expenses
            </button>
          </div>
        </div>
      )}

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
            <div className="shrink-0 w-full sm:w-auto flex items-center">
              <button
                id="btn-generate-duration-report"
                type="button"
                onClick={() => openReportModalWithCategory('summary')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
                title="Generate custom duration report (Yesterday, Today, Specific Day, 2 Days, 1 Month) for Sales, Expenses, Milk, Health, Breeding, or Summary"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="truncate">Generate Duration Report</span>
              </button>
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

          {/* 1B. VETERINARY CARE, CLINICAL HEALTH & BIOSECURITY AUDIT OVERVIEW */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
              <button
                type="button"
                onClick={() => setExpandHealthOverview(!expandHealthOverview)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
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
                  onClick={() => openReportModalWithCategory('health')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Health Audit</span>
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
                  <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                      Total Clinical Logs
                    </div>
                    <div className="text-2xl font-black text-blue-950 dark:text-blue-100 font-mono mt-1">
                      {health.length}
                    </div>
                    <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                      {routineCheckupRecords.length} routine checkup(s)
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Vaccinations Given
                    </div>
                    <div className="text-2xl font-black text-emerald-950 dark:text-emerald-100 font-mono mt-1">
                      {vaccinationRecords.length}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Immunization &amp; prophylaxis
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Clinical Treatments
                    </div>
                    <div className="text-2xl font-black text-amber-950 dark:text-amber-100 font-mono mt-1">
                      {clinicalTreatmentRecords.length}
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                      Illness &amp; deworming logs
                    </div>
                  </div>

                  <div className={`p-3.5 rounded-xl border ${
                    activeSickOrTreatedLabels.length > 0
                      ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                      : 'bg-stone-50 dark:bg-stone-800/50 border-stone-200 dark:border-stone-700'
                  }`}>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                      Active Sick / Isolated
                    </div>
                    <div className="text-2xl font-black text-rose-700 dark:text-rose-300 font-mono mt-1">
                      {activeSickOrTreatedLabels.length}
                    </div>
                    <div className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5">
                      {quarantinedGoats.length} in quarantine pen
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                      Herd Survival Rate
                    </div>
                    <div className={`text-2xl font-black font-mono mt-1 ${
                      annualMortalityRate <= 8 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {herdSurvivalRate}%
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      {totalMortalityCount} deceased ({annualMortalityRate}% mortality)
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                      Vet &amp; Med Expenditure
                    </div>
                    <div className="text-lg font-black text-sky-950 dark:text-sky-100 font-mono mt-1 truncate">
                      {formatCurrency(vetExpensesTotal)}
                    </div>
                    <div className="text-[11px] text-sky-700 dark:text-sky-400 mt-0.5">
                      {medications.length} med stock item(s)
                    </div>
                  </div>
                </div>

                {/* Complete Veterinary & Clinical Interventions Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                      Veterinary Consultation &amp; Clinical Log Register ({health.length})
                    </h4>
                    <span className="text-xs text-stone-500">
                      Showing latest clinical examinations, vaccinations &amp; treatments
                    </span>
                  </div>

                  {health.length > 0 ? (
                    <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                      <table className="w-full text-left text-xs record-table-grid">
                        <thead className="bg-stone-50 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                          <tr>
                            <th className="px-4 py-2.5">Date</th>
                            <th className="px-4 py-2.5">Goat Tag</th>
                            <th className="px-4 py-2.5">Category / Type</th>
                            <th className="px-4 py-2.5">Condition / Diagnosis</th>
                            <th className="px-4 py-2.5">Treatment / Protocol Administered</th>
                            <th className="px-4 py-2.5">Attending Vet</th>
                            <th className="px-4 py-2.5">Clinical Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800 bg-white dark:bg-stone-900">
                          {health.slice(0, 15).map(h => {
                            const statusStr = h.status || 'Healthy';
                            const isCritOrTreat = statusStr === 'Under Treatment' || statusStr === 'Critical' || statusStr === 'Observation';
                            return (
                              <tr key={h.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/50">
                                <td className="px-4 py-2.5 font-mono text-stone-500 whitespace-nowrap">{h.checkup_date || '—'}</td>
                                <td className="px-4 py-2.5 font-mono font-bold text-stone-900 dark:text-stone-100">{h.goat_id}</td>
                                <td className="px-4 py-2.5">
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                                    {h.checkup_type || 'Routine'}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 font-semibold text-stone-800 dark:text-stone-200">{h.condition || 'General Checkup'}</td>
                                <td className="px-4 py-2.5 text-stone-600 dark:text-stone-400">{h.treatment || '—'}</td>
                                <td className="px-4 py-2.5 text-stone-600 dark:text-stone-400">{h.vet_name || 'Farm Vet Officer'}</td>
                                <td className="px-4 py-2.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isCritOrTreat
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  }`}>
                                    {statusStr}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-800 text-stone-500 text-xs">
                      No veterinary or clinical health records logged for this farm account yet.
                    </div>
                  )}
                </div>

                {/* Mortality Audit Summary if any mortalities exist */}
                {mortalities.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                      Recorded Mortality &amp; Post-Mortem Audit Log ({mortalities.length})
                    </h4>
                    <div className="overflow-x-auto rounded-xl border border-rose-200/80 dark:border-rose-800/60">
                      <table className="w-full text-left text-xs record-table-grid">
                        <thead className="bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-bold uppercase">
                          <tr>
                            <th className="px-4 py-2">Date of Death</th>
                            <th className="px-4 py-2">Goat Tag</th>
                            <th className="px-4 py-2">Breed / Gender</th>
                            <th className="px-4 py-2">Primary Cause of Death</th>
                            <th className="px-4 py-2">Age / Weight</th>
                            <th className="px-4 py-2">Examiner / Vet</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800 bg-white dark:bg-stone-900">
                          {mortalities.map(m => (
                            <tr key={m.id}>
                              <td className="px-4 py-2 font-mono text-stone-600 dark:text-stone-400">{m.death_date}</td>
                              <td className="px-4 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{m.goat_id}</td>
                              <td className="px-4 py-2 text-stone-600 dark:text-stone-400">{m.breed || '—'} ({m.gender || '—'})</td>
                              <td className="px-4 py-2 font-semibold text-rose-700 dark:text-rose-300">{m.death_cause}</td>
                              <td className="px-4 py-2 text-stone-600 dark:text-stone-400">
                                {m.death_age || '—'}{m.death_weight_kg ? ` • ${m.death_weight_kg} kg` : ''}
                              </td>
                              <td className="px-4 py-2 text-stone-600 dark:text-stone-400">{m.death_examiner || '—'}</td>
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

          {/* 1C. BREEDING, MATING & REPRODUCTIVE PERFORMANCE OVERVIEW */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
              <button
                type="button"
                onClick={() => setExpandBreedingOverview(!expandBreedingOverview)}
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-[#0F6E56] dark:text-[#5DCAA5] shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Breeding, Gestation &amp; Kidding Overview Report
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Full reproductive cycle metrics, mating pairs, conception efficiency, confirmed pregnancies &amp; kid growth
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openReportModalWithCategory('breeding')}
                  className="no-print hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Breeding Report</span>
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
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                      Total Mating Cycles
                    </div>
                    <div className="text-2xl font-black text-stone-900 dark:text-stone-100 font-mono mt-1">
                      {breeding.length}
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      Recorded breeding events
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Confirmed Pregnant
                    </div>
                    <div className="text-2xl font-black text-emerald-900 dark:text-emerald-100 font-mono mt-1">
                      {confirmedBreedingList.length}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Active gestation does
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Awaiting Check
                    </div>
                    <div className="text-2xl font-black text-amber-900 dark:text-amber-100 font-mono mt-1">
                      {awaitingConfirmationBreeding.length}
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                      Pending pregnancy scan
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                      Delivered / Kidded
                    </div>
                    <div className="text-2xl font-black text-blue-900 dark:text-blue-100 font-mono mt-1">
                      {deliveredBreedingList.length}
                    </div>
                    <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                      {totalKidsBornFromBreeding} total kids born
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-purple-800 dark:text-purple-300">
                      Active Kids &amp; Weaners
                    </div>
                    <div className="text-2xl font-black text-purple-900 dark:text-purple-100 font-mono mt-1">
                      {activeKidsCount}
                    </div>
                    <div className="text-[11px] text-purple-700 dark:text-purple-400 mt-0.5">
                      Tracked in Kid Growth
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                      Conception Success
                    </div>
                    <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 font-mono mt-1">
                      {conceptionRate}%
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      {failedBreedingList.length} failed cycle(s)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

      {/* 2. PREDICTED BIRTH DATES (GESTATION TRACKER) */}
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandPredictedBirths(!expandPredictedBirths)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">🤰</span>
            <div>
              <h3 className="text-base font-bold text-stone-900">Predicted Birth Dates (Gestation Schedule)</h3>
              <p className="text-xs text-stone-500">150-day biological gestation countdown per breeding record</p>
            </div>
          </div>
          {expandPredictedBirths ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandPredictedBirths && (
          <div className="p-6 pt-2 border-t border-stone-100 space-y-4">
            {dueSoonBirths.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-amber-900 text-sm font-semibold">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  ⚠️ {dueSoonBirths.length} birth(s) due within 7 days! Prepare maternity pen and sterile kits.
                </span>
              </div>
            )}

            {predictedBirthsList.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                <table className="w-full text-left text-sm record-table-grid">
                  <thead className="bg-stone-50 dark:bg-stone-800/80 text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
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
                      <tr key={idx} className="hover:bg-stone-50/50">
                        <td className="px-5 py-3 font-bold text-stone-900">{item!.femaleId}</td>
                        <td className="px-5 py-3 text-stone-600">{item!.maleId}</td>
                        <td className="px-5 py-3 text-stone-500 font-mono text-xs">{item!.matingDate}</td>
                        <td className="px-5 py-3 font-semibold text-stone-900 font-mono text-xs">
                          {item!.expectedBirthFormatted}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono ${
                              item!.daysLeft <= 7
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-stone-100 text-stone-700'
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
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandAnomalyDetection(!expandAnomalyDetection)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📊</span>
            <div>
              <h3 className="text-base font-bold text-stone-900">Transaction Anomaly Detection</h3>
              <p className="text-xs text-stone-500">Statistical outlier detection for transaction pricing</p>
            </div>
          </div>
          {expandAnomalyDetection ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandAnomalyDetection && (
          <div className="p-6 pt-2 border-t border-stone-100 space-y-4">
            {sales.length < 3 ? (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-stone-600 text-sm">
                ℹ️ Not enough sales data for anomaly detection (minimum 3 records required).
              </div>
            ) : anomalies.length > 0 ? (
              <>
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-900 text-sm font-semibold">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>
                    🚨 Detected {anomalies.length} unusual sale(s) — possible pricing anomalies or premium outliers.
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                  <table className="w-full text-left text-sm record-table-grid">
                    <thead className="bg-rose-50/50 dark:bg-rose-950/40 text-xs font-semibold text-rose-900 dark:text-rose-200 uppercase tracking-wider">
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
                        <tr key={a.id} className="hover:bg-rose-50/20">
                          <td className="px-5 py-3 font-bold text-stone-900">{a.goat_id}</td>
                          <td className="px-5 py-3 font-bold text-rose-700">
                            {formatCurrency(a.price)}
                          </td>
                          <td className="px-5 py-3 text-stone-600">{a.buyer_name}</td>
                          <td className="px-5 py-3 text-stone-500 font-mono text-xs">{a.sale_date}</td>
                          <td className="px-5 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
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
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-900 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>✅ No anomalies detected in sales data. Transaction prices follow normal distribution.</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. REVENUE FORECAST (LINEAR REGRESSION) */}
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandRevenueForecast(!expandRevenueForecast)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📈</span>
            <div>
              <h3 className="text-base font-bold text-stone-900">Revenue Forecast & Projections</h3>
              <p className="text-xs text-stone-500">Ordinary Least Squares regression projecting future quarterly sales</p>
            </div>
          </div>
          {expandRevenueForecast ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandRevenueForecast && (
          <div className="p-6 pt-2 border-t border-stone-100 space-y-4">
            {forecastRows.length > 0 ? (
              <>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>📊 Forecast generated using linear regression across historic monthly sales totals.</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {forecastRows.map((f, i) => (
                    <StatCard
                      key={i}
                      label={f.month}
                      value={formatCurrency(f.predictedRevenue)}
                      subtext="Predicted Yield"
                      icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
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
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-stone-600 text-sm">
                ℹ️ Not enough historical data for revenue forecasting (at least 2 months with sales required).
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. FARM RECOMMENDATIONS */}
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandFarmRecommendations(!expandFarmRecommendations)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">💡</span>
            <div>
              <h3 className="text-base font-bold text-stone-900">Farm Recommendations & Advisory</h3>
              <p className="text-xs text-stone-500">Heuristic rules for reproductive balance, biosecurity, and commercial scale</p>
            </div>
          </div>
          {expandFarmRecommendations ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
        </button>

        {expandFarmRecommendations && (
          <div className="p-6 pt-2 border-t border-stone-100 space-y-3">
            {recs.length > 0 ? (
              recs.map(rec => (
                <div
                  key={rec.id}
                  className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
                    rec.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : rec.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-stone-50 border-stone-200 text-stone-800'
                  }`}
                >
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-stone-500" />
                  <span>{rec.text}</span>
                </div>
              ))
            ) : (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                🌿 Your farm is performing optimally!
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. FARM SUMMARY */}
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xs overflow-hidden">
        <button
          onClick={() => setExpandFarmSummary(!expandFarmSummary)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-stone-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">📋</span>
            <div>
              <h3 className="text-base font-bold text-stone-900">Farm Summary Metrics</h3>
              <p className="text-xs text-stone-500">Core operational index count</p>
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
                icon={<PawPrint className="w-5 h-5 text-[#0F6E56] dark:text-[#5DCAA5]" />}
                subtext={`${goats.length} total registered`}
              />
              <StatCard
                label="Under Treatment"
                value={activeSickOrTreatedLabels.length}
                icon={<Stethoscope className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
                variant={activeSickOrTreatedLabels.length > 0 ? 'rose' : 'default'}
                subtext={
                  activeSickOrTreatedLabels.length > 0
                    ? `${underTreatmentRecords.length} active treatment(s)`
                    : '0 sick animals'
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
                icon={<TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
                variant="blue"
                subtext={formatCurrency(totalSalesAmount)}
              />
              <StatCard
                label="Expenses"
                value={expenses.length}
                icon={<DollarSign className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
                variant="amber"
                subtext={formatCurrency(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0))}
              />
              <StatCard
                label="Clinical Logs"
                value={health.length}
                icon={<Stethoscope className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
                variant="rose"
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
                    <thead className="bg-rose-50/80 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 font-bold uppercase">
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
        initialCategory={modalInitialCategory}
      />
    </div>
  );
};
