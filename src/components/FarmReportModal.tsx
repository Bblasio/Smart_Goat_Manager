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
  Tag,
  FileSpreadsheet
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { exportSalesReportPDF } from '../utils/pdfExport';
import { downloadSalesReportExcel } from '../utils/excelExport';

export type ReportCategory = 'summary' | 'sales' | 'expenditure' | 'milk' | 'health' | 'breeding';
export type DurationPreset = 'today' | 'yesterday' | 'specific_day' | '2days' | 'week' | 'month' | 'custom';

interface FarmReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPreset?: DurationPreset;
  initialCategory?: ReportCategory;
}

export const FarmReportModal: React.FC<FarmReportModalProps> = ({
  isOpen,
  onClose,
  initialPreset = 'today',
  initialCategory = 'summary',
}) => {
  const { farmName, user, goats, breeding, sales, expenses, health, milk, mortalities = [], kidGrowthRecords = [] } = useFarm();

  const [preset, setPreset] = useState<DurationPreset>(initialPreset);
  const [reportCategory, setReportCategory] = useState<ReportCategory>(initialCategory);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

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
    let label = 'Today';
    let days = 1;

    if (preset === 'today') {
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
  }, [preset, todayStr, yesterdayStr, specificDay, twoDaysAgoStr, weekAgoStr, monthAgoStr, customStartDate, customEndDate]);

  // Document Reference ID for audit trail
  const docRefId = useMemo(() => {
    return `SGM-AUD-${startDate.replace(/-/g, '')}-${endDate.replace(/-/g, '')}`;
  }, [startDate, endDate]);

  // Date checker (inclusive)
  const isWithinRange = (dateString?: string) => {
    if (!dateString) return false;
    const itemDate = dateString.split('T')[0];
    return itemDate >= startDate && itemDate <= endDate;
  };

  // Filtered records
  const filteredMilk = useMemo(() => milk.filter(m => isWithinRange(m.date)), [milk, startDate, endDate]);
  const filteredSales = useMemo(() => sales.filter(s => isWithinRange(s.sale_date)), [sales, startDate, endDate]);
  const filteredExpenses = useMemo(() => expenses.filter(e => isWithinRange(e.date)), [expenses, startDate, endDate]);
  const filteredHealth = useMemo(() => health.filter(h => isWithinRange(h.checkup_date)), [health, startDate, endDate]);
  const filteredBreeding = useMemo(
    () => breeding.filter(b => isWithinRange(b.mating_date) || isWithinRange(b.actual_birth_date)),
    [breeding, startDate, endDate]
  );
  const filteredMortalities = useMemo(
    () => mortalities.filter(m => isWithinRange(m.death_date)),
    [mortalities, startDate, endDate]
  );

  // Aggregates
  const totalMilkLiters = useMemo(
    () => filteredMilk.reduce((sum, m) => sum + (Number(m.total_liters) || 0), 0),
    [filteredMilk]
  );

  const grossSalesReceipts = useMemo(
    () => filteredSales.reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [filteredSales]
  );

  const totalSalesBuyingCost = useMemo(() => {
    return filteredSales.reduce((sum, s) => {
      const cleanTag = (s.goat_id || '').trim().toUpperCase();
      const matchedGoat = goats.find(
        g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === s.goat_id
      );
      // Kids born on farm or goats with no purchase price carry buying price of 0
      const buyingPrice = Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
      return sum + buyingPrice;
    }, 0);
  }, [filteredSales, goats]);

  // Total revenue when calculating report should be net profit from the sales (farm earnings)
  const netSalesProfitLoss = grossSalesReceipts - totalSalesBuyingCost;
  const totalRevenue = netSalesProfitLoss;
  const totalSalesRevenue = grossSalesReceipts; // Gross sales receipts

  const totalExpenditure = useMemo(
    () => filteredExpenses.filter(e => !e.id.startsWith('exp-mort-')).reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [filteredExpenses]
  );

  const totalMortalityLosses = useMemo(() => {
    return filteredMortalities.reduce((sum, m) => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      const matchedGoat = goats.find(
        g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id
      );
      const loss = Number(m.financial_loss ?? m.purchase_price ?? matchedGoat?.purchase_price ?? 0);
      return sum + loss;
    }, 0);
  }, [filteredMortalities, goats]);

  // Net Operating Profit = Total Revenue (Net profit from sales) minus Operating Expenditures minus Mortality Losses
  const netOperatingProfit = totalRevenue - (totalExpenditure + totalMortalityLosses);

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
  // For pregnancies badges on reports, strictly take the number from the confirmed list on pregnancy & kidding records
  const statusCounts = useMemo(() => {
    const confirmedActiveBreedingRecords = breeding.filter(b => 
      (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
      (b.status === 'Active' || !b.status)
    );

    const confirmedBreedingDoeSet = new Set(
      confirmedActiveBreedingRecords.map(b => (b.female_id || '').trim().toUpperCase())
    );

    const isPregnant = (g: any) =>
      g.status === 'Pregnant' ||
      confirmedBreedingDoeSet.has((g.tag_number || '').trim().toUpperCase()) ||
      confirmedBreedingDoeSet.has((g.id || '').trim().toUpperCase());

    const confirmedCount = confirmedActiveBreedingRecords.length > 0
      ? confirmedActiveBreedingRecords.length
      : goats.filter(g => isPregnant(g) && g.status !== 'Sold' && g.status !== 'Dead').length;

    return {
      active: goats.filter(g => !isPregnant(g) && g.status !== 'Quarantine' && g.status !== 'Sold' && g.status !== 'Dead').length,
      pregnant: confirmedCount,
      quarantine: goats.filter(g => g.status === 'Quarantine').length,
      sold: goats.filter(g => g.status === 'Sold').length,
      total: goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead').length,
    };
  }, [goats, breeding]);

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
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;">
              <th style="padding:7px 10px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Operational Ledger Department</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;text-align:center;font-weight:700;color:#ffffff;">Activity Volume</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">Cash Flow Inflow / Outflow</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Operational Status / Context</th>
            </tr>
          </thead>
          <tbody>
            <tr style="background:#ffffff;">
              <td style="padding:6px 10px;font-weight:bold;">Gross Goat Sales Receipts</td>
              <td style="padding:6px 10px;text-align:center;">${filteredSales.length} Goats Sold</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#15803d;">+KES ${grossSalesReceipts.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#475569;">Avg KES ${filteredSales.length > 0 ? Math.round(grossSalesReceipts / filteredSales.length).toLocaleString() : '0'} per goat</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Cost of Sold Goats (Acquisition)</td>
              <td style="padding:6px 10px;text-align:center;">Original Purchase Price</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#475569;">-KES ${totalSalesBuyingCost.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#475569;">Purchase price carried (KES 0 for farm-born kids)</td>
            </tr>
            <tr style="background:#f0fdf4;">
              <td style="padding:6px 10px;font-weight:bold;">Total Revenue (Net Profit from Sales)</td>
              <td style="padding:6px 10px;text-align:center;">Net Sales Farm Income</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:${totalRevenue >= 0 ? '#15803d' : '#b91c1c'};">${totalRevenue >= 0 ? '+' : ''}KES ${totalRevenue.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#166534;font-weight:600;">Net sales profit recognized by farm</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;">Farm Operating Expenditures</td>
              <td style="padding:6px 10px;text-align:center;">${filteredExpenses.length} Expense Logs</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#b91c1c;">-KES ${totalExpenditure.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#475569;">Feed, veterinary care & supplies</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#b91c1c;">Livestock Mortality Losses</td>
              <td style="padding:6px 10px;text-align:center;color:#b91c1c;font-weight:bold;">${filteredMortalities.length} Deceased Goats</td>
              <td style="padding:6px 10px;text-align:right;font-weight:bold;color:#b91c1c;">-KES ${totalMortalityLosses.toLocaleString()}</td>
              <td style="padding:6px 10px;color:#b91c1c;">Asset loss based on original purchase price</td>
            </tr>
            <tr style="background:#f8fafc;font-weight:bold;border-top:1.5px solid #cbd5e1;">
              <td style="padding:6px 10px;">Net Farm Operating Profit</td>
              <td style="padding:6px 10px;text-align:center;">—</td>
              <td style="padding:6px 10px;text-align:right;color:${netOperatingProfit >= 0 ? '#15803d' : '#b91c1c'};">${netOperatingProfit >= 0 ? '+' : ''}KES ${netOperatingProfit.toLocaleString()}</td>
              <td style="padding:6px 10px;">${netOperatingProfit >= 0 ? 'Operating Surplus / Profitable' : 'Operating Deficit (Deducting expenses & mortality losses)'}</td>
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
              <td style="padding:6px 10px;color:#475569;">${statusCounts.pregnant} Pregnant • ${statusCounts.quarantine} Quarantined • ${statusCounts.sold} Sold</td>
            </tr>
          </tbody>
        </table>
      `;
    }

    // If Sales Report or Summary
    if (reportCategory === 'sales' || reportCategory === 'summary') {
      const isSalesOnly = reportCategory === 'sales';
      const paddedBlankRowsCount = isSalesOnly ? Math.max(0, 4 - filteredSales.length) : 0;

      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #064e3b;padding-bottom:4px;color:#064e3b;font-weight:800;letter-spacing:0.3px;">
          SALES REPORT (${filteredSales.length} Transactions)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;border:1px solid #cbd5e1;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;">
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:center;width:40px;font-weight:700;color:#ffffff;">NO</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">DATE</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">GOAT TAG</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">BUYER NAME</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">BUYING PRICE (KES)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">SALE PRICE (KES)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">PROFIT / LOSS (KES)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredSales.length === 0 ? `<tr><td colspan="7" style="padding:10px;text-align:center;color:#64748b;">No goat sales recorded in this duration.</td></tr>` :
              filteredSales.map((s, idx) => {
                const g = goatMap.get(s.goat_id.toUpperCase()) || goats.find(item => item.id === s.goat_id || (item.tag_number || '').toUpperCase() === s.goat_id.toUpperCase());
                const bPrice = Number(s.purchase_price ?? g?.purchase_price ?? 0);
                const sPrice = Number(s.price || 0);
                const pLoss = sPrice - bPrice;
                const formattedSaleDate = (() => {
                  try {
                    const d = new Date(s.sale_date);
                    return isNaN(d.getTime()) ? s.sale_date : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                  } catch {
                    return s.sale_date;
                  }
                })();
                const isProfitable = pLoss >= 0;
                return `
                  <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
                    <td style="padding:7px 8px;text-align:center;color:#475569;border:1px solid #cbd5e1;">${idx + 1}</td>
                    <td style="padding:7px 8px;border:1px solid #cbd5e1;font-weight:500;">${formattedSaleDate}</td>
                    <td style="padding:7px 8px;font-weight:bold;border:1px solid #cbd5e1;">${s.goat_id}</td>
                    <td style="padding:7px 8px;border:1px solid #cbd5e1;">${s.buyer_name || 'Buyer'}</td>
                    <td style="padding:7px 8px;text-align:right;border:1px solid #cbd5e1;color:#1e293b;">
                      ${bPrice.toLocaleString()}
                    </td>
                    <td style="padding:7px 8px;text-align:right;border:1px solid #cbd5e1;color:#1e293b;font-weight:600;">
                      ${sPrice.toLocaleString()}
                    </td>
                    <td style="padding:7px 8px;text-align:right;border:1px solid #cbd5e1;font-weight:bold;background:${isProfitable ? '#ecfdf5' : '#fee2e2'};color:${isProfitable ? '#15803d' : '#b91c1c'};">
                      ${isProfitable ? '+' : ''}${pLoss.toLocaleString()}
                    </td>
                  </tr>
                `;
              }).join('')
            }
            ${Array.from({ length: paddedBlankRowsCount }).map((_, pIdx) => `
              <tr style="border-bottom:1px solid #cbd5e1;height:28px;">
                <td style="padding:7px 8px;text-align:center;color:#94a3b8;border:1px solid #cbd5e1;">${filteredSales.length + pIdx + 1}</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
                <td style="padding:7px 8px;border:1px solid #cbd5e1;">&nbsp;</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#ecfdf5;font-weight:bold;border-top:2px solid #064e3b;">
              <td colspan="4" style="padding:8px;text-align:right;color:#064e3b;font-weight:900;letter-spacing:0.5px;border:1px solid #cbd5e1;">TOTALS</td>
              <td style="padding:8px;text-align:right;color:#064e3b;font-weight:bold;border:1px solid #cbd5e1;">${totalSalesBuyingCost.toLocaleString()}</td>
              <td style="padding:8px;text-align:right;color:#064e3b;font-weight:bold;border:1px solid #cbd5e1;">${grossSalesReceipts.toLocaleString()}</td>
              <td style="padding:8px;text-align:right;color:#064e3b;font-weight:900;border:1px solid #cbd5e1;">${totalRevenue >= 0 ? '+' : ''}${totalRevenue.toLocaleString()}</td>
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
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;border-bottom:1.5px solid #0B5643;">
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Date</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Category</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Description / Title</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Receipt # / Ref</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">Cost (KES)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredExpenses.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No expenditures recorded in this duration.</td></tr>` :
              filteredExpenses.map((e, idx) => `
                <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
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

        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #b91c1c;padding-bottom:4px;color:#b91c1c;font-weight:800;letter-spacing:0.3px;">
          Livestock Mortality & Asset Losses (${filteredMortalities.length} Deceased Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;border-bottom:1.5px solid #0B5643;">
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Death Date</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Goat Tag ID</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Goat Details</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Cause of Death</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">Buying Price (KES)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">Recorded Financial Loss (KES)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMortalities.length === 0 ? `<tr><td colspan="6" style="padding:10px;text-align:center;color:#64748b;">No livestock mortality recorded in this duration.</td></tr>` :
              filteredMortalities.map((m, idx) => {
                const g = goatMap.get((m.goat_id || '').toUpperCase()) || goats.find(item => item.id === m.goat_id);
                const bPrice = Number(m.purchase_price ?? g?.purchase_price ?? 0);
                const recordedLoss = Number(m.financial_loss ?? bPrice);
                return `
                  <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
                    <td style="padding:6px 8px;font-family:monospace;">${m.death_date || '—'}</td>
                    <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${m.goat_id || '—'}</td>
                    <td style="padding:6px 8px;">${g?.name ? `${g.name} (${g.breed})` : (g?.breed || 'Herd Stock')}</td>
                    <td style="padding:6px 8px;color:#b91c1c;">${m.death_cause || 'Deceased'}</td>
                    <td style="padding:6px 8px;text-align:right;font-family:monospace;color:#475569;">KES ${bPrice.toLocaleString()}</td>
                    <td style="padding:6px 8px;text-align:right;font-weight:bold;font-family:monospace;color:#b91c1c;">-KES ${recordedLoss.toLocaleString()}</td>
                  </tr>
                `;
              }).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#fef2f2;font-weight:bold;font-size:11px;border-top:2px solid #b91c1c;">
              <td colspan="5" style="padding:7px 8px;text-align:right;color:#991b1b;text-transform:uppercase;">Total Period Mortality Asset Loss:</td>
              <td style="padding:7px 8px;text-align:right;color:#b91c1c;font-weight:900;">-KES ${totalMortalityLosses.toLocaleString()}</td>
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
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;border-bottom:1.5px solid #0B5643;">
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Date</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Goat Tag ID</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Morning (L)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Evening (L)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;text-align:right;font-weight:700;color:#ffffff;">Daily Total (L)</th>
            </tr>
          </thead>
          <tbody>
            ${filteredMilk.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No milk harvest logged in this duration.</td></tr>` :
              filteredMilk.map((m, idx) => `
                <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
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
          Veterinary & Health Interventions (${filteredHealth.length} Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;border-bottom:1.5px solid #0B5643;">
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Date</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Goat Tag ID</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Condition Diagnosed</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Treatment Given</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Attending Vet</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Clinical Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredHealth.length === 0 ? `<tr><td colspan="6" style="padding:10px;text-align:center;color:#64748b;">No medical records in this duration.</td></tr>` :
              filteredHealth.map((h, idx) => `
                <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
                  <td style="padding:6px 8px;font-family:monospace;">${h.checkup_date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;">${h.goat_id}</td>
                  <td style="padding:6px 8px;">${h.condition}</td>
                  <td style="padding:6px 8px;">${h.treatment}</td>
                  <td style="padding:6px 8px;">${h.vet_name || '—'}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${h.status || 'Treated'}</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#eff6ff;font-weight:bold;">
              <td colspan="5" style="padding:6px 8px;text-align:right;color:#1e40af;">Total Clinical Interventions:</td>
              <td style="padding:6px 8px;color:#1d4ed8;">${filteredHealth.length} Interventions</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // If Breeding Report or Summary
    if (reportCategory === 'breeding' || reportCategory === 'summary') {
      contentHtml += `
        <h3 style="font-size:12px;text-transform:uppercase;margin:18px 0 8px;border-bottom:2px solid #7e22ce;padding-bottom:4px;color:#7e22ce;font-weight:800;letter-spacing:0.3px;">
          Breeding & Gestation Schedules (${filteredBreeding.length} Records)
        </h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;border-bottom:1.5px solid #0B5643;">
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Mating Date</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Dam (Female)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Sire (Male)</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Expected Kidding</th>
              <th style="padding:7px 8px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${filteredBreeding.length === 0 ? `<tr><td colspan="5" style="padding:10px;text-align:center;color:#64748b;">No breeding events in this duration.</td></tr>` :
              filteredBreeding.map((b, idx) => `
                <tr style="border-bottom:1px solid #cbd5e1;background:${idx % 2 === 1 ? '#f4fbf8' : '#ffffff'};">
                  <td style="padding:6px 8px;font-family:monospace;">${b.mating_date}</td>
                  <td style="padding:6px 8px;font-weight:bold;font-family:monospace;color:#7e22ce;">${b.female_id}</td>
                  <td style="padding:6px 8px;font-family:monospace;">${b.male_id}</td>
                  <td style="padding:6px 8px;font-family:monospace;">${b.expected_birth || '—'}</td>
                  <td style="padding:6px 8px;font-weight:bold;">${b.status || 'Active'}</td>
                </tr>
              `).join('')
            }
          </tbody>
          <tfoot>
            <tr style="background:#faf5ff;font-weight:bold;">
              <td colspan="4" style="padding:6px 8px;text-align:right;color:#6b21a8;">Total Mating & Gestation Logs:</td>
              <td style="padding:6px 8px;color:#7e22ce;">${filteredBreeding.length} Logs</td>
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
        <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11px;background:#ffffff;">
          <thead>
            <tr style="background:#0F6E56;color:#ffffff;text-align:left;font-weight:700;">
              <th style="padding:7px 10px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Classification Category</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;text-align:center;font-weight:700;color:#ffffff;">Head Count</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;text-align:center;font-weight:700;color:#ffffff;">% of Total Registered</th>
              <th style="padding:7px 10px;border:1px solid #0B5643;font-weight:700;color:#ffffff;">Management Protocol Status</th>
            </tr>
          </thead>
          <tbody>
            <tr style="background:#ffffff;">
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
              <td style="padding:6px 10px;font-weight:bold;color:#b45309;">Quarantined Stock</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.quarantine}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.quarantine / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Medical isolation / biosecurity protocol</td>
            </tr>
            <tr>
              <td style="padding:6px 10px;font-weight:bold;color:#475569;">Sold / Commercial Offtake</td>
              <td style="padding:6px 10px;text-align:center;font-weight:bold;">${statusCounts.sold}</td>
              <td style="padding:6px 10px;text-align:center;">${statusCounts.total > 0 ? Math.round((statusCounts.sold / statusCounts.total) * 100) : 0}%</td>
              <td style="padding:6px 10px;color:#475569;">Completed commercial livestock sales & transfers</td>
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

  // 1. Download Genuine PDF File (jsPDF + autoTable with branded headers and clean pagination)
  const handleDownloadPDF = () => {
    try {
      showToast('Generating official PDF report...');

      if (reportCategory === 'sales') {
        const activeFarmName = user?.farm_name || farmName || 'Lula Farm';
        const formattedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const periodStr = `${startDate} – ${endDate}`;
        exportSalesReportPDF({
          sales: filteredSales,
          goats,
          farmName: activeFarmName,
          userEmail: user?.email || 'farmlula7@gmail.com',
          farmLocation: user?.location || 'Sidindi, Kenya',
          farmLogo: user?.logo_url,
          dateStr: formattedDate,
          periodStr,
          filename: `Sales_Report_${activeFarmName.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate}_${endDate}.pdf`,
        });
        showToast('Downloaded official Sales Report PDF successfully!');
        return;
      }

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;

      const activeFarmName = user?.farm_name || farmName || 'Smart Goat Farm';
      const activeEmail = user?.email || 'farm@smartgoatfarm.com';
      const activePhone = user?.phone || '—';
      const activeLocation = user?.location || '—';

      let reportTitle = 'FARM OPERATIONS & PRODUCTION REPORT';
      if (reportCategory === 'expenditure') reportTitle = 'OFFICIAL FARM EXPENDITURE & OPERATING COST AUDIT';
      else if (reportCategory === 'milk') reportTitle = 'DAIRY PRODUCTION & MILK HARVEST REPORT';
      else if (reportCategory === 'health') reportTitle = 'VETERINARY CARE & CLINICAL INTERVENTIONS AUDIT';
      else if (reportCategory === 'breeding') reportTitle = 'BREEDING CYCLES & GESTATION REGISTRY';

      // Top green accent bar
      doc.setFillColor(15, 110, 86);
      doc.rect(margin, 10, pageWidth - margin * 2, 2.5, 'F');

      // Farm Brand Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(17, 24, 39);
      doc.text(activeFarmName, margin, 20);

      // Category badge
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 110, 86);
      doc.text(`OFFICIAL ${reportCategory.toUpperCase()} AUDIT REPORT`, margin, 25.5);

      // Farm contact metadata
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Email: ${activeEmail}  |  Phone: ${activePhone}  |  Location: ${activeLocation}`, margin, 30.5);

      // Right-side document metadata
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text(`Reporting Window: ${durationLabel}`, pageWidth - margin, 19, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Date Range: ${startDate} to ${endDate}`, pageWidth - margin, 24, { align: 'right' });
      doc.text(`Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, pageWidth - margin, 29, { align: 'right' });
      doc.text(`Audit Ref: ${docRefId}`, pageWidth - margin, 34, { align: 'right' });

      // Divider line
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.4);
      doc.line(margin, 36.5, pageWidth - margin, 36.5);

      // Section title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(reportTitle, margin, 42.5);

      const startY = 48;

      if (reportCategory === 'expenditure') {
        autoTable(doc, {
          startY: startY,
          head: [[
            { content: 'Date' },
            { content: 'Category' },
            { content: 'Expense Title' },
            { content: 'Receipt / Ref #' },
            { content: 'Notes' },
            { content: 'Amount (KES)', styles: { halign: 'right' } }
          ]],
          body: filteredExpenses.length > 0
            ? filteredExpenses.map(e => [
                e.date,
                e.category || 'Other',
                e.title,
                e.receipt_number || '—',
                e.notes || '—',
                Number(e.amount).toLocaleString()
              ])
            : [['—', '—', 'No expenditure logged in this duration', '—', '—', '0']],
          foot: [[
            { content: 'TOTAL OPERATING OUTFLOWS:', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
            { content: `KES ${totalExpenditure.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } }
          ]],
          theme: 'striped',
          headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          footStyles: { fillColor: [240, 253, 244], textColor: [15, 110, 86], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5, overflow: 'linebreak' },
          columnStyles: {
            0: { cellWidth: 22 },
            1: { cellWidth: 24 },
            2: { cellWidth: 46 },
            3: { cellWidth: 26 },
            4: { cellWidth: 34 },
            5: { cellWidth: 30, halign: 'right', fontStyle: 'bold' }
          }
        });

        if (filteredMortalities.length > 0) {
          const finalY = (doc as any).lastAutoTable?.finalY || startY + 50;
          if (finalY < pageHeight - 40) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(185, 28, 28);
            doc.text('Livestock Mortality Financial Loss Audit', margin, finalY + 7);

            autoTable(doc, {
              startY: finalY + 10,
              head: [[
                { content: 'Date' },
                { content: 'Goat Tag' },
                { content: 'Breed' },
                { content: 'Cause of Death' },
                { content: 'Recorded Loss (KES)', styles: { halign: 'right' } }
              ]],
              body: filteredMortalities.map(m => {
                const g = goatMap.get((m.goat_id || '').toUpperCase());
                const loss = Number(m.financial_loss ?? m.purchase_price ?? g?.purchase_price ?? 0);
                return [m.death_date, m.goat_id, g?.breed || 'Goat', m.death_cause || 'Unspecified', `KES ${loss.toLocaleString()}`];
              }),
              foot: [[
                { content: 'TOTAL MORTALITY LOSS:', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
                { content: `KES ${totalMortalityLosses.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } }
              ]],
              theme: 'striped',
              headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
              footStyles: { fillColor: [254, 242, 242], textColor: [185, 28, 28], fontStyle: 'bold', fontSize: 8 },
              styles: { fontSize: 7.5, cellPadding: 2.5 },
              columnStyles: {
                0: { cellWidth: 24 },
                1: { cellWidth: 28 },
                2: { cellWidth: 35 },
                3: { cellWidth: 55 },
                4: { cellWidth: 40, halign: 'right', fontStyle: 'bold' }
              }
            });
          }
        }
      } else if (reportCategory === 'milk') {
        autoTable(doc, {
          startY: startY,
          head: [[
            { content: 'Date' },
            { content: 'Goat Tag' },
            { content: 'Morning (L)', styles: { halign: 'right' } },
            { content: 'Evening (L)', styles: { halign: 'right' } },
            { content: 'Daily Total (L)', styles: { halign: 'right' } }
          ]],
          body: filteredMilk.length > 0
            ? filteredMilk.map(m => [m.date, m.goat_id, `${m.morning_liters} L`, `${m.evening_liters} L`, `${m.total_liters} L`])
            : [['—', '—', '—', 'No milk harvest logged in this duration', '0 L']],
          foot: [[
            { content: 'TOTAL PERIOD HARVEST:', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
            { content: `${totalMilkLiters} Liters`, styles: { halign: 'right', fontStyle: 'bold' } }
          ]],
          theme: 'striped',
          headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          footStyles: { fillColor: [240, 253, 244], textColor: [15, 110, 86], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5 },
          columnStyles: {
            0: { cellWidth: 32 },
            1: { cellWidth: 40 },
            2: { cellWidth: 35, halign: 'right' },
            3: { cellWidth: 35, halign: 'right' },
            4: { cellWidth: 40, halign: 'right', fontStyle: 'bold' }
          }
        });
      } else if (reportCategory === 'health') {
        autoTable(doc, {
          startY: startY,
          head: [[
            { content: 'Date' },
            { content: 'Goat Tag' },
            { content: 'Condition / Diagnosis' },
            { content: 'Treatment Given' },
            { content: 'Attending Vet' },
            { content: 'Clinical Status', styles: { halign: 'center' } }
          ]],
          body: filteredHealth.length > 0
            ? filteredHealth.map(h => [h.checkup_date, h.goat_id, h.condition || '—', h.treatment || '—', h.vet_name || '—', h.status || 'Treated'])
            : [['—', '—', 'No health records in this duration', '—', '—', '—']],
          foot: [[
            { content: 'TOTAL CLINICAL EVENTS:', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
            { content: `${filteredHealth.length} Records`, styles: { halign: 'center', fontStyle: 'bold' } }
          ]],
          theme: 'striped',
          headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          footStyles: { fillColor: [240, 253, 244], textColor: [15, 110, 86], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5 },
          columnStyles: {
            0: { cellWidth: 24 },
            1: { cellWidth: 26 },
            2: { cellWidth: 42 },
            3: { cellWidth: 40 },
            4: { cellWidth: 28 },
            5: { cellWidth: 22, halign: 'center' }
          }
        });
      } else if (reportCategory === 'breeding') {
        autoTable(doc, {
          startY: startY,
          head: [[
            { content: 'Mating Date' },
            { content: 'Dam (Female)' },
            { content: 'Sire (Male)' },
            { content: 'Expected Kidding' },
            { content: 'Status', styles: { halign: 'center' } }
          ]],
          body: filteredBreeding.length > 0
            ? filteredBreeding.map(b => [b.mating_date, b.female_id, b.male_id || '—', b.expected_birth || '—', b.status || 'Active'])
            : [['—', '—', 'No breeding events in this duration', '—', '—']],
          foot: [[
            { content: 'TOTAL BREEDING RECORDS:', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
            { content: `${filteredBreeding.length} Records`, styles: { halign: 'center', fontStyle: 'bold' } }
          ]],
          theme: 'striped',
          headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          footStyles: { fillColor: [240, 253, 244], textColor: [15, 110, 86], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5 },
          columnStyles: {
            0: { cellWidth: 32 },
            1: { cellWidth: 38 },
            2: { cellWidth: 38 },
            3: { cellWidth: 44 },
            4: { cellWidth: 30, halign: 'center' }
          }
        });
      } else {
        // Summary
        // Table 1: Financial Performance
        autoTable(doc, {
          startY: startY,
          head: [[
            { content: 'Operational Department' },
            { content: 'Activity Volume' },
            { content: 'Financial Inflow / Outflow', styles: { halign: 'right' } },
            { content: 'Context / Status' }
          ]],
          body: [
            ['Goat Livestock Sales', `${filteredSales.length} Transactions`, `+KES ${totalSalesRevenue.toLocaleString()}`, 'Commercial revenue'],
            ['Farm Operating Expenditures', `${filteredExpenses.length} Expenses`, `-KES ${totalExpenditure.toLocaleString()}`, 'Feed, veterinary, labor'],
            ['Livestock Mortality Asset Losses', `${filteredMortalities.length} Deceased`, `-KES ${totalMortalityLosses.toLocaleString()}`, 'Biological write-off'],
            ['Net Operating Cash Flow', 'All Farm Channels', `KES ${netOperatingProfit.toLocaleString()}`, netOperatingProfit >= 0 ? 'Net Operational Surplus' : 'Net Operational Deficit']
          ],
          theme: 'striped',
          headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5 },
          columnStyles: {
            0: { cellWidth: 50 },
            1: { cellWidth: 36 },
            2: { cellWidth: 46, halign: 'right', fontStyle: 'bold' },
            3: { cellWidth: 50 }
          }
        });

        const nextY = (doc as any).lastAutoTable?.finalY || startY + 40;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text('Herd Census & Biological Classification Breakdown', margin, nextY + 7);

        // Table 2: Herd Census
        autoTable(doc, {
          startY: nextY + 10,
          head: [[
            { content: 'Classification Category' },
            { content: 'Headcount', styles: { halign: 'right' } },
            { content: '% of Total', styles: { halign: 'right' } },
            { content: 'Management Protocol Status' }
          ]],
          body: [
            ['Active Herd (On-farm)', `${statusCounts.active}`, `${statusCounts.total > 0 ? Math.round((statusCounts.active / statusCounts.total) * 100) : 0}%`, 'Active grazing, breeding & milk production'],
            ['Pregnant Does', `${statusCounts.pregnant}`, `${statusCounts.total > 0 ? Math.round((statusCounts.pregnant / statusCounts.total) * 100) : 0}%`, 'Confirmed gestation / maternity pens'],
            ['Quarantined Animals', `${statusCounts.quarantine}`, `${statusCounts.total > 0 ? Math.round((statusCounts.quarantine / statusCounts.total) * 100) : 0}%`, 'Medical isolation / biosecurity protocol'],
            ['Sold / Commercial Offtake', `${statusCounts.sold}`, `${statusCounts.total > 0 ? Math.round((statusCounts.sold / statusCounts.total) * 100) : 0}%`, 'Completed commercial livestock sales'],
            ['Total Registered Herd History', `${statusCounts.total}`, '100%', 'Full historical herd registry']
          ],
          theme: 'striped',
          headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2.5 },
          columnStyles: {
            0: { cellWidth: 54 },
            1: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
            2: { cellWidth: 24, halign: 'right' },
            3: { cellWidth: 78 }
          }
        });
      }

      // Add Page Numbers and Footer to all pages
      const totalPages = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(148, 163, 184);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
        doc.text(`© ${new Date().getFullYear()} ${activeFarmName}. Verified Farm Operations Audit.`, margin, pageHeight - 7);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
      }

      const cleanFarm = activeFarmName.replace(/[^a-zA-Z0-9]/g, '_');
      doc.save(`Farm_Report_${reportCategory}_${cleanFarm}_${startDate}_to_${endDate}.pdf`);
      showToast(`Downloaded official ${reportCategory.toUpperCase()} PDF successfully!`);
    } catch (err) {
      console.error('PDF generation error:', err);
      showToast('Error generating PDF, opening print preview fallback...');
      window.print();
    }
  };

  // 2. Download True Excel Workbook (.xlsx) with Formatted Sheets and Columns
  const handleExportExcel = async () => {
    try {
      const activeFarmName = user?.farm_name || farmName || 'Lula Farm';

      if (reportCategory === 'sales') {
        const formattedDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const periodStr = `${startDate} – ${endDate}`;
        await downloadSalesReportExcel(
          filteredSales,
          goats,
          activeFarmName,
          formattedDate,
          periodStr,
          `Sales_Report_${activeFarmName.replace(/[^a-zA-Z0-9]/g, '_')}_${startDate}_${endDate}.xlsx`
        );
        showToast('Downloaded official Sales Report Excel (.xlsx) successfully!');
        return;
      }

      const cleanFarm = activeFarmName.replace(/[^a-zA-Z0-9]/g, '_');
      const wb = XLSX.utils.book_new();

      if (reportCategory === 'expenditure') {
        const rows: any[][] = [
          ['Date', 'Category', 'Expense Title', 'Receipt / Ref #', 'Notes', 'Amount (KES)']
        ];
        filteredExpenses.forEach(e => {
          rows.push([
            e.date,
            e.category || 'Other',
            e.title,
            e.receipt_number || '',
            e.notes || '',
            Number(e.amount) || 0
          ]);
        });
        rows.push(['TOTAL', '', '', '', 'Total Operating Outflows', totalExpenditure]);

        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 32 }, { wch: 18 }, { wch: 28 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Operating Expenses');

        if (filteredMortalities.length > 0) {
          const mRows: any[][] = [
            ['Death Date', 'Goat Tag', 'Breed', 'Cause of Death', 'Recorded Financial Loss (KES)']
          ];
          filteredMortalities.forEach(m => {
            const g = goatMap.get((m.goat_id || '').toUpperCase());
            const loss = Number(m.financial_loss ?? m.purchase_price ?? g?.purchase_price ?? 0);
            mRows.push([m.death_date, m.goat_id, g?.breed || 'Goat', m.death_cause || 'Unspecified', loss]);
          });
          mRows.push(['TOTAL', '', '', 'Total Mortality Losses', totalMortalityLosses]);
          const mWs = XLSX.utils.aoa_to_sheet(mRows);
          mWs['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 28 }, { wch: 22 }];
          XLSX.utils.book_append_sheet(wb, mWs, 'Mortality Losses');
        }
      } else if (reportCategory === 'milk') {
        const rows: any[][] = [
          ['Date', 'Goat Tag', 'Morning Yield (L)', 'Evening Yield (L)', 'Daily Total (L)']
        ];
        filteredMilk.forEach(m => {
          rows.push([
            m.date,
            m.goat_id,
            Number(m.morning_liters) || 0,
            Number(m.evening_liters) || 0,
            Number(m.total_liters) || 0
          ]);
        });
        rows.push(['TOTAL', '', '', 'Total Period Harvest', totalMilkLiters]);
        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Milk Production');
      } else if (reportCategory === 'health') {
        const rows: any[][] = [
          ['Checkup Date', 'Goat Tag', 'Condition / Diagnosis', 'Treatment Prescribed', 'Attending Vet', 'Clinical Status']
        ];
        filteredHealth.forEach(h => {
          rows.push([
            h.checkup_date,
            h.goat_id,
            h.condition || '',
            h.treatment || '',
            h.vet_name || '',
            h.status || 'Treated'
          ]);
        });
        rows.push(['TOTAL RECORDS', `${filteredHealth.length}`, '', '', '', '']);
        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 28 }, { wch: 32 }, { wch: 24 }, { wch: 18 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Veterinary Care');
      } else if (reportCategory === 'breeding') {
        const rows: any[][] = [
          ['Mating Date', 'Dam (Female)', 'Sire (Male)', 'Expected Kidding', 'Actual Kidding', 'Kids Born', 'Status']
        ];
        filteredBreeding.forEach(b => {
          rows.push([
            b.mating_date,
            b.female_id,
            b.male_id || '',
            b.expected_birth || '',
            b.actual_birth_date || '',
            Number(b.kids_born) || 0,
            b.status || 'Active'
          ]);
        });
        rows.push(['TOTAL RECORDS', `${filteredBreeding.length}`, '', '', '', '', '']);
        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 16 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Breeding Registry');
      } else {
        // Summary: Multi-sheet workbook
        const sumRows: any[][] = [
          ['Operational Department', 'Activity Volume', 'Cash Inflow / Outflow (KES)', 'Status / Context'],
          ['Goat Livestock Sales', `${filteredSales.length} Transactions`, totalSalesRevenue, 'Commercial revenue'],
          ['Farm Operating Expenditures', `${filteredExpenses.length} Expenses`, -totalExpenditure, 'Feed, vet, labor outflows'],
          ['Livestock Mortality Asset Losses', `${filteredMortalities.length} Deceased`, -totalMortalityLosses, 'Biological write-off'],
          ['Net Operating Cash Flow', 'All Farm Channels', netOperatingProfit, netOperatingProfit >= 0 ? 'Surplus' : 'Deficit']
        ];
        const sumWs = XLSX.utils.aoa_to_sheet(sumRows);
        sumWs['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 26 }, { wch: 28 }];
        XLSX.utils.book_append_sheet(wb, sumWs, 'Financial Summary');

        const censusRows: any[][] = [
          ['Classification Category', 'Headcount', '% of Total', 'Protocol Status'],
          ['Active Herd (On-farm)', statusCounts.active, `${statusCounts.total > 0 ? Math.round((statusCounts.active / statusCounts.total) * 100) : 0}%`, 'Active grazing & milking'],
          ['Pregnant Does', statusCounts.pregnant, `${statusCounts.total > 0 ? Math.round((statusCounts.pregnant / statusCounts.total) * 100) : 0}%`, 'Confirmed gestation'],
          ['Quarantined Animals', statusCounts.quarantine, `${statusCounts.total > 0 ? Math.round((statusCounts.quarantine / statusCounts.total) * 100) : 0}%`, 'Medical isolation'],
          ['Sold / Commercial Offtake', statusCounts.sold, `${statusCounts.total > 0 ? Math.round((statusCounts.sold / statusCounts.total) * 100) : 0}%`, 'Completed transfers'],
          ['Total Herd Registered', statusCounts.total, '100%', 'Historical inventory']
        ];
        const censusWs = XLSX.utils.aoa_to_sheet(censusRows);
        censusWs['!cols'] = [{ wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 30 }];
        XLSX.utils.book_append_sheet(wb, censusWs, 'Herd Census');

        if (filteredSales.length > 0) {
          const sRows: any[][] = [['Date', 'Goat Tag', 'Buyer Name', 'Sale Price (KES)']];
          filteredSales.forEach(s => sRows.push([s.sale_date, s.goat_id, s.buyer_name || '', Number(s.price) || 0]));
          sRows.push(['TOTAL', '', 'Total Sales', totalSalesRevenue]);
          const sWs = XLSX.utils.aoa_to_sheet(sRows);
          sWs['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 24 }, { wch: 18 }];
          XLSX.utils.book_append_sheet(wb, sWs, 'Sales Detail');
        }

        if (filteredExpenses.length > 0) {
          const eRows: any[][] = [['Date', 'Category', 'Expense Title', 'Amount (KES)']];
          filteredExpenses.forEach(e => eRows.push([e.date, e.category || 'Other', e.title, Number(e.amount) || 0]));
          eRows.push(['TOTAL', '', 'Total Expenses', totalExpenditure]);
          const eWs = XLSX.utils.aoa_to_sheet(eRows);
          eWs['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 30 }, { wch: 18 }];
          XLSX.utils.book_append_sheet(wb, eWs, 'Expenses Detail');
        }
      }

      XLSX.writeFile(wb, `Farm_Report_${reportCategory}_${cleanFarm}_${startDate}_to_${endDate}.xlsx`);
      showToast(`Downloaded ${reportCategory.toUpperCase()} Excel workbook successfully!`);
    } catch (err) {
      console.error('Excel generation error:', err);
      showToast('Error generating Excel file.');
    }
  };

  // 3. Download Clean, Structured CSV (with \uFEFF UTF-8 BOM for Microsoft Excel)
  const handleExportCSV = () => {
    const rows: string[][] = [];
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const activeFarmName = user?.farm_name || farmName || 'Smart Goat Farm';
    const cleanFarm = activeFarmName.replace(/[^a-zA-Z0-9]/g, '_');

    if (reportCategory === 'expenditure') {
      rows.push(['Date', 'Category', 'Expense Title', 'Receipt / Ref #', 'Notes', 'Amount (KES)']);
      filteredExpenses.forEach(e => {
        rows.push([
          e.date,
          e.category || 'Other',
          e.title,
          e.receipt_number || '',
          e.notes || '',
          String(e.amount || 0)
        ]);
      });
      rows.push(['TOTAL', 'All Categories', 'Total Operating Outflows', '', '', String(totalExpenditure)]);
    } else if (reportCategory === 'sales') {
      rows.push(['Date', 'Goat Tag', 'Goat Name', 'Breed', 'Buyer Name', 'Sale Price (KES)']);
      filteredSales.forEach(s => {
        const g = goatMap.get(s.goat_id.toUpperCase());
        rows.push([
          s.sale_date,
          s.goat_id,
          g?.name || '',
          g?.breed || '',
          s.buyer_name || 'Direct Sale',
          String(s.price || 0)
        ]);
      });
      rows.push(['TOTAL', '', '', '', 'Total Sales Revenue', String(totalSalesRevenue)]);
    } else if (reportCategory === 'milk') {
      rows.push(['Date', 'Goat Tag', 'Morning Yield (L)', 'Evening Yield (L)', 'Daily Total (L)']);
      filteredMilk.forEach(m => {
        rows.push([
          m.date,
          m.goat_id,
          String(m.morning_liters || 0),
          String(m.evening_liters || 0),
          String(m.total_liters || 0)
        ]);
      });
      rows.push(['TOTAL', '', '', 'Total Period Harvest', String(totalMilkLiters)]);
    } else if (reportCategory === 'health') {
      rows.push(['Checkup Date', 'Goat Tag', 'Condition / Diagnosis', 'Treatment Prescribed', 'Attending Vet', 'Clinical Status']);
      filteredHealth.forEach(h => {
        rows.push([
          h.checkup_date,
          h.goat_id,
          h.condition || '',
          h.treatment || '',
          h.vet_name || '',
          h.status || 'Treated'
        ]);
      });
      rows.push(['TOTAL RECORDS', `${filteredHealth.length}`, '', '', '', '']);
    } else if (reportCategory === 'breeding') {
      rows.push(['Mating Date', 'Dam (Female)', 'Sire (Male)', 'Expected Kidding', 'Actual Kidding', 'Kids Born', 'Status']);
      filteredBreeding.forEach(b => {
        rows.push([
          b.mating_date,
          b.female_id,
          b.male_id || '',
          b.expected_birth || '',
          b.actual_birth_date || '',
          String(b.kids_born || 0),
          b.status || 'Active'
        ]);
      });
      rows.push(['TOTAL RECORDS', `${filteredBreeding.length}`, '', '', '', '', '']);
    } else {
      // Summary: Unified Financial & Operations Ledger (Uniform columns across all rows)
      rows.push(['Date', 'Transaction Type', 'Category / Department', 'Item Description', 'Reference / Tag ID', 'Cash Inflow (KES)', 'Cash Outflow (KES)', 'Net Amount (KES)']);
      
      const combinedItems: Array<{ date: string; type: string; cat: string; desc: string; ref: string; inflow: number; outflow: number }> = [];
      filteredSales.forEach(s => {
        combinedItems.push({
          date: s.sale_date,
          type: 'Sales Inflow',
          cat: 'Livestock Sale',
          desc: `Goat ${s.goat_id} sold to ${s.buyer_name || 'Buyer'}`,
          ref: s.goat_id,
          inflow: Number(s.price) || 0,
          outflow: 0
        });
      });
      filteredExpenses.forEach(e => {
        combinedItems.push({
          date: e.date,
          type: 'Operating Expense',
          cat: e.category || 'Expense',
          desc: e.title,
          ref: e.receipt_number || '',
          inflow: 0,
          outflow: Number(e.amount) || 0
        });
      });
      combinedItems.sort((a, b) => a.date.localeCompare(b.date));

      combinedItems.forEach(item => {
        rows.push([
          item.date,
          item.type,
          item.cat,
          item.desc,
          item.ref,
          String(item.inflow),
          String(item.outflow),
          String(item.inflow - item.outflow)
        ]);
      });

      rows.push([
        'TOTAL',
        'Consolidated Ledger',
        'All Farm Channels',
        `Net Operating Cash Flow (${durationLabel})`,
        docRefId,
        String(totalSalesRevenue),
        String(totalExpenditure),
        String(netOperatingProfit)
      ]);
    }

    // Convert rows to RFC 4180 CSV with UTF-8 BOM so Microsoft Excel splits columns cleanly
    const csvContent = '\uFEFF' + rows.map(r => r.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Farm_Report_${reportCategory}_${cleanFarm}_${startDate}_to_${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported clean ${reportCategory.toUpperCase()} CSV successfully!`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:static">
      <div className="bg-white dark:bg-[#131F1A] rounded-3xl shadow-2xl border border-emerald-200/85 dark:border-emerald-800/60 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-none print:w-full print:max-w-none">
        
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
        <div className="no-print px-6 py-4 border-b border-emerald-200/80 dark:border-emerald-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-emerald-50/75 dark:bg-[#0D1A15]">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Generate Specific Farm Report</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Filter by specific area (Sales, Expenditure, Milk, Health, Breeding, or Summary) and exact duration.
            </p>
          </div>

          <button
            type="button"
            id="btn-close-report-modal"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-200 dark:hover:bg-stone-700 cursor-pointer self-start sm:self-center transition-colors"
            aria-label="Close Report Modal"
          >
            <X className="w-5 h-5" />
          </button>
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
                    ? 'bg-[#0e382c] text-white shadow-xs ring-1 ring-emerald-500/40'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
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



          {/* Section: SALES (Rendered if category is 'sales' or 'summary') */}
          {(reportCategory === 'sales' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>Goat Sales & Livestock Transactions ({filteredSales.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  Total Revenue: KES {totalRevenue.toLocaleString()}
                </span>
              </div>

              {filteredSales.length > 0 || reportCategory === 'sales' ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredSales.map((s) => {
                      const goat = goatMap.get(s.goat_id.toUpperCase()) || goats.find(item => item.id === s.goat_id || (item.tag_number || '').toUpperCase() === s.goat_id.toUpperCase());
                      const bPrice = Number(s.purchase_price ?? goat?.purchase_price ?? 0);
                      const sPrice = Number(s.price || 0);
                      const pLoss = sPrice - bPrice;
                      const isProfitable = pLoss >= 0;
                      return (
                        <div key={s.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#131F1A] space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{s.goat_id}</span>
                            <span className="font-mono text-[11px] text-stone-500">{s.sale_date}</span>
                          </div>
                          <div className="text-stone-700 dark:text-stone-300">Buyer: <strong>{s.buyer_name || 'Buyer'}</strong></div>
                          <div className="flex items-center justify-between pt-1 border-t border-stone-100 dark:border-stone-800 text-[11px]">
                            <span>Buy: <strong className="font-mono">KES {bPrice.toLocaleString()}</strong> · Sale: <strong className="font-mono">KES {sPrice.toLocaleString()}</strong></span>
                            <span className={`font-mono font-bold ${isProfitable ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                              {isProfitable ? '+' : ''}{pLoss.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible border border-stone-200 dark:border-stone-700 rounded-xl shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="px-3 py-2.5 text-center w-12 border-r border-[#0B5643] text-white font-bold">NO</th>
                          <th className="px-3 py-2.5 border-r border-[#0B5643] text-white font-bold">DATE</th>
                          <th className="px-3 py-2.5 border-r border-[#0B5643] text-white font-bold">GOAT TAG</th>
                          <th className="px-3 py-2.5 border-r border-[#0B5643] text-white font-bold">BUYER NAME</th>
                          <th className="px-3 py-2.5 text-right border-r border-[#0B5643] text-white font-bold">BUYING PRICE (KES)</th>
                          <th className="px-3 py-2.5 text-right border-r border-[#0B5643] text-white font-bold">SALE PRICE (KES)</th>
                          <th className="px-3 py-2.5 text-right text-white font-bold">PROFIT / LOSS (KES)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 dark:divide-stone-800 bg-white dark:bg-[#131F1A]">
                        {filteredSales.map((s, idx) => {
                          const goat = goatMap.get(s.goat_id.toUpperCase()) || goats.find(item => item.id === s.goat_id || (item.tag_number || '').toUpperCase() === s.goat_id.toUpperCase());
                          const bPrice = Number(s.purchase_price ?? goat?.purchase_price ?? 0);
                          const sPrice = Number(s.price || 0);
                          const pLoss = sPrice - bPrice;
                          const formattedSaleDate = (() => {
                            try {
                              const d = new Date(s.sale_date);
                              return isNaN(d.getTime()) ? s.sale_date : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                            } catch {
                              return s.sale_date;
                            }
                          })();
                          const isProfitable = pLoss >= 0;
                          return (
                            <tr key={s.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-emerald-50/50 dark:hover:bg-stone-800/50`}>
                              <td className="px-3 py-2.5 text-center text-stone-600 dark:text-stone-400 font-mono border-r border-stone-200 dark:border-stone-800">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-stone-800 dark:text-stone-200 border-r border-stone-200 dark:border-stone-800 whitespace-nowrap">
                                {formattedSaleDate}
                              </td>
                              <td className="px-3 py-2.5 font-bold font-mono text-stone-900 dark:text-stone-100 border-r border-stone-200 dark:border-stone-800">
                                {s.goat_id}
                              </td>
                              <td className="px-3 py-2.5 text-stone-800 dark:text-stone-200 border-r border-stone-200 dark:border-stone-800">
                                {s.buyer_name || 'Buyer'}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-stone-700 dark:text-stone-300 text-right border-r border-stone-200 dark:border-stone-800">
                                {bPrice.toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-semibold text-stone-900 dark:text-stone-100 text-right border-r border-stone-200 dark:border-stone-800">
                                {sPrice.toLocaleString()}
                              </td>
                              <td
                                className={`px-3 py-2.5 font-mono font-bold text-right ${
                                  isProfitable
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                {isProfitable ? '+' : ''}{pLoss.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}

                        {/* Padding up to at least 4 rows if fewer rows exist */}
                        {Array.from({ length: Math.max(0, 4 - filteredSales.length) }).map((_, pIdx) => (
                          <tr key={`blank-sales-row-${pIdx}`} className="h-9">
                            <td className="px-3 py-2 text-center text-stone-300 dark:text-stone-600 font-mono border-r border-stone-200 dark:border-stone-800">
                              {filteredSales.length + pIdx + 1}
                            </td>
                            <td className="px-3 py-2 border-r border-stone-200 dark:border-stone-800">&nbsp;</td>
                            <td className="px-3 py-2 border-r border-stone-200 dark:border-stone-800">&nbsp;</td>
                            <td className="px-3 py-2 border-r border-stone-200 dark:border-stone-800">&nbsp;</td>
                            <td className="px-3 py-2 border-r border-stone-200 dark:border-stone-800">&nbsp;</td>
                            <td className="px-3 py-2 border-r border-stone-200 dark:border-stone-800">&nbsp;</td>
                            <td className="px-3 py-2">&nbsp;</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#ecfdf5] dark:bg-emerald-950/40 font-bold border-t-2 border-[#064e3b]">
                        <tr>
                          <td
                            colSpan={4}
                            className="px-3 py-2.5 text-right text-[#064e3b] dark:text-emerald-300 uppercase tracking-wider font-black text-xs border-r border-emerald-200 dark:border-emerald-800"
                          >
                            TOTALS
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#064e3b] dark:text-emerald-300 font-mono font-bold text-xs border-r border-emerald-200 dark:border-emerald-800">
                            {totalSalesBuyingCost.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#064e3b] dark:text-emerald-300 font-mono font-bold text-xs border-r border-emerald-200 dark:border-emerald-800">
                            {grossSalesReceipts.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#064e3b] dark:text-emerald-300 font-mono font-black text-xs">
                            {totalRevenue >= 0 ? '+' : ''}{totalRevenue.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No goat sales recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: EXPENDITURES (Rendered if category is 'expenditure' or 'summary') */}
          {(reportCategory === 'expenditure' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-emerald-100 dark:border-emerald-800/50 pb-2">
                <h3 className="text-sm font-bold text-[#0F241D] dark:text-stone-100 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-rose-600" />
                  <span>Farm Operating Expenditures & Costs ({filteredExpenses.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  Total: KES {totalExpenditure.toLocaleString()}
                </span>
              </div>

              {filteredExpenses.length > 0 ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredExpenses.map(e => (
                      <div key={e.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-stone-900 dark:text-stone-100">{e.title}</span>
                          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">KES {Number(e.amount).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span>{e.category}{e.receipt_number ? ` · #${e.receipt_number}` : ''}</span>
                          <span className="font-mono">{e.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider border-b border-[#0B5643]">
                        <tr>
                          <th className="px-3 py-2.5 text-white font-bold">Date</th>
                          <th className="px-3 py-2.5 text-white font-bold">Category</th>
                          <th className="px-3 py-2.5 text-white font-bold">Description / Title</th>
                          <th className="px-3 py-2.5 text-white font-bold">Receipt #</th>
                          <th className="px-3 py-2.5 font-bold text-right text-white">Cost (KES)</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredExpenses.map((e, idx) => (
                          <tr key={e.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-50/50 dark:hover:bg-stone-800/50`}>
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
                </>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No operating expenditures recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: LIVESTOCK MORTALITY LOSSES (Rendered if category is 'expenditure' or 'summary') */}
          {(reportCategory === 'expenditure' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-stone-100 dark:border-stone-800 pb-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>Livestock Mortality & Asset Losses ({filteredMortalities.length} Deceased Goats)</span>
                </h3>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  Total Loss: -KES {totalMortalityLosses.toLocaleString()}
                </span>
              </div>

              {filteredMortalities.length > 0 ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredMortalities.map(m => {
                      const goat = goatMap.get((m.goat_id || '').toUpperCase()) || goats.find(item => item.id === m.goat_id);
                      const bPrice = Number(m.purchase_price ?? goat?.purchase_price ?? 0);
                      const recordedLoss = Number(m.financial_loss ?? bPrice);
                      return (
                        <div key={m.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-rose-800 dark:text-rose-300">{m.goat_id || '—'}</span>
                            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">-KES {recordedLoss.toLocaleString()}</span>
                          </div>
                          <div className="text-stone-700 dark:text-stone-300 font-medium">{m.death_cause || 'Deceased'}</div>
                          <div className="flex items-center justify-between text-[11px] text-stone-500">
                            <span>{goat?.name || 'Herd Stock'}{goat?.breed ? ` (${goat.breed})` : ''}</span>
                            <span className="font-mono">{m.death_date || '—'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider border-b border-[#0B5643]">
                        <tr>
                          <th className="px-3 py-2.5 text-white font-bold">Death Date</th>
                          <th className="px-3 py-2.5 text-white font-bold">Goat Tag</th>
                          <th className="px-3 py-2.5 text-white font-bold">Goat Details</th>
                          <th className="px-3 py-2.5 text-white font-bold">Cause of Death</th>
                          <th className="px-3 py-2.5 text-right text-white font-bold">Buying Price (KES)</th>
                          <th className="px-3 py-2.5 font-bold text-right text-white">Recorded Loss (KES)</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredMortalities.map((m, idx) => {
                          const goat = goatMap.get((m.goat_id || '').toUpperCase()) || goats.find(item => item.id === m.goat_id);
                          const bPrice = Number(m.purchase_price ?? goat?.purchase_price ?? 0);
                          const recordedLoss = Number(m.financial_loss ?? bPrice);
                          return (
                            <tr key={m.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-rose-50/20 dark:hover:bg-rose-950/20`}>
                              <td className="px-3 py-2.5 font-mono text-stone-600 dark:text-stone-400">
                                {m.death_date || '—'}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-stone-900 dark:text-stone-100">
                                <span className="bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  {m.goat_id || '—'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-stone-700 dark:text-stone-300">
                                {goat?.name ? <strong>{goat.name}</strong> : 'Herd Stock'}
                                {goat?.breed && <span className="text-stone-500 text-[11px] ml-1">({goat.breed})</span>}
                              </td>
                              <td className="px-3 py-2.5 text-rose-700 dark:text-rose-400 font-medium">
                                {m.death_cause || 'Deceased'}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-stone-600 dark:text-stone-400 text-right">
                                KES {bPrice.toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-rose-600 dark:text-rose-400 text-right">
                                -KES {recordedLoss.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-rose-50/50 dark:bg-rose-950/40 font-bold border-t border-rose-200 dark:border-rose-800">
                        <tr>
                          <td colSpan={5} className="px-3 py-2 text-right text-rose-950 dark:text-rose-200 uppercase text-[11px]">
                            Total Mortality Asset Loss:
                          </td>
                          <td className="px-3 py-2 text-right text-rose-700 dark:text-rose-300 font-mono text-sm font-black">
                            -KES {totalMortalityLosses.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No livestock mortality recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: MILK PRODUCTION (Rendered if category is 'milk' or 'summary') */}
          {(reportCategory === 'milk' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-emerald-100 dark:border-emerald-800/50 pb-2">
                <h3 className="text-sm font-bold text-[#0F241D] dark:text-stone-100 flex items-center gap-2">
                  <Milk className="w-4 h-4 text-emerald-600" />
                  <span>Milk Production Logs ({filteredMilk.length} Records)</span>
                </h3>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Total Harvest: {totalMilkLiters} Liters
                </span>
              </div>

              {filteredMilk.length > 0 ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredMilk.map(m => {
                      const goat = goatMap.get(m.goat_id.toUpperCase());
                      return (
                        <div key={m.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{m.goat_id} {goat?.name ? `(${goat.name})` : ''}</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{m.total_liters} L</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-stone-500">
                            <span>AM: {m.morning_liters} L · PM: {m.evening_liters} L</span>
                            <span className="font-mono">{m.date}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider border-b border-[#0B5643]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Date</th>
                          <th className="px-3 py-2 text-white font-bold">Goat Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Goat Name</th>
                          <th className="px-3 py-2 text-white font-bold">Morning (L)</th>
                          <th className="px-3 py-2 text-white font-bold">Evening (L)</th>
                          <th className="px-3 py-2 font-bold text-right text-white">Daily Total (L)</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredMilk.map((m, idx) => {
                          const goat = goatMap.get(m.goat_id.toUpperCase());
                          return (
                            <tr key={m.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-50/50 dark:hover:bg-stone-800/50`}>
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
                </>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No milk production logged during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: HEALTH & VET (Rendered if category is 'health' or 'summary') */}
          {(reportCategory === 'health' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-emerald-100 dark:border-emerald-800/50 pb-2">
                <h3 className="text-sm font-bold text-[#0F241D] dark:text-stone-100 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-emerald-600" />
                  <span>Veterinary Checkups & Clinical Interventions ({filteredHealth.length} Records)</span>
                </h3>
              </div>

              {filteredHealth.length > 0 ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredHealth.map(h => (
                      <div key={h.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{h.goat_id} · {h.condition}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {h.status || 'Treated'}
                          </span>
                        </div>
                        <div className="text-stone-600 dark:text-stone-400">{h.treatment}</div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span>{h.vet_name || 'Dr. Gitau (DVM)'}</span>
                          <span className="font-mono">{h.checkup_date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider border-b border-[#0B5643]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Date</th>
                          <th className="px-3 py-2 text-white font-bold">Goat Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Condition Diagnosed</th>
                          <th className="px-3 py-2 text-white font-bold">Treatment Administered</th>
                          <th className="px-3 py-2 text-white font-bold">Attending Vet</th>
                          <th className="px-3 py-2 text-white font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredHealth.map((h, idx) => (
                          <tr key={h.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20`}>
                            <td className="px-3 py-2 font-mono">{h.checkup_date}</td>
                            <td className="px-3 py-2 font-mono font-bold text-stone-900 dark:text-stone-100">{h.goat_id}</td>
                            <td className="px-3 py-2 font-medium text-stone-800 dark:text-stone-200">{h.condition}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.treatment}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{h.vet_name || 'Dr. Gitau (DVM)'}</td>
                            <td className="px-3 py-2">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                {h.status || 'Treated'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-xs text-stone-500 italic py-2">
                  No medical interventions recorded during this {durationLabel.toLowerCase()} period ({startDate} to {endDate}).
                </p>
              )}
            </div>
          )}

          {/* Section: BREEDING (Rendered if category is 'breeding' or 'summary') */}
          {(reportCategory === 'breeding' || reportCategory === 'summary') && (
            <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3 border-b border-emerald-100 dark:border-emerald-800/50 pb-2">
                <h3 className="text-sm font-bold text-[#0F241D] dark:text-stone-100 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                  <span>Breeding & Gestation Schedules ({filteredBreeding.length} Records)</span>
                </h3>
              </div>

              {filteredBreeding.length > 0 ? (
                <>
                  <div className="md:hidden print:hidden space-y-2">
                    {filteredBreeding.map(b => (
                      <div key={b.id} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#0F6E56] dark:text-[#5DCAA5]">{b.female_id} × {b.male_id}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                            {b.status || 'Active'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500 font-mono">
                          <span>Mated: {b.mating_date}</span>
                          <span>Due: {b.expected_birth || '—'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block print:block overflow-x-auto max-h-80 overflow-y-auto print:max-h-none print:overflow-visible">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase tracking-wider border-b border-[#0B5643]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Mating Date</th>
                          <th className="px-3 py-2 text-white font-bold">Dam (Female)</th>
                          <th className="px-3 py-2 text-white font-bold">Sire (Male)</th>
                          <th className="px-3 py-2 text-white font-bold">Expected Kidding</th>
                          <th className="px-3 py-2 text-white font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredBreeding.map((b, idx) => (
                          <tr key={b.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-50/50 dark:hover:bg-stone-800/50`}>
                            <td className="px-3 py-2 font-mono">{b.mating_date}</td>
                            <td className="px-3 py-2 font-mono font-bold text-[#0F6E56] dark:text-[#5DCAA5]">{b.female_id}</td>
                            <td className="px-3 py-2 font-mono text-stone-700 dark:text-stone-300">{b.male_id}</td>
                            <td className="px-3 py-2 font-mono text-stone-800 dark:text-stone-200">{b.expected_birth || '—'}</td>
                            <td className="px-3 py-2">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                                {b.status || 'Active'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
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
              <div className="no-print print:hidden grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <div className="text-lg font-black text-emerald-800 dark:text-emerald-300">{statusCounts.active}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Active Goats</div>
                </div>
                <div className="p-3 bg-[#E7F4EE] dark:bg-[#04342C] border border-[#C3E6D6] dark:border-[#085041] rounded-xl">
                  <div className="text-lg font-black text-[#085041] dark:text-[#5DCAA5]">{statusCounts.pregnant}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F6E56] dark:text-[#5DCAA5]">Pregnant Does</div>
                </div>
                <div className="p-3 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl">
                  <div className="text-lg font-black text-amber-900 dark:text-amber-300">{statusCounts.quarantine}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Quarantined</div>
                </div>
                <div className="p-3 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl">
                  <div className="text-lg font-black text-stone-800 dark:text-stone-200">{statusCounts.sold}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">Sold / Transferred</div>
                </div>
                <div className="p-3 bg-stone-900 text-white rounded-xl col-span-2 sm:col-span-1">
                  <div className="text-lg font-black text-emerald-400">{statusCounts.total}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-300">Total Registered</div>
                </div>
              </div>

              {/* Print: Formal Census Table with visible grid lines */}
              <div className="hidden print:block overflow-x-auto">
                <table className="w-full text-left text-xs record-table-grid">
                  <thead className="bg-[#0F6E56] text-white font-bold uppercase border-b border-[#0B5643]">
                    <tr>
                      <th className="px-3 py-2 text-white font-bold">Classification</th>
                      <th className="px-3 py-2 text-center text-white font-bold">Headcount</th>
                      <th className="px-3 py-2 text-white font-bold">Inventory Status</th>
                      <th className="px-3 py-2 text-right text-white font-bold">Percentage of Total</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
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
        <div className="no-print px-6 py-3 border-t border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/75 dark:bg-[#0D1A15] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-stone-500 dark:text-stone-400 text-center sm:text-left">
            Active: <strong className="text-stone-800 dark:text-stone-200 uppercase">{reportCategory}</strong> report for <strong className="text-stone-800 dark:text-stone-200">{durationLabel}</strong> ({startDate} to {endDate})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download Excel</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-medium rounded-xl hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
