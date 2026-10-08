import React, { useState, useMemo, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  X,
  Calendar,
  Download,
  Printer,
  FileText,
  Milk,
  DollarSign,
  Stethoscope,
  Baby,
  Activity,
  Receipt,
  Mail,
  Phone,
  MapPin,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  FileCode,
  Tag
} from 'lucide-react';

export type ReportCategory = 'summary' | 'sales' | 'expenditure' | 'milk' | 'health' | 'breeding';
export type DurationPreset = 'all_time' | 'today' | 'yesterday' | 'specific_day' | '2days' | 'week' | 'month' | 'custom';

interface FarmReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPreset?: DurationPreset;
  initialCategory?: ReportCategory;
}

export const FarmReportModal: React.FC<FarmReportModalProps> = ({
  isOpen,
  onClose,
  initialPreset = 'all_time',
  initialCategory = 'summary',
}) => {
  const { farmName, user, goats, breeding, sales, expenses, health, milk, mortalities = [], kidGrowthRecords = [], feeds = [], fodder = [], medications = [] } = useFarm();

  const [preset, setPreset] = useState<DurationPreset>(initialPreset);
  const [reportCategory, setReportCategory] = useState<ReportCategory>(initialCategory);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && initialCategory) {
      setReportCategory(initialCategory);
    }
  }, [isOpen, initialCategory]);

  // Compute reference dates
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }, []);

  const twoDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 2);
    return d.toISOString().split('T')[0];
  }, []);

  const weekAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  }, []);

  const monthAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  }, []);

  // Specific Day selection (allows picking any specific single date: yesterday, today, or past days)
  const [specificDay, setSpecificDay] = useState(todayStr);

  // Custom range
  const [customStartDate, setCustomStartDate] = useState(twoDaysAgoStr);
  const [customEndDate, setCustomEndDate] = useState(todayStr);

  const { startDate, endDate, durationLabel, durationDays } = useMemo(() => {
    let start = todayStr;
    let end = todayStr;
    let label = 'All Recorded Data';
    let days = 1;

    if (preset === 'all_time') {
      const allDates: string[] = [];
      sales.forEach(s => s.sale_date && allDates.push(s.sale_date.split('T')[0]));
      expenses.forEach(e => e.date && allDates.push(e.date.split('T')[0]));
      health.forEach(h => h.checkup_date && allDates.push(h.checkup_date.split('T')[0]));
      breeding.forEach(b => b.mating_date && allDates.push(b.mating_date.split('T')[0]));
      milk.forEach(m => m.date && allDates.push(m.date.split('T')[0]));
      mortalities.forEach(m => m.death_date && allDates.push(m.death_date.split('T')[0]));
      allDates.sort();

      start = allDates.length > 0 ? allDates[0] : monthAgoStr;
      end = allDates.length > 0 && allDates[allDates.length - 1] > todayStr ? allDates[allDates.length - 1] : todayStr;
      const d1 = new Date(start);
      const d2 = new Date(end);
      const diffTime = Math.max(0, d2.getTime() - d1.getTime());
      days = Math.max(1, Math.round(diffTime / (1000 * 3600 * 24)) + 1);
      label = 'All Farm Records';
    } else if (preset === 'today') {
      start = todayStr;
      end = todayStr;
      label = 'Today';
      days = 1;
    } else if (preset === 'yesterday') {
      start = yesterdayStr;
      end = yesterdayStr;
      label = 'Yesterday';
      days = 1;
    } else if (preset === 'specific_day') {
      start = specificDay || todayStr;
      end = specificDay || todayStr;
      label = `Specific Day (${start})`;
      days = 1;
    } else if (preset === '2days') {
      start = twoDaysAgoStr;
      end = todayStr;
      label = 'Last 2 Days';
      days = 2;
    } else if (preset === 'week') {
      start = weekAgoStr;
      end = todayStr;
      label = 'Past 7 Days (1 Week)';
      days = 7;
    } else if (preset === 'month') {
      start = monthAgoStr;
      end = todayStr;
      label = 'Past 30 Days (1 Month)';
      days = 30;
    } else if (preset === 'custom') {
      start = customStartDate || todayStr;
      end = customEndDate || todayStr;
      const d1 = new Date(start);
      const d2 = new Date(end);
      const diffTime = Math.max(0, d2.getTime() - d1.getTime());
      days = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
      label = `Custom (${days} Day${days === 1 ? '' : 's'})`;
    }

    return { startDate: start, endDate: end, durationLabel: label, durationDays: days };
  }, [preset, todayStr, yesterdayStr, specificDay, twoDaysAgoStr, weekAgoStr, monthAgoStr, customStartDate, customEndDate, sales, expenses, health, breeding, milk, mortalities]);

  // Document Reference ID for audit trail
  const docRefId = useMemo(() => {
    return `SGM-AUD-${startDate.replace(/-/g, '')}-${endDate.replace(/-/g, '')}`;
  }, [startDate, endDate]);

  // Date checker (inclusive)
  const isWithinRange = (dateString?: string) => {
    if (preset === 'all_time') return true;
    if (!dateString) return false;
    const itemDate = dateString.split('T')[0];
    return itemDate >= startDate && itemDate <= endDate;
  };

  // Filtered records
  const filteredMilk = useMemo(() => milk.filter(m => isWithinRange(m.date)), [milk, startDate, endDate, preset]);
  const filteredSales = useMemo(() => sales.filter(s => isWithinRange(s.sale_date)), [sales, startDate, endDate, preset]);
  const filteredExpenses = useMemo(() => expenses.filter(e => isWithinRange(e.date)), [expenses, startDate, endDate, preset]);
  const filteredHealth = useMemo(() => health.filter(h => isWithinRange(h.checkup_date)), [health, startDate, endDate, preset]);
  const filteredBreeding = useMemo(
    () => breeding.filter(b => isWithinRange(b.mating_date) || isWithinRange(b.actual_birth_date)),
    [breeding, startDate, endDate, preset]
  );
  const filteredMortalities = useMemo(
    () => mortalities.filter(m => isWithinRange(m.death_date)),
    [mortalities, startDate, endDate, preset]
  );

  // Health & Vet Sub-category Aggregates
  const healthMetrics = useMemo(() => {
    const routine = filteredHealth.filter(
      h => h.checkup_type === 'Routine' || (!h.checkup_type && h.status !== 'Under Treatment' && h.status !== 'Critical')
    );
    const vaccinations = filteredHealth.filter(
      h => h.checkup_type === 'Vaccination' || (h.treatment && (h.treatment.toLowerCase().includes('vaccin') || h.treatment.toLowerCase().includes('cd/t')))
    );
    const treatments = filteredHealth.filter(
      h => h.checkup_type === 'Illness' || h.checkup_type === 'Deworming' || h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
    );
    const activeCases = filteredHealth.filter(
      h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
    );
    const recoveredCases = filteredHealth.filter(
      h => h.status === 'Recovered' || h.status === 'Healthy'
    );
    const vetCosts = filteredExpenses
      .filter(e => e.category === 'Vet')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const lowMeds = medications.filter(m => m.quantity <= m.min_threshold);

    return {
      total: filteredHealth.length,
      routineCount: routine.length,
      vaccinationCount: vaccinations.length,
      treatmentCount: treatments.length,
      activeCasesCount: activeCases.length,
      recoveredCount: recoveredCases.length,
      mortalityCount: filteredMortalities.length,
      vetCosts,
      medStockCount: medications.length,
      lowMedsCount: lowMeds.length,
    };
  }, [filteredHealth, filteredMortalities, filteredExpenses, medications]);

  // Breeding & Reproductive Sub-category Aggregates
  const breedingMetrics = useMemo(() => {
    const confirmed = filteredBreeding.filter(
      b => (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') && b.status !== 'Delivered' && b.status !== 'Failed'
    );
    const awaiting = filteredBreeding.filter(
      b => b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Confirmed' && (b as any).pregnancy_status !== 'Confirmed' && b.conception_status !== 'Failed'
    );
    const delivered = filteredBreeding.filter(b => b.status === 'Delivered' || Boolean(b.actual_birth_date));
    const failed = filteredBreeding.filter(b => b.status === 'Failed' || b.conception_status === 'Failed');
    const kidsBorn = filteredBreeding.reduce(
      (sum, b) => sum + (Number(b.kids_born) || (b.registered_kids ? b.registered_kids.length : 0)),
      0
    );
    const successRate = filteredBreeding.length > 0
      ? Math.round(((confirmed.length + delivered.length) / filteredBreeding.length) * 100)
      : 0;

    return {
      total: filteredBreeding.length,
      confirmedCount: confirmed.length,
      awaitingCount: awaiting.length,
      deliveredCount: delivered.length,
      failedCount: failed.length,
      kidsBornCount: kidsBorn,
      activeKidsRegistry: kidGrowthRecords.filter(k => k.status !== 'Sold').length,
      successRate,
    };
  }, [filteredBreeding, kidGrowthRecords]);

  // Aggregates
  const totalMilkLiters = useMemo(
    () => filteredMilk.reduce((sum, m) => sum + (Number(m.total_liters) || 0), 0),
    [filteredMilk]
  );

  const totalSalesRevenue = useMemo(
    () => filteredSales.reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [filteredSales]
  );

  const totalExpenditure = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [filteredExpenses]
  );

  const netOperatingProfit = totalSalesRevenue - totalExpenditure;

  // Expenses category totals
  const expensesByCategory = useMemo(() => {
    const acc: Record<string, number> = { Feed: 0, Vet: 0, Equipment: 0, Labor: 0, Other: 0 };
    filteredExpenses.forEach(e => {
      const cat = e.category || 'Other';
      acc[cat] = (acc[cat] || 0) + (Number(e.amount) || 0);
    });
    return acc;
  }, [filteredExpenses]);

  // Herd status counts (current snapshot)
  // Accurately reflects active goats, pregnant does, animals under treatment/sick, quarantined, sold, and deceased
  const statusCounts = useMemo(() => {
    const deadTagSet = new Set(mortalities.map(m => (m.goat_id || '').trim().toUpperCase()));
    const soldTagSet = new Set(sales.map(s => (s.goat_id || '').trim().toUpperCase()));

    const confirmedActiveBreedingRecords = breeding.filter(b => 
      (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
      (b.status === 'Active' || !b.status)
    );

    const confirmedBreedingDoeSet = new Set(
      confirmedActiveBreedingRecords.map(b => (b.female_id || '').trim().toUpperCase())
    );

    // Animals currently under treatment from health records
    const underTreatmentTagSet = new Set<string>();
    health.forEach(h => {
      const tag = (h.goat_id || '').trim().toUpperCase();
      if (!tag || deadTagSet.has(tag) || soldTagSet.has(tag)) return;
      const statusLower = (h.status || '').toLowerCase();
      const typeLower = (h.checkup_type || '').toLowerCase();
      const condLower = (h.condition || '').toLowerCase();
      if (statusLower === 'recovered' || statusLower === 'healthy') return;
      if (
        statusLower === 'under treatment' ||
        statusLower === 'quarantined' ||
        statusLower === 'critical' ||
        statusLower === 'observation' ||
        typeLower === 'illness' ||
        typeLower === 'emergency' ||
        typeLower === 'treatment'
      ) {
        underTreatmentTagSet.add(tag);
        return;
      }
      const isRoutineOrVaccine =
        typeLower === 'routine' ||
        typeLower === 'vaccination' ||
        typeLower === 'deworming' ||
        condLower.includes('routine') ||
        condLower.includes('healthy') ||
        condLower.includes('normal');
      if (!isRoutineOrVaccine && Boolean(condLower.trim())) {
        underTreatmentTagSet.add(tag);
      }
    });

    const isDead = (g: any) =>
      g.status === 'Dead' || (g as any).status === 'Deceased' || deadTagSet.has((g.tag_number || '').trim().toUpperCase());

    const isSold = (g: any) =>
      g.status === 'Sold' || soldTagSet.has((g.tag_number || '').trim().toUpperCase());

    const isPregnant = (g: any) =>
      !isDead(g) &&
      !isSold(g) &&
      (g.status === 'Pregnant' ||
        confirmedBreedingDoeSet.has((g.tag_number || '').trim().toUpperCase()) ||
        confirmedBreedingDoeSet.has((g.id || '').trim().toUpperCase()));

    const isQuarantinedOrSick = (g: any) =>
      !isDead(g) &&
      !isSold(g) &&
      (g.status === 'Quarantine' || underTreatmentTagSet.has((g.tag_number || '').trim().toUpperCase()));

    const confirmedCount = confirmedActiveBreedingRecords.length > 0
      ? confirmedActiveBreedingRecords.length
      : goats.filter(g => isPregnant(g)).length;

    const onFarmGoats = goats.filter(g => !isDead(g) && !isSold(g));
    const quarantinedAndSickCount = Math.max(
      onFarmGoats.filter(g => isQuarantinedOrSick(g)).length,
      underTreatmentTagSet.size
    );
    const soldCount = Math.max(goats.filter(g => isSold(g)).length, soldTagSet.size);
    const deadCount = Math.max(goats.filter(g => isDead(g)).length, deadTagSet.size);

    return {
      active: onFarmGoats.length,
      pregnant: confirmedCount,
      quarantine: quarantinedAndSickCount,
      underTreatment: underTreatmentTagSet.size,
      sold: soldCount,
      dead: deadCount,
      kids: kidGrowthRecords.filter(k => k.status !== 'Sold' && (k as any).status !== 'Dead').length,
      total: Math.max(goats.length, onFarmGoats.length + soldCount + deadCount),
    };
  }, [goats, breeding, health, sales, mortalities, kidGrowthRecords]);

  // Goat lookup
  const goatMap = useMemo(() => new Map(goats.map(g => [g.tag_number.toUpperCase(), g])), [goats]);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 4000);
  };

  // Build printable HTML string for standalone rendering or iframe printing
  const generatePrintableHTML = () => {
    const activeFarmName = user?.farm_name || farmName || 'Smart Goat Farm';
    const activeEmail = user?.email || 'farm@smartgoatfarm.com';
    const activePhone = user?.phone || '—';
    const activeLocation = user?.location || '—';
    const logoImg = user?.logo_url ? `<img src="${user.logo_url}" alt="Logo" style="width:64px;height:64px;border-radius:12px;object-fit:cover;border:1px solid #ddd;" />` : `<img src="/images/nav/profile.jpg" alt="Logo" style="width:64px;height:64px;border-radius:12px;object-fit:cover;border:1px solid #ddd;" />`;

    let reportTitle = 'FARM OPERATIONS & PRODUCTION REPORT';
    if (reportCategory === 'sales') reportTitle = 'OFFICIAL GOAT SALES & COMMERCIAL REVENUE LEDGER';
    else if (reportCategory === 'expenditure') reportTitle = 'OFFICIAL FARM EXPENDITURE & OPERATING COST AUDIT';
    else if (reportCategory === 'milk') reportTitle = 'DAIRY PRODUCTION & MILK HARVEST REPORT';
    else if (reportCategory === 'health') reportTitle = 'VETERINARY CARE & CLINICAL INTERVENTIONS AUDIT';
    else if (reportCategory === 'breeding') reportTitle = 'BREEDING CYCLES & GESTATION REGISTRY';

    let contentHtml = '';

    // If Summary Report, prepend Executive Operations & Financial Performance Overview Table
    if (reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:16px 0 8px;border-bottom:2px solid #0f172a;padding-bottom:4px;color:#0f172a;font-weight:800;letter-spacing:0.3px;">
          Executive Operations & Financial Performance Overview
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:6px 10px;">Operational Ledger Department</th>
              <th style="padding:6px 10px;text-align:center;">Activity Volume</th>
              <th style="padding:6px 10px;text-align:right;">Cash Flow Inflow / Outflow</th>
              <th style="padding:6px 10px;">Operational Status / Context</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Goat Sales & Commercial Offtake</td>
              <td style="padding:6px 10px;text-align:center;">${filteredSales.length} Goats Sold</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#15803d;">+KES ${totalSalesRevenue.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#475569;">Avg KES ${filteredSales.length > 0 ? Math.round(totalSalesRevenue / filteredSales.length).toLocaleString() : '0'} per goat</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Farm Operating Expenditures</td>
              <td style="padding:6px 10px;text-align:center;">${filteredExpenses.length} Expense Logs</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#b91c1c;">-KES ${totalExpenditure.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#475569;">Feed, veterinary care & supplies</td>
            </tr>
            <tr style="background:#f8fafc;font-weight:bold;border-top:1.5px solid #cbd5e1;">
              <td style="padding:6px 10px;">Net Farm Operating Cash Position</td>
              <td style="padding:6px 10px;text-align:center;">—</td>
              <td style="padding:6px 10px;text-align:right;color:${netOperatingProfit >= 0 ? '#15803d' : '#b91c1c'};">${netOperatingProfit >= 0 ? '+' : ''}KES ${netOperatingProfit.toLocaleString()}</td>
              <td style="padding:6px 10px;">${netOperatingProfit >= 0 ? 'Operating Surplus / Profitable' : 'Operating Deficit'}</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Dairy Milk Production</td>
              <td style="padding:6px 10px;text-align:center;">${filteredMilk.length} Milking Sessions</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#0f766e;">${totalMilkLiters} Liters</td>
              <td style="padding:6px 10px;color:#475569;">Total dairy yield harvested</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Active On-Farm Herd Inventory</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.active} Head Present</td>
              <td style="padding:6px 10px;text-align:right;">—</td>
              <td style="padding:6px 10px;color:#475569;">${statusCounts.pregnant} Pregnant • ${statusCounts.underTreatment} Under Treatment • ${statusCounts.quarantine} Sick/Quarantined • ${statusCounts.sold} Sold • ${statusCounts.dead} Deceased</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Feed, Forage & Veterinary Inventory</td>
              <td style="padding:6px 10px;text-align:center;">${feeds.length} Feeds • ${fodder.length} Forage • ${medications.length} Meds</td>
              <td style="padding:6px 10px;text-align:right;">—</td>
              <td style="padding:6px 10px;color:#475569;">${feeds.filter(f => f.quantity <= f.min_threshold).length + fodder.filter(f => f.quantity <= f.min_threshold).length + medications.filter(m => m.quantity <= m.min_threshold).length} Low-Stock Alert(s)</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // If Sales Report or Summary
    if (reportCategory === 'sales' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #15803d;padding-bottom:4px;color:#15803d;font-weight:800;letter-spacing:0.3px;">
          Goat Sales & Revenue Transactions (${filteredSales.length} Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#f0fdf4;text-align:left;border-bottom:1.5px solid #86efac;">
              <th style="padding:6px 8px;">Date</th>
              <th style="padding:6px 8px;">Goat Tag ID</th>
              <th style="padding:6px 8px;">Goat Name & Breed</th>
              <th style="padding:6px 8px;">Buyer / Customer</th>
              <th style="padding:6px 8px;text-align:right;">Sale Price (KES)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredSales.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No goat sales recorded in this duration.</td></tr>` :
              filteredSales.map(s => {
                const g = goatMap.get(s.goat_id.toUpperCase());
                return `
                  <tr style="border-bottom:1px solid #cbd5e1;">
                    <td style="padding:6px 8px;font-family:monospace;">${s.sale_date}</td>
                    <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${s.goat_id}</td>
                    <td style="padding:6px 8px;">${g?.name ? `${g.name} (${g.breed})` : (g?.breed || 'Herd Stock')}</td>
                    <td style="padding:6px 8px;">${s.buyer_name || 'Commercial Buyer'}</td>
                    <td style="padding:6px 8px;text-align:right;font-weight:bold;color:#15803d;">KES ${Number(s.price).toLocaleString()}</td>
                  </tr>
                `;
              }).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#475569;">Total Animals Sold:</td>
              <td style="padding:6px 8px;text-align:right;color:#0f172a;">${filteredSales.length} Goats</td>
            </tr>
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#475569;">Average Price per Goat:</td>
              <td style="padding:6px 8px;text-align:right;color:#0f172a;">KES ${filteredSales.length > 0 ? Math.round(totalSalesRevenue / filteredSales.length).toLocaleString() : '0'}</td>
            </tr>
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#475569;">Active Herd Stock Remaining:</td>
              <td style="padding:6px 8px;text-align:right;color:#15803d;">${statusCounts.active} Head</td>
            </tr>
            <tr style="background:#f0fdf4;font-weight:bold;font-size:11px;border-top:2px solid #15803d;">
              <td colspan="4" style="padding:7px 8px;text-align:right;color:#14532d;text-transform:uppercase;">Total Period Sales Revenue:</td>
              <td style="padding:7px 8px;text-align:right;color:#15803d;font-weight:900;">KES ${totalSalesRevenue.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // If Expenditure Report or Summary
    if (reportCategory === 'expenditure' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #b91c1c;padding-bottom:4px;color:#b91c1c;font-weight:800;letter-spacing:0.3px;">
          Farm Expenditures & Operating Outflows (${filteredExpenses.length} Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#fef2f2;text-align:left;border-bottom:1.5px solid #fecaca;">
              <th style="padding:6px 8px;">Date</th>
              <th style="padding:6px 8px;">Category</th>
              <th style="padding:6px 8px;">Description / Title</th>
              <th style="padding:6px 8px;">Receipt # / Ref</th>
              <th style="padding:6px 8px;text-align:right;">Cost (KES)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredExpenses.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No expenditures recorded in this duration.</td></tr>` :
              filteredExpenses.map(e => `
                <tr style="border-bottom:1px solid #cbd5e1;">
                  <td style="padding:6px 8px;font-family:monospace;">${e.date}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${e.category}</td>
                  <td style="padding:6px 8px;">${e.title}${e.notes ? ` <span style="color:#64748b;font-size:10px;">(${e.notes})</span>` : ''}</td>
                  <td style="padding:6px 8px;font-family:monospace;">${e.receipt_number || '—'}</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:bold;color:#b91c1c;">KES ${Number(e.amount).toLocaleString()}</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#475569;">Total Expenditure Entries:</td>
              <td style="padding:6px 8px;text-align:right;color:#0f172a;">${filteredExpenses.length} Records</td>
            </tr>
            <tr style="background:#fef2f2;font-weight:bold;font-size:11px;border-top:2px solid #b91c1c;">
              <td colspan="4" style="padding:7px 8px;text-align:right;color:#991b1b;text-transform:uppercase;">Total Operating Costs:</td>
              <td style="padding:7px 8px;text-align:right;color:#b91c1c;font-weight:900;">KES ${totalExpenditure.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // If Milk Report or Summary
    if (reportCategory === 'milk' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #0f766e;padding-bottom:4px;color:#0f766e;font-weight:800;letter-spacing:0.3px;">
          Milk Production & Dairy Yields (${filteredMilk.length} Sessions)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#f0fdfa;text-align:left;border-bottom:1.5px solid #99f6e4;">
              <th style="padding:6px 8px;">Date</th>
              <th style="padding:6px 8px;">Goat Tag ID</th>
              <th style="padding:6px 8px;">Morning (L)</th>
              <th style="padding:6px 8px;">Evening (L)</th>
              <th style="padding:6px 8px;text-align:right;">Daily Total (L)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMilk.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No milk harvest logged in this duration.</td></tr>` :
              filteredMilk.map(m => `
                <tr style="border-bottom:1px solid #cbd5e1;">
                  <td style="padding:6px 8px;font-family:monospace;">${m.date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${m.goat_id}</td>
                  <td style="padding:6px 8px;">${m.morning_liters} L</td>
                  <td style="padding:6px 8px;">${m.evening_liters} L</td>
                  <td style="padding:6px 8px;text-align:right;font-weight:bold;color:#0f766e;">${m.total_liters} L</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#f8fafc;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#475569;">Total Milking Sessions:</td>
              <td style="padding:6px 8px;text-align:right;color:#0f172a;">${filteredMilk.length} Sessions</td>
            </tr>
            <tr style="background:#f0fdfa;font-weight:bold;font-size:11px;border-top:2px solid #0f766e;">
              <td colspan="4" style="padding:7px 8px;text-align:right;color:#115e59;text-transform:uppercase;">Total Period Harvest:</td>
              <td style="padding:7px 8px;text-align:right;color:#0f766e;font-weight:900;">${totalMilkLiters} Liters</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // If Health Report or Summary
    if (reportCategory === 'health' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #1d4ed8;padding-bottom:4px;color:#1d4ed8;font-weight:800;letter-spacing:0.3px;">
          Veterinary Care, Clinical Interventions &amp; Biosecurity Overview (${filteredHealth.length} Clinical Logs)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11px;">
          <thead>
            <tr style="background:#eff6ff;text-align:left;border-bottom:1.5px solid #bfdbfe;">
              <th style="padding:6px 8px;">Routine Checkups</th>
              <th style="padding:6px 8px;">Vaccinations</th>
              <th style="padding:6px 8px;">Clinical Treatments</th>
              <th style="padding:6px 8px;">Active Sick / Isolated</th>
              <th style="padding:6px 8px;">Mortalities</th>
              <th style="padding:6px 8px;text-align:right;">Vet Expenditure</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 8px;font-weight:bold;">${healthMetrics.routineCount} Logs</td>
              <td style="padding:6px 8px;font-weight:bold;color:#15803d;">${healthMetrics.vaccinationCount} Immunizations</td>
              <td style="padding:6px 8px;font-weight:bold;color:#b45309;">${healthMetrics.treatmentCount} Treatments</td>
              <td style="padding:6px 8px;font-weight:bold;color:#b91c1c;">${healthMetrics.activeCasesCount} Active Cases</td>
              <td style="padding:6px 8px;font-weight:bold;color:#991b1b;">${healthMetrics.mortalityCount} Deceased</td>
              <td style="padding:6px 8px;text-align:right;font-weight:bold;color:#1d4ed8;">KES ${healthMetrics.vetCosts.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#eff6ff;text-align:left;border-bottom:1.5px solid #bfdbfe;">
              <th style="padding:6px 8px;">Date</th>
              <th style="padding:6px 8px;">Goat Tag ID</th>
              <th style="padding:6px 8px;">Checkup Type</th>
              <th style="padding:6px 8px;">Condition Diagnosed</th>
              <th style="padding:6px 8px;">Treatment Administered</th>
              <th style="padding:6px 8px;">Attending Vet</th>
              <th style="padding:6px 8px;">Clinical Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredHealth.length === 0 ? `<tr><td colspan="7" style="padding:10px;text-align:center;color:#64748b;">No medical records in this duration.</td></tr>` :
              filteredHealth.map(h => `
                <tr style="border-bottom:1px solid #cbd5e1;">
                  <td style="padding:6px 8px;font-family:monospace;">${h.checkup_date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${h.goat_id}</td>
                  <td style="padding:6px 8px;">${h.checkup_type || 'Routine'}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${h.condition}</td>
                  <td style="padding:6px 8px;">${h.treatment}</td>
                  <td style="padding:6px 8px;">${h.vet_name || '—'}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${h.status || 'Healthy'}</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#eff6ff;font-weight:bold;">
              <td colspan="6" style="padding:6px 8px;text-align:right;color:#1e40af;">Total Clinical Interventions:</td>
              <td style="padding:6px 8px;color:#1d4ed8;">${filteredHealth.length} Interventions</td>
            </tr>
          </tfoot>
        </table>
      `;

      if (filteredMortalities.length > 0) {
        contentHtml += `
          <h4 style="font-size:11px;text-transform:uppercase;margin:12px 0 6px;color:#991b1b;font-weight:800;">
            Mortality &amp; Post-Mortem Audit Log (${filteredMortalities.length} Records)
          </h4>
          <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
            <thead>
              <tr style="background:#fef2f2;text-align:left;border-bottom:1.5px solid #fecaca;">
                <th style="padding:6px 8px;">Date of Death</th>
                <th style="padding:6px 8px;">Goat Tag</th>
                <th style="padding:6px 8px;">Breed / Sex</th>
                <th style="padding:6px 8px;">Primary Cause of Death</th>
                <th style="padding:6px 8px;">Age / Weight</th>
                <th style="padding:6px 8px;">Examiner / Vet</th>
              </tr>
            </thead>
            <tbody>
              ${filteredMortalities.map(m => `
                <tr style="border-bottom:1px solid #cbd5e1;">
                  <td style="padding:6px 8px;font-family:monospace;">${m.death_date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${m.goat_id}</td>
                  <td style="padding:6px 8px;">${m.breed || '—'} (${m.gender || '—'})</td>
                  <td style="padding:6px 8px;font-weight:bold;color:#991b1b;">${m.death_cause}</td>
                  <td style="padding:6px 8px;">${m.death_age || '—'}${m.death_weight_kg ? ` (${m.death_weight_kg} kg)` : ''}</td>
                  <td style="padding:6px 8px;">${m.death_examiner || '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
    }

    // If Breeding Report or Summary
    if (reportCategory === 'breeding' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #7e22ce;padding-bottom:4px;color:#7e22ce;font-weight:800;letter-spacing:0.3px;">
          Breeding, Gestation &amp; Reproductive Performance (${filteredBreeding.length} Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11px;">
          <thead>
            <tr style="background:#faf5ff;text-align:left;border-bottom:1.5px solid #e9d5ff;">
              <th style="padding:6px 8px;">Total Mating Logs</th>
              <th style="padding:6px 8px;">Confirmed Pregnant</th>
              <th style="padding:6px 8px;">Awaiting Check</th>
              <th style="padding:6px 8px;">Delivered / Kidded</th>
              <th style="padding:6px 8px;">Kids Born</th>
              <th style="padding:6px 8px;text-align:right;">Conception Rate</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 8px;font-weight:bold;">${breedingMetrics.total} Cycles</td>
              <td style="padding:6px 8px;font-weight:bold;color:#15803d;">${breedingMetrics.confirmedCount} Does</td>
              <td style="padding:6px 8px;font-weight:bold;color:#b45309;">${breedingMetrics.awaitingCount} Pending</td>
              <td style="padding:6px 8px;font-weight:bold;color:#1d4ed8;">${breedingMetrics.deliveredCount} Deliveries</td>
              <td style="padding:6px 8px;font-weight:bold;color:#7e22ce;">${breedingMetrics.kidsBornCount} Kids</td>
              <td style="padding:6px 8px;text-align:right;font-weight:bold;color:#15803d;">${breedingMetrics.successRate}%</td>
            </tr>
          </tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#faf5ff;text-align:left;border-bottom:1.5px solid #e9d5ff;">
              <th style="padding:6px 8px;">Mating Date</th>
              <th style="padding:6px 8px;">Dam (Female)</th>
              <th style="padding:6px 8px;">Sire (Male)</th>
              <th style="padding:6px 8px;">Method / Breed</th>
              <th style="padding:6px 8px;">Conception</th>
              <th style="padding:6px 8px;">Expected / Actual Birth</th>
              <th style="padding:6px 8px;">Status / Kids</th>
            </tr>
          </thead>
          <tbody>
            ${filteredBreeding.length === 0 ? `<tr><td colspan="7" style="padding:10px;text-align:center;color:#64748b;">No breeding events in this duration.</td></tr>` :
              filteredBreeding.map(b => `
                <tr style="border-bottom:1px solid #cbd5e1;">
                  <td style="padding:6px 8px;font-family:monospace;">${b.mating_date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;color:#7e22ce;">${b.female_id}</td>
                  <td style="padding:6px 8px;font-family:monospace;">${b.male_id}</td>
                  <td style="padding:6px 8px;">${b.mating_method || 'Natural'}${b.breed ? ` (${b.breed})` : ''}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${b.conception_status || 'Pending'}</td>
                  <td style="padding:6px 8px;font-family:monospace;">${b.actual_birth_date ? `Born: ${b.actual_birth_date}` : (b.expected_birth || '—')}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${b.status || 'Active'}${b.kids_born ? ` (${b.kids_born} kids)` : ''}</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#faf5ff;font-weight:bold;">
              <td colspan="6" style="padding:6px 8px;text-align:right;color:#6b21a8;">Total Mating &amp; Gestation Logs:</td>
              <td style="padding:6px 8px;color:#7e22ce;">${filteredBreeding.length} Logs (${breedingMetrics.kidsBornCount} Kids)</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // If Summary Report, append Herd Census & Biological Classification Breakdown Table
    if (reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:20px 0 8px;border-bottom:2px solid #0f172a;padding-bottom:4px;color:#0f172a;font-weight:800;letter-spacing:0.3px;">
          Herd Census & Biological Classification Breakdown
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:6px 10px;">Classification Category</th>
              <th style="padding:6px 10px;text-align:center;">Head Count</th>
              <th style="padding:6px 10px;text-align:center;">% of Total Registered</th>
              <th style="padding:6px 10px;">Management Protocol Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#15803d;">Active Herd (On-Farm)</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.active}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.active / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Active grazing, breeding & milk production herd</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#7e22ce;">Pregnant Does</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.pregnant}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.pregnant / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Confirmed gestation / expectant maternity pens</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#b45309;">Under Treatment / Sick / Quarantined</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.quarantine}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.quarantine / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Active veterinary treatment (${statusCounts.underTreatment}) &amp; biosecurity isolation</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#475569;">Sold / Commercial Offtake</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.sold}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.sold / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Completed commercial livestock sales &amp; transfers</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#991b1b;">Mortality / Deceased</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.dead}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.dead / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Recorded herd mortalities</td>
            </tr>
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:bold;border-top:1.5px solid #0f172a;">
              <td style="padding:7px 10px;">Total Registered Herd History:</td>
              <td style="padding:7px 10px;text-align:center;">${statusCounts.total} Goats</td>
              <td style="padding:7px 10px;text-align:center;">100%</td>
              <td style="padding:7px 10px;">Full historical registry</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const docRefId = `SGM-AUD-${startDate.replace(/-/g, '')}-${endDate.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${activeFarmName} - ${reportTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; }
    html, body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1f2937;
      background: #fff;
      margin: 0 auto;
      padding: 14px 18px;
      line-height: 1.45;
      font-size: 11px;
      width: 210mm;
      max-width: 210mm;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-btn-bar {
      margin-bottom: 20px;
      padding: 12px 16px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .header-box {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2.5px solid #059669;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .farm-brand { display: flex; align-items: center; gap: 14px; }
    .farm-title { font-size: 22px; font-weight: 900; margin: 0; color: #111827; letter-spacing: -0.5px; }
    .farm-email { font-size: 12px; font-weight: 600; color: #059669; margin-top: 3px; }
    .farm-meta { font-size: 10.5px; color: #6b7280; margin-top: 3px; }
    .doc-meta { text-align: right; font-size: 10.5px; color: #4b5563; }
    .doc-meta strong { color: #111827; }
    .report-badge {
      display: inline-block;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 3px 10px;
      border-radius: 9999px;
      font-weight: 800;
      font-size: 10px;
      letter-spacing: 0.5px;
      margin-top: 6px;
      text-transform: uppercase;
    }

    table {
      width: 100% !important;
      border-collapse: collapse !important;
      margin-bottom: 20px !important;
      font-size: 11px !important;
      border: 1.5px solid #334155 !important;
    }
    th, td {
      border: 1px solid #64748b !important;
      padding: 6px 8px !important;
    }
    th {
      background-color: #f1f5f9 !important;
      color: #0f172a !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      font-size: 10px !important;
      letter-spacing: 0.3px !important;
      border-bottom: 1.5px solid #334155 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    tbody tr:nth-child(even) { background-color: #f8fafc; }
    tbody tr:hover { background-color: #f1f5f9; }
    tfoot td {
      border-top: 1.5px solid #334155 !important;
      font-weight: 700;
      padding: 7px 8px;
      background: #f1f5f9 !important;
    }

    .report-footer {
      border-top: 2px solid #cbd5e1;
      margin-top: 28px;
      padding-top: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: #64748b;
    }

    @media print {
      .print-btn-bar { display: none !important; }
      body { padding: 0 !important; width: 100% !important; max-width: 100% !important; }
      @page { size: A4 portrait; margin: 10mm 12mm; }
      table { border: 1.5px solid #334155 !important; page-break-inside: auto; }
      tr { page-break-inside: avoid; page-break-after: auto; }
      thead { display: table-header-group; }
      tfoot { display: table-footer-group; }
      th { border: 1.5px solid #334155 !important; background-color: #f1f5f9 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      td { border: 1px solid #64748b !important; }
    }
  </style>
</head>
<body>
  <div class="print-btn-bar">
    <div>
      <span style="font-weight:700;font-size:13px;color:#065f46;">
        Official Executive Farm Report Ready for Print & PDF
      </span>
      <div style="font-size:11px;color:#047857;margin-top:2px;">
        Formatted for Standard A4 Paper with high-contrast audit typography.
      </div>
    </div>
    <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:8px 18px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:12px;box-shadow:0 1px 2px rgba(0,0,0,0.1);">
      🖨️ Print Report / Save PDF
    </button>
  </div>

  <div class="header-box">
    <div class="farm-brand">
      ${logoImg}
      <div>
        <h1 class="farm-title">${activeFarmName}</h1>
        <div class="farm-email">✉️ ${activeEmail}</div>
        <div class="farm-meta">📍 ${activeLocation} | 📞 ${activePhone}</div>
      </div>
    </div>
    <div class="doc-meta">
      <div><strong>Document Type:</strong> ${reportTitle}</div>
      <div><strong>Document Ref:</strong> <span style="font-family:monospace;font-weight:bold;color:#111827;">${docRefId}</span></div>
      <div><strong>Reporting Window:</strong> ${durationLabel}</div>
      <div><strong>Dates:</strong> ${startDate} → ${endDate} (${durationDays} days)</div>
      <div><strong>Generated:</strong> ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      <div><span class="report-badge">Verified Farm Operations Audit</span></div>
    </div>
  </div>

  ${contentHtml}

  <!-- Formal Authorization & Sign-Off Block -->
  <div style="margin-top: 36px; padding-top: 18px; border-top: 1.5px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 11px; page-break-inside: avoid;">
    <div style="width: 44%;">
      <div style="border-bottom: 1.5px solid #475569; height: 36px; margin-bottom: 6px;"></div>
      <div style="font-weight: bold; color: #0f172a;">Farm Administrator / Manager Signature</div>
      <div style="color: #64748b; font-size: 10px; margin-top: 2px;">Name: ${user?.owner_name || 'Farm Manager'} • Date: _________________</div>
    </div>
    <div style="width: 44%; text-align: right;">
      <div style="border-bottom: 1.5px solid #475569; height: 36px; margin-bottom: 6px;"></div>
      <div style="font-weight: bold; color: #0f172a;">Attending Veterinary Officer / Audit Stamp</div>
      <div style="color: #64748b; font-size: 10px; margin-top: 2px;">License / Stamp: ______________________ • Date: _________________</div>
    </div>
  </div>

  <!-- Report Footer -->
  <div class="report-footer">
    <div>© ${new Date().getFullYear()} <strong>${activeFarmName}</strong>. All rights reserved. • Generated on ${new Date().toLocaleDateString()}</div>
    <div>Document Ref: <strong style="font-family:monospace;">${docRefId}</strong> • Verified Operations Audit</div>
  </div>
</body>
</html>`;
  };

  // 1. Direct Print Function (Uses dedicated hidden iframe with native print fallback)
  const handlePrint = () => {
    try {
      showToast('Opening print dialog for ' + durationLabel + ' ' + reportCategory + ' report...');
      
      // Attempt iframe printing for isolated clean styling
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const htmlContent = generatePrintableHTML();
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(htmlContent);
        doc.close();

        setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch (e) {
            console.warn('Iframe print failed, falling back to window.print():', e);
            window.print();
          } finally {
            setTimeout(() => {
              try { document.body.removeChild(iframe); } catch {}
            }, 3000);
          }
        }, 500);
      } else {
        window.print();
      }
    } catch (err) {
      console.warn('Print error fallback:', err);
      window.print();
    }
  };

  // 2. Download Standalone Printable HTML Report
  const handleDownloadHTML = () => {
    const html = generatePrintableHTML();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Farm_Report_${reportCategory}_${(user?.farm_name || farmName).replace(/\s+/g, '_')}_${startDate}_to_${endDate}.html`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Printable HTML Report downloaded! You can open it in any browser and print.');
  };

  // 3. Download Specific CSV
  const handleExportCSV = () => {
    let csv = '';
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const activeFarmName = user?.farm_name || farmName;
    const activeEmail = user?.email || 'farm@smartgoatfarm.com';

    csv += `# SMART GOAT FARM - ${activeFarmName.toUpperCase()}\n`;
    csv += `# Farm Email: ${activeEmail}\n`;
    csv += `# Report Category: ${reportCategory.toUpperCase()}\n`;
    csv += `# Duration Window: ${durationLabel} (${startDate} to ${endDate})\n`;
    csv += `# Total Duration: ${durationDays} day(s)\n`;
    csv += `# Generated On: ${new Date().toLocaleString()}\n\n`;

    if (reportCategory === 'sales') {
      csv += `--- GOAT SALES LEDGER (${filteredSales.length} records, Total: KES ${totalSalesRevenue.toLocaleString()}) ---\n`;
      csv += ['Date', 'Goat Tag', 'Goat Name', 'Breed', 'Buyer Name', 'Sale Price (KES)'].map(escapeCsv).join(',') + '\n';
      filteredSales.forEach(s => {
        const g = goatMap.get(s.goat_id.toUpperCase());
        csv += [s.sale_date, s.goat_id, g?.name || '—', g?.breed || '—', s.buyer_name, s.price].map(escapeCsv).join(',') + '\n';
      });
    } else if (reportCategory === 'expenditure') {
      csv += `--- FARM EXPENDITURE & OPERATING EXPENSES (${filteredExpenses.length} records, Total: KES ${totalExpenditure.toLocaleString()}) ---\n`;
      csv += ['Date', 'Category', 'Expense Title', 'Receipt / Ref #', 'Notes', 'Amount (KES)'].map(escapeCsv).join(',') + '\n';
      filteredExpenses.forEach(e => {
        csv += [e.date, e.category, e.title, e.receipt_number || '—', e.notes || '—', e.amount].map(escapeCsv).join(',') + '\n';
      });
    } else if (reportCategory === 'milk') {
      csv += `--- MILK HARVEST LOGS (${filteredMilk.length} records, Total: ${totalMilkLiters} L) ---\n`;
      csv += ['Date', 'Goat Tag', 'Morning (L)', 'Evening (L)', 'Total (L)'].map(escapeCsv).join(',') + '\n';
      filteredMilk.forEach(m => {
        csv += [m.date, m.goat_id, m.morning_liters, m.evening_liters, m.total_liters].map(escapeCsv).join(',') + '\n';
      });
    } else if (reportCategory === 'health') {
      csv += `--- VETERINARY CARE & CLINICAL HEALTH SUMMARY ---\n`;
      csv += `Total Clinical Interventions: ${healthMetrics.total}\n`;
      csv += `Routine Checkups: ${healthMetrics.routineCount}\n`;
      csv += `Vaccinations Administered: ${healthMetrics.vaccinationCount}\n`;
      csv += `Clinical Treatments / Deworming: ${healthMetrics.treatmentCount}\n`;
      csv += `Active Sick / Isolated Cases: ${healthMetrics.activeCasesCount}\n`;
      csv += `Recorded Mortalities: ${healthMetrics.mortalityCount}\n`;
      csv += `Total Vet Expenditure: KES ${healthMetrics.vetCosts.toLocaleString()}\n\n`;

      csv += `--- VETERINARY CONSULTATIONS & INTERVENTIONS (${filteredHealth.length} records) ---\n`;
      csv += ['Checkup Date', 'Goat Tag', 'Checkup Type', 'Condition Diagnosed', 'Treatment Administered', 'Attending Vet', 'Clinical Status'].map(escapeCsv).join(',') + '\n';
      filteredHealth.forEach(h => {
        csv += [h.checkup_date, h.goat_id, h.checkup_type || 'Routine', h.condition, h.treatment, h.vet_name || '—', h.status || 'Healthy'].map(escapeCsv).join(',') + '\n';
      });
      if (filteredMortalities.length > 0) {
        csv += `\n--- RECORDED MORTALITIES & POST-MORTEM AUDIT (${filteredMortalities.length} records) ---\n`;
        csv += ['Death Date', 'Goat Tag', 'Breed', 'Gender', 'Cause of Death', 'Age at Death', 'Examiner / Vet'].map(escapeCsv).join(',') + '\n';
        filteredMortalities.forEach(m => {
          csv += [m.death_date, m.goat_id, m.breed || '—', m.gender || '—', m.death_cause, m.death_age || '—', m.death_examiner || '—'].map(escapeCsv).join(',') + '\n';
        });
      }
    } else if (reportCategory === 'breeding') {
      csv += `--- BREEDING & REPRODUCTIVE PERFORMANCE SUMMARY ---\n`;
      csv += `Total Mating Cycles: ${breedingMetrics.total}\n`;
      csv += `Confirmed Pregnant Does: ${breedingMetrics.confirmedCount}\n`;
      csv += `Awaiting Pregnancy Check: ${breedingMetrics.awaitingCount}\n`;
      csv += `Completed Deliveries: ${breedingMetrics.deliveredCount}\n`;
      csv += `Total Kids Born: ${breedingMetrics.kidsBornCount}\n`;
      csv += `Conception Success Rate: ${breedingMetrics.successRate}%\n\n`;

      csv += `--- BREEDING & GESTATION REGISTRY (${filteredBreeding.length} records) ---\n`;
      csv += ['Mating Date', 'Dam (Female)', 'Sire (Male)', 'Method', 'Conception Status', 'Expected Kidding', 'Actual Birth Date', 'Kids Born', 'Status'].map(escapeCsv).join(',') + '\n';
      filteredBreeding.forEach(b => {
        csv += [
          b.mating_date,
          b.female_id,
          b.male_id,
          b.mating_method || 'Natural',
          b.conception_status || 'Pending',
          b.expected_birth || '—',
          b.actual_birth_date || '—',
          b.kids_born ?? 0,
          b.status || 'Active',
        ].map(escapeCsv).join(',') + '\n';
      });
    } else {
      // Combined Summary
      csv += `--- FINANCIAL SUMMARY ---\n`;
      csv += `Total Sales Revenue: KES ${totalSalesRevenue.toLocaleString()}\n`;
      csv += `Total Expenditures: KES ${totalExpenditure.toLocaleString()}\n`;
      csv += `Net Operating Cash Flow: KES ${netOperatingProfit.toLocaleString()}\n\n`;

      csv += `--- SALES TRANSACTIONS (${filteredSales.length} records) ---\n`;
      csv += ['Date', 'Goat Tag', 'Buyer Name', 'Sale Price (KES)'].map(escapeCsv).join(',') + '\n';
      filteredSales.forEach(s => {
        csv += [s.sale_date, s.goat_id, s.buyer_name, s.price].map(escapeCsv).join(',') + '\n';
      });
      csv += '\n';

      csv += `--- EXPENSES (${filteredExpenses.length} records) ---\n`;
      csv += ['Date', 'Category', 'Expense Title', 'Amount (KES)'].map(escapeCsv).join(',') + '\n';
      filteredExpenses.forEach(e => {
        csv += [e.date, e.category, e.title, e.amount].map(escapeCsv).join(',') + '\n';
      });
      csv += '\n';

      csv += `--- HEALTH & VETERINARY INTERVENTIONS (${filteredHealth.length} records) ---\n`;
      csv += ['Checkup Date', 'Goat Tag', 'Checkup Type', 'Condition', 'Treatment', 'Attending Vet', 'Status'].map(escapeCsv).join(',') + '\n';
      filteredHealth.forEach(h => {
        csv += [h.checkup_date, h.goat_id, h.checkup_type || 'Routine', h.condition, h.treatment, h.vet_name || '—', h.status || 'Healthy'].map(escapeCsv).join(',') + '\n';
      });
      csv += '\n';

      csv += `--- BREEDING & GESTATION (${filteredBreeding.length} records) ---\n`;
      csv += ['Mating Date', 'Dam (Female)', 'Sire (Male)', 'Conception Status', 'Expected Kidding', 'Kids Born', 'Status'].map(escapeCsv).join(',') + '\n';
      filteredBreeding.forEach(b => {
        csv += [b.mating_date, b.female_id, b.male_id, b.conception_status || 'Pending', b.expected_birth || '—', b.kids_born ?? 0, b.status || 'Active'].map(escapeCsv).join(',') + '\n';
      });
      csv += '\n';

      csv += `--- MILK HARVESTS (${filteredMilk.length} records) ---\n`;
      csv += ['Date', 'Goat Tag', 'Total (L)'].map(escapeCsv).join(',') + '\n';
      filteredMilk.forEach(m => {
        csv += [m.date, m.goat_id, m.total_liters].map(escapeCsv).join(',') + '\n';
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Farm_Report_${reportCategory}_${(user?.farm_name || farmName).replace(/\s+/g, '_')}_${startDate}_to_${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${reportCategory.toUpperCase()} CSV successfully!`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:static">
      <div className="bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-none print:w-full print:max-w-none">
        
        {/* Toast Alert Feedback */}
        {feedbackToast && (
          <div className="no-print bg-emerald-600 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between shadow-md">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {feedbackToast}
            </span>
            <button onClick={() => setFeedbackToast(null)} className="text-white/80 hover:text-white">✕</button>
          </div>
        )}

        {/* Top Control Bar (Hidden when printing) */}
        <div className="no-print px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-stone-50/80 dark:bg-stone-800/60">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Generate Specific Farm Report</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Filter by specific area (Sales, Expenditure, Milk, Health, Breeding, or Summary) and exact duration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              id="btn-print-report"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              title="Print document directly or save as A4 PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF (A4)</span>
            </button>

            <button
              type="button"
              id="btn-download-report-html"
              onClick={handleDownloadHTML}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-black text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              title="Download standalone A4 printable HTML document"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Download A4 Report (HTML)</span>
            </button>

            <button
              type="button"
              id="btn-download-report-csv"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded-xl text-xs font-semibold transition-colors"
              title="Export filtered data to CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              id="btn-close-report-modal"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-200 dark:hover:bg-stone-700"
              aria-label="Close Report Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dual Toolbar: Category Selector & Duration Selector (Hidden when printing) */}
        <div className="no-print px-6 py-3.5 bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 space-y-3">
          
          {/* Specific Report Categories Selector */}
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-300 mr-1 flex items-center gap-1">
              <span>Report Type:</span>
            </span>
            {[
              { id: 'summary', label: 'Summary', icon: FileText },
              { id: 'sales', label: 'Sales & Revenue', icon: DollarSign },
              { id: 'expenditure', label: 'Expenditure & Costs', icon: Receipt },
              { id: 'milk', label: 'Milk Yield', icon: Milk },
              { id: 'health', label: 'Health & Vet', icon: Stethoscope },
              { id: 'breeding', label: 'Breeding Schedule', icon: Baby },
            ].map(cat => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  id={`btn-report-cat-${cat.id}`}
                  type="button"
                  onClick={() => setReportCategory(cat.id as ReportCategory)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    reportCategory === cat.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Duration Presets Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 dark:border-stone-800">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1 mr-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              Duration:
            </span>
            {[
              { id: 'all_time', label: 'All Records' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'specific_day', label: 'Specific Day' },
              { id: '2days', label: 'Last 2 Days' },
              { id: 'week', label: 'Past 7 Days' },
              { id: 'month', label: '1 Month' },
              { id: 'custom', label: 'Custom Range' },
            ].map(item => (
              <button
                key={item.id}
                id={`btn-preset-${item.id}`}
                type="button"
                onClick={() => setPreset(item.id as DurationPreset)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                  preset === item.id
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Specific Single Day Selector */}
          {preset === 'specific_day' && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs bg-emerald-50/60 dark:bg-emerald-950/20 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/40">
              <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                Choose Specific Date to Audit:
              </span>
              <input
                id="input-report-specific-day"
                type="date"
                value={specificDay}
                onChange={e => setSpecificDay(e.target.value)}
                className="px-3 py-1 border border-stone-300 dark:border-stone-700 rounded-lg text-xs bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-mono"
              />
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                Filtering all records logged on {specificDay}
              </span>
            </div>
          )}

          {/* Custom Date Range Selector */}
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-stone-600 dark:text-stone-400">From:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={e => setCustomStartDate(e.target.value)}
                  className="px-2.5 py-1 border border-stone-300 dark:border-stone-700 rounded-lg text-xs bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-stone-600 dark:text-stone-400">To:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={e => setCustomEndDate(e.target.value)}
                  className="px-2.5 py-1 border border-stone-300 dark:border-stone-700 rounded-lg text-xs bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
                />
              </div>
              <span className="text-stone-500 dark:text-stone-400 italic">
                ({durationDays} day{durationDays === 1 ? '' : 's'} duration)
              </span>
            </div>
          )}
        </div>

        {/* Printable Report Document Sheet */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-6 bg-stone-50/50 dark:bg-stone-950/40 print:p-0 print:bg-white print:space-y-4">
          
          {/* Official Farm Header Template (Includes farm logo, farm name, and email address on top) */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs print:shadow-none print:border-b-2 print:border-stone-800 print:rounded-none">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
              
              {/* Left: Farm Identity (Logo, Name, Email) */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                  {user?.logo_url ? (
                    <img
                      src={user.logo_url}
                      alt={user.farm_name || farmName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src="/images/nav/profile.jpg"
                      alt={user?.farm_name || farmName}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-black text-stone-950 dark:text-white tracking-tight">
                      {user?.farm_name || farmName}
                    </h1>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 uppercase">
                      Official {reportCategory} Report
                    </span>
                  </div>

                  {/* Farm Email Address as explicitly required on top */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-stone-600 dark:text-stone-300">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-300">
                      <Mail className="w-3.5 h-3.5 text-emerald-600" />
                      {user?.email || 'farm@smartgoatfarm.com'}
                    </span>
                    {user?.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-stone-400" />
                        {user.phone}
                      </span>
                    )}
                    {user?.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-stone-400" />
                        {user.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Report Metadata */}
              <div className="text-left sm:text-right text-xs text-stone-500 dark:text-stone-400 space-y-1">
                <div>
                  <span className="font-bold text-stone-800 dark:text-stone-200">Reporting Window: </span>
                  <span className="px-2 py-0.5 rounded-md font-bold bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700">
                    {durationLabel}
                  </span>
                </div>
                <div>
                  <span>Date Range: </span>
                  <span className="font-mono font-bold text-stone-800 dark:text-stone-200">
                    {startDate} → {endDate}
                  </span>
                </div>
                <div>
                  <span>Generated: </span>
                  <span className="font-mono">{new Date().toLocaleDateString()} at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            </div>

            {/* Document Title Banner */}
            <div className="mt-4 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                  {reportCategory === 'sales' && 'Official Goat Sales & Commercial Revenue Ledger'}
                  {reportCategory === 'expenditure' && 'Official Farm Expenditure & Operating Cost Audit'}
                  {reportCategory === 'milk' && 'Dairy Production & Daily Milk Harvest Log'}
                  {reportCategory === 'health' && 'Veterinary Consultations & Clinical Health Interventions'}
                  {reportCategory === 'breeding' && 'Breeding Cycles, Mating & Gestation Schedule'}
                  {reportCategory === 'summary' && 'Comprehensive Herd Operations & Financial Summary'}
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {reportCategory === 'sales' && 'Verified transaction records for animal sales, buyers, and revenue inflows.'}
                  {reportCategory === 'expenditure' && 'Comprehensive breakdown of operating outflows: feed, veterinary treatments, labor, and equipment.'}
                  {reportCategory === 'milk' && 'Morning and evening yield logs, daily harvest totals, and doe performance.'}
                  {reportCategory === 'health' && 'Diagnoses, medical treatments administered, attending veterinarians, and clinical outcomes.'}
                  {reportCategory === 'breeding' && 'Sire and dam schedules, estimated kidding dates, and breeding efficiency.'}
                  {reportCategory === 'summary' && 'Full executive summary of commercial performance, dairy yield, veterinary care, and herd census.'}
                </p>
              </div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                Duration: {durationDays} Day{durationDays === 1 ? '' : 's'} Total
              </div>
            </div>
          </div>

          {/* Highlights KPI Grid tailored to category (Screen only, hidden in print) */}
          <div className="no-print print:hidden grid grid-cols-2 sm:grid-cols-4 gap-3">
            {reportCategory === 'sales' ? (
              <>
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Total Sales Revenue</span>
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                    KES {totalSalesRevenue.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">{filteredSales.length} sale transactions</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Average Price / Goat</span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    KES {filteredSales.length > 0 ? Math.round(totalSalesRevenue / filteredSales.length).toLocaleString() : '0'}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Per commercial transaction</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Animals Sold</span>
                    <Tag className="w-4 h-4 text-stone-500" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {filteredSales.length} Goats
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Status updated to Sold</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Total Herd Left</span>
                    <Tag className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {statusCounts.active} Active
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Available in herd inventory</div>
                </div>
              </>
            ) : reportCategory === 'expenditure' ? (
              <>
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Total Expenditures</span>
                    <Receipt className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
                    KES {totalExpenditure.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">{filteredExpenses.length} expense records</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Feed & Fodder</span>
                    <TrendingDown className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    KES {(expensesByCategory['Feed'] || 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Nutrition & grazing costs</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Veterinary & Meds</span>
                    <Stethoscope className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    KES {(expensesByCategory['Vet'] || 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Vaccines, vet visits & drugs</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Equipment & Labor</span>
                    <Receipt className="w-4 h-4 text-stone-500" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    KES {((expensesByCategory['Labor'] || 0) + (expensesByCategory['Equipment'] || 0)).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Operational overhead</div>
                </div>
              </>
            ) : reportCategory === 'health' ? (
              <>
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Clinical Interventions</span>
                    <Stethoscope className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-2xl font-black text-blue-700 dark:text-blue-400">
                    {healthMetrics.total} Logs
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {healthMetrics.routineCount} routine • {healthMetrics.vaccinationCount} vaccines
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Treatments & Active Sick</span>
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
                    {healthMetrics.treatmentCount} Cases
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {healthMetrics.activeCasesCount} currently under treatment
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Mortality & Survival</span>
                    <Activity className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {healthMetrics.mortalityCount} Deceased
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {statusCounts.active} active healthy goats on farm
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Vet & Medication Cost</span>
                    <DollarSign className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="text-2xl font-black text-sky-700 dark:text-sky-400">
                    KES {healthMetrics.vetCosts.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {healthMetrics.medStockCount} med items ({healthMetrics.lowMedsCount} low stock)
                  </div>
                </div>
              </>
            ) : reportCategory === 'breeding' ? (
              <>
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Mating & Breeding Cycles</span>
                    <Activity className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="text-2xl font-black text-purple-700 dark:text-purple-400">
                    {breedingMetrics.total} Logs
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {breedingMetrics.awaitingCount} awaiting pregnancy check
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Confirmed Pregnant Does</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                    {breedingMetrics.confirmedCount} Does
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Conception rate: {breedingMetrics.successRate}%
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Deliveries & Kids Born</span>
                    <Baby className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {breedingMetrics.kidsBornCount} Kids
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Across {breedingMetrics.deliveredCount} completed delivery(s)
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Active Kids & Weaners</span>
                    <Tag className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {breedingMetrics.activeKidsRegistry} Active
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Tracked in Kid Growth registry
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Sales Revenue</span>
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                    KES {totalSalesRevenue.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">{filteredSales.length} transactions</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Expenditures</span>
                    <Receipt className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
                    KES {totalExpenditure.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">{filteredExpenses.length} expense entries</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Milk Production</span>
                    <Milk className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
                    {totalMilkLiters} <span className="text-xs font-normal text-stone-500">Liters</span>
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">{filteredMilk.length} harvests</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Net Farm Balance</span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className={`text-2xl font-black ${netOperatingProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {netOperatingProfit >= 0 ? '+' : ''}KES {netOperatingProfit.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">Revenue minus Expenses</div>
                </div>
              </>
            )}
          </div>

          {/* Section: SALES (Rendered if category is 'sales' or 'summary') */}
          {(reportCategory === 'sales' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>Goat Sales & Livestock Transactions ({filteredSales.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  Total: KES {totalSalesRevenue.toLocaleString()}
                </span>
              </div>

              {filteredSales.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Goat Tag</th>
                        <th className="px-3 py-2.5">Goat Name & Details</th>
                        <th className="px-3 py-2.5">Buyer Name</th>
                        <th className="px-3 py-2.5 font-bold text-right">Sale Price (KES)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {filteredSales.map(s => {
                        const goat = goatMap.get(s.goat_id.toUpperCase());
                        return (
                          <tr key={s.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                            <td className="px-3 py-2.5 font-mono">{s.sale_date}</td>
                            <td className="px-3 py-2.5 font-mono font-bold text-stone-900 dark:text-stone-100">
                              <span className="bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded text-stone-800 dark:text-stone-200">
                                {s.goat_id}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-stone-700 dark:text-stone-300">
                              {goat?.name ? <strong>{goat.name}</strong> : 'Herd Stock'}
                              {goat?.breed && <span className="text-stone-500 text-[11px] ml-1">({goat.breed})</span>}
                            </td>
                            <td className="px-3 py-2.5 text-stone-800 dark:text-stone-200">{s.buyer_name}</td>
                            <td className="px-3 py-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-right">
                              KES {Number(s.price).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-stone-50 dark:bg-stone-800/60 font-bold border-t border-stone-200 dark:border-stone-700">
                      <tr>
                        <td colSpan={4} className="px-3 py-1.5 text-right text-stone-600 dark:text-stone-300">
                          Animals Sold:
                        </td>
                        <td className="px-3 py-1.5 text-right text-stone-900 dark:text-stone-100 font-mono">
                          {filteredSales.length} Goats
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-3 py-1.5 text-right text-stone-600 dark:text-stone-300">
                          Average Price per Goat:
                        </td>
                        <td className="px-3 py-1.5 text-right text-stone-900 dark:text-stone-100 font-mono">
                          KES {filteredSales.length > 0 ? Math.round(totalSalesRevenue / filteredSales.length).toLocaleString() : '0'}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="px-3 py-1.5 text-right text-stone-600 dark:text-stone-300">
                          Active Herd Stock Remaining:
                        </td>
                        <td className="px-3 py-1.5 text-right text-emerald-700 dark:text-emerald-400 font-mono">
                          {statusCounts.active} Head
                        </td>
                      </tr>
                      <tr className="border-t border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/50 dark:bg-emerald-950/20">
                        <td colSpan={4} className="px-3 py-2 text-right text-emerald-950 dark:text-emerald-200 uppercase text-[11px]">
                          Total Sales Revenue:
                        </td>
                        <td className="px-3 py-2 text-right text-emerald-700 dark:text-emerald-400 font-mono text-sm font-black">
                          KES {totalSalesRevenue.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No goat sales recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: EXPENDITURES (Rendered if category is 'expenditure' or 'summary') */}
          {(reportCategory === 'expenditure' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-rose-600" />
                  <span>Farm Operating Expenditures & Costs ({filteredExpenses.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  Total: KES {totalExpenditure.toLocaleString()}
                </span>
              </div>

              {filteredExpenses.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5">Description / Title</th>
                        <th className="px-3 py-2.5">Receipt #</th>
                        <th className="px-3 py-2.5 font-bold text-right">Cost (KES)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {filteredExpenses.map(e => (
                        <tr key={e.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                          <td className="px-3 py-2.5 font-mono">{e.date}</td>
                          <td className="px-3 py-2.5">
                            <span className="px-2 py-0.5 rounded-md font-semibold text-[11px] bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {e.category}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-stone-800 dark:text-stone-200">
                            <strong>{e.title}</strong>
                            {e.notes && <div className="text-[11px] text-stone-500 mt-0.5">{e.notes}</div>}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-stone-600 dark:text-stone-400">
                            {e.receipt_number || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-bold text-rose-600 dark:text-rose-400 text-right">
                            KES {Number(e.amount).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-stone-50 dark:bg-stone-800/60 font-bold border-t border-stone-200 dark:border-stone-700">
                      <tr>
                        <td colSpan={4} className="px-3 py-2 text-right text-stone-600 dark:text-stone-300">
                          Total Period Expenditures:
                        </td>
                        <td className="px-3 py-2 text-right text-rose-600 dark:text-rose-400 font-mono text-sm">
                          KES {totalExpenditure.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No operating expenditures recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: MILK PRODUCTION (Rendered if category is 'milk' or 'summary') */}
          {(reportCategory === 'milk' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Milk className="w-4 h-4 text-emerald-600" />
                  <span>Milk Production Logs ({filteredMilk.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Total Harvest: {totalMilkLiters} Liters
                </span>
              </div>

              {filteredMilk.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Goat Tag</th>
                        <th className="px-3 py-2">Goat Name</th>
                        <th className="px-3 py-2">Morning (L)</th>
                        <th className="px-3 py-2">Evening (L)</th>
                        <th className="px-3 py-2 font-bold text-right">Daily Total (L)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {filteredMilk.map(m => {
                        const goat = goatMap.get(m.goat_id.toUpperCase());
                        return (
                          <tr key={m.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                            <td className="px-3 py-2 font-mono">{m.date}</td>
                            <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{m.goat_id}</td>
                            <td className="px-3 py-2 text-stone-700 dark:text-stone-300">{goat?.name || '—'}</td>
                            <td className="px-3 py-2 font-mono">{m.morning_liters} L</td>
                            <td className="px-3 py-2 font-mono">{m.evening_liters} L</td>
                            <td className="px-3 py-2 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-right">
                              {m.total_liters} L
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No milk production logged during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: HEALTH & VET (Rendered if category is 'health' or 'summary') */}
          {(reportCategory === 'health' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-blue-600" />
                  <span>Veterinary Checkups, Vaccinations &amp; Clinical Interventions ({filteredHealth.length} Records)</span>
                </h3>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-stone-600 dark:text-stone-400">
                    Routine: <strong>{healthMetrics.routineCount}</strong> • Vaccines: <strong>{healthMetrics.vaccinationCount}</strong> • Treatments: <strong>{healthMetrics.treatmentCount}</strong>
                  </span>
                  <span className="font-bold text-blue-700 dark:text-blue-400">
                    Vet Spend: KES {healthMetrics.vetCosts.toLocaleString()}
                  </span>
                </div>
              </div>

              {filteredHealth.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Goat Tag</th>
                        <th className="px-3 py-2">Checkup Type</th>
                        <th className="px-3 py-2">Condition Diagnosed</th>
                        <th className="px-3 py-2">Treatment Administered</th>
                        <th className="px-3 py-2">Attending Vet</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {filteredHealth.map(h => (
                        <tr key={h.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                          <td className="px-3 py-2 font-mono">{h.checkup_date}</td>
                          <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{h.goat_id}</td>
                          <td className="px-3 py-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {h.checkup_type || 'Routine'}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-medium text-stone-800 dark:text-stone-200">{h.condition}</td>
                          <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.treatment}</td>
                          <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.vet_name || '—'}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              h.status === 'Under Treatment' || h.status === 'Critical'
                                ? 'bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : 'bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                            }`}>
                              {h.status || 'Healthy'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No medical interventions recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}

              {/* Mortality Sub-table inside Health & Vet Report */}
              {filteredMortalities.length > 0 && (
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                    Recorded Mortalities &amp; Post-Mortem Audit ({filteredMortalities.length})
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-bold uppercase">
                        <tr>
                          <th className="px-3 py-2">Death Date</th>
                          <th className="px-3 py-2">Goat Tag</th>
                          <th className="px-3 py-2">Breed / Gender</th>
                          <th className="px-3 py-2">Cause of Death</th>
                          <th className="px-3 py-2">Age / Weight</th>
                          <th className="px-3 py-2">Examiner / Vet</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredMortalities.map(m => (
                          <tr key={m.id}>
                            <td className="px-3 py-2 font-mono">{m.death_date}</td>
                            <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{m.goat_id}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{m.breed || '—'} ({m.gender || '—'})</td>
                            <td className="px-3 py-2 font-semibold text-rose-700 dark:text-rose-300">{m.death_cause}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{m.death_age || '—'}{m.death_weight_kg ? ` • ${m.death_weight_kg} kg` : ''}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{m.death_examiner || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Section: BREEDING (Rendered if category is 'breeding' or 'summary') */}
          {(reportCategory === 'breeding' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                  <span>Breeding Cycles, Gestation &amp; Kidding Performance ({filteredBreeding.length} Records)</span>
                </h3>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-stone-600 dark:text-stone-400">
                    Confirmed: <strong>{breedingMetrics.confirmedCount}</strong> • Awaiting: <strong>{breedingMetrics.awaitingCount}</strong> • Delivered: <strong>{breedingMetrics.deliveredCount}</strong>
                  </span>
                  <span className="font-bold text-[#0F6E56] dark:text-[#5DCAA5]">
                    Kids Born: {breedingMetrics.kidsBornCount}
                  </span>
                </div>
              </div>

              {filteredBreeding.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs record-table-grid">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2">Mating Date</th>
                        <th className="px-3 py-2">Dam (Female)</th>
                        <th className="px-3 py-2">Sire (Male)</th>
                        <th className="px-3 py-2">Method / Breed</th>
                        <th className="px-3 py-2">Conception Status</th>
                        <th className="px-3 py-2">Expected / Actual Birth</th>
                        <th className="px-3 py-2">Status &amp; Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {filteredBreeding.map(b => (
                        <tr key={b.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50">
                          <td className="px-3 py-2 font-mono">{b.mating_date}</td>
                          <td className="px-3 py-2 font-mono font-bold text-[#0F6E56] dark:text-[#5DCAA5]">{b.female_id}</td>
                          <td className="px-3 py-2 font-mono text-stone-700 dark:text-stone-300">{b.male_id}</td>
                          <td className="px-3 py-2 text-stone-600 dark:text-stone-400">
                            {b.mating_method || 'Natural'}{b.breed ? ` (${b.breed})` : ''}
                          </td>
                          <td className="px-3 py-2 font-semibold text-stone-800 dark:text-stone-200">
                            {b.conception_status || 'Pending'}
                          </td>
                          <td className="px-3 py-2 font-mono text-stone-800 dark:text-stone-200">
                            {b.actual_birth_date ? `Born: ${b.actual_birth_date}` : (b.expected_birth || '—')}
                          </td>
                          <td className="px-3 py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                              {b.status || 'Active'}{b.kids_born ? ` • ${b.kids_born} Kids` : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No breeding cycles recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Herd Classification Snapshot (Shown on summary) */}
          {reportCategory === 'summary' && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                Herd Census & Current Classification
              </h3>
              {/* Screen: Card layout */}
              <div className="no-print print:hidden grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
                <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <div className="text-lg font-black text-emerald-800 dark:text-emerald-300">{statusCounts.active}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Active On-Farm</div>
                </div>
                <div className="p-3 bg-[#E7F4EE] dark:bg-[#04342C] border border-[#C3E6D6] dark:border-[#085041] rounded-xl">
                  <div className="text-lg font-black text-[#085041] dark:text-[#5DCAA5]">{statusCounts.pregnant}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F6E56] dark:text-[#5DCAA5]">Pregnant Does</div>
                </div>
                <div className="p-3 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl">
                  <div className="text-lg font-black text-rose-900 dark:text-rose-300">{statusCounts.quarantine}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">Sick / Treatment</div>
                </div>
                <div className="p-3 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl">
                  <div className="text-lg font-black text-stone-800 dark:text-stone-200">{statusCounts.sold}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">Sold / Transferred</div>
                </div>
                <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl">
                  <div className="text-lg font-black text-amber-900 dark:text-amber-300">{statusCounts.dead}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Deceased</div>
                </div>
                <div className="p-3 bg-stone-900 text-white rounded-xl">
                  <div className="text-lg font-black text-emerald-400">{statusCounts.total}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-300">Total Registered</div>
                </div>
              </div>

              {/* Print: Formal Census Table with visible grid lines */}
              <div className="hidden print:block overflow-x-auto">
                <table className="w-full text-left text-xs record-table-grid">
                  <thead className="bg-stone-100 font-bold uppercase">
                    <tr>
                      <th className="px-3 py-2">Classification</th>
                      <th className="px-3 py-2 text-center">Headcount</th>
                      <th className="px-3 py-2">Inventory Status</th>
                      <th className="px-3 py-2 text-right">Percentage of Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-3 py-2 font-semibold text-emerald-800">Active Goats</td>
                      <td className="px-3 py-2 text-center font-bold font-mono">{statusCounts.active}</td>
                      <td className="px-3 py-2">Healthy & Productive Herd Stock</td>
                      <td className="px-3 py-2 text-right font-mono">{statusCounts.total > 0 ? ((statusCounts.active / statusCounts.total) * 100).toFixed(1) : 0}%</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-semibold text-[#085041]">Pregnant Does</td>
                      <td className="px-3 py-2 text-center font-bold font-mono">{statusCounts.pregnant}</td>
                      <td className="px-3 py-2">Confirmed Gestating Breeding Stock</td>
                      <td className="px-3 py-2 text-right font-mono">{statusCounts.total > 0 ? ((statusCounts.pregnant / statusCounts.total) * 100).toFixed(1) : 0}%</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-semibold text-amber-800">Quarantined / Sick</td>
                      <td className="px-3 py-2 text-center font-bold font-mono">{statusCounts.quarantine}</td>
                      <td className="px-3 py-2">Under Medical Isolation / Observation</td>
                      <td className="px-3 py-2 text-right font-mono">{statusCounts.total > 0 ? ((statusCounts.quarantine / statusCounts.total) * 100).toFixed(1) : 0}%</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-semibold text-stone-600">Sold / Transferred</td>
                      <td className="px-3 py-2 text-center font-bold font-mono">{statusCounts.sold}</td>
                      <td className="px-3 py-2">Commercially Disposed Stock</td>
                      <td className="px-3 py-2 text-right font-mono">{statusCounts.total > 0 ? ((statusCounts.sold / statusCounts.total) * 100).toFixed(1) : 0}%</td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-stone-50 font-bold border-t-2 border-stone-800">
                    <tr>
                      <td className="px-3 py-2 font-black">Total Registered Herd Record</td>
                      <td className="px-3 py-2 text-center font-black font-mono">{statusCounts.total}</td>
                      <td className="px-3 py-2">Comprehensive Farm Audit</td>
                      <td className="px-3 py-2 text-right font-mono">100.0%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Report Footer */}
          <div className="pt-6 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span>© {new Date().getFullYear()} <strong className="text-stone-800 dark:text-stone-200">{user?.farm_name || farmName}</strong>. All rights reserved. • Generated on {new Date().toLocaleDateString()}</span>
            <span className="font-mono text-[11px] bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded border border-stone-200 dark:border-stone-700">Verified Farm Report • Ref: {docRefId}</span>
          </div>

        </div>

        {/* Modal Footer Controls (Hidden when printing) */}
        <div className="no-print px-6 py-3 border-t border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-800/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-stone-500 dark:text-stone-400 text-center sm:text-left">
            Active: <strong className="text-stone-800 dark:text-stone-200 uppercase">{reportCategory}</strong> report for <strong className="text-stone-800 dark:text-stone-200">{durationLabel}</strong> ({startDate} to {endDate})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-xs transition-colors"
            >
              Print Document
            </button>
            <button
              type="button"
              onClick={handleDownloadHTML}
              className="px-3.5 py-1.5 bg-stone-900 hover:bg-black text-white font-semibold rounded-xl transition-colors"
            >
              Download File
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 font-semibold rounded-xl hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
