import React from 'react';
import {
  Package,
  AlertTriangle,
  Wrench,
  TrendingUp,
  ArrowRight,
  Wheat,
  Plus,
  Truck,
  Sprout,
  Pill,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  Layers,
  Image as ImageIcon,
} from 'lucide-react';
import {
  FeedRecord,
  MachineryRecord,
  FarmInputRecord,
  FodderRecord,
  MedicationRecord,
} from '../../types';
import { useUnits } from '../../context/UnitsContext';
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { exportBrandedSectionPDF } from '../../utils/pdfExport';
import { downloadBrandedExcel } from '../../utils/excelExport';
import { OwnerExportMenu } from '../OwnerExportMenu';

interface StockOverviewTabProps {
  feeds: FeedRecord[];
  machinery: MachineryRecord[];
  farmInputs: FarmInputRecord[];
  fodder: FodderRecord[];
  medications: MedicationRecord[];
  onNavigateTab: (tab: 'feeds' | 'machinery' | 'farm_inputs' | 'fodder' | 'meds') => void;
  onOpenAddModal: (defaultCategory?: string) => void;
  isOwnerOrManager: boolean;
  onOpenRestockModal?: (item: FeedRecord | MedicationRecord | FarmInputRecord, type: 'feed' | 'med' | 'input') => void;
}

export const StockOverviewTab: React.FC<StockOverviewTabProps> = ({
  feeds,
  machinery,
  farmInputs,
  fodder,
  medications,
  onNavigateTab,
  onOpenAddModal,
  isOwnerOrManager,
  onOpenRestockModal,
}) => {
  const { currency, formatCurrency } = useUnits();
  const { user, farmName } = useFarm();
  const { showToast } = useToast();

  // First photo helpers for category hero showcase
  const firstFeedPhoto = feeds.find(f => Boolean(f.photo_url || f.image_url))?.photo_url || feeds.find(f => Boolean(f.photo_url || f.image_url))?.image_url;
  const firstMachPhoto = machinery.find(m => Boolean(m.photo_url || m.image_url))?.photo_url || machinery.find(m => Boolean(m.photo_url || m.image_url))?.image_url;
  const firstInputPhoto = farmInputs.find(i => Boolean(i.photo_url || i.image_url))?.photo_url || farmInputs.find(i => Boolean(i.photo_url || i.image_url))?.image_url;
  const firstFodderPhoto = fodder.find(f => Boolean(f.photo_url || f.image_url))?.photo_url || fodder.find(f => Boolean(f.photo_url || f.image_url))?.image_url;
  const firstMedPhoto = medications.find(m => Boolean(m.photo_url || m.image_url))?.photo_url || medications.find(m => Boolean(m.photo_url || m.image_url))?.image_url;

  // Low stock calculations
  const lowStockFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
  const lowStockInputs = farmInputs.filter(i => i.quantity <= (i.min_threshold || 5));
  const lowStockMeds = medications.filter(m => m.quantity <= (m.min_threshold || 5));
  const lowStockFodder = fodder.filter(f => f.quantity <= (f.min_threshold || 100));
  const totalLowStockCount = lowStockFeeds.length + lowStockInputs.length + lowStockMeds.length + lowStockFodder.length;

  // Machinery maintenance status
  const maintenanceMachinery = machinery.filter(
    m => m.status === 'Needs Maintenance' || m.status === 'In Repair'
  );

  // Total stock items count
  const totalStockItemsCount =
    feeds.length + machinery.length + farmInputs.length + fodder.length + medications.length;

  // Estimated inventory asset valuation in KES
  const feedsValue = feeds.reduce((sum, f) => sum + (f.quantity * (f.cost_per_unit || 0)), 0);
  const inputsValue = farmInputs.reduce((sum, i) => sum + (i.quantity * (i.cost_per_unit || 0)), 0);
  const machineryValue = machinery.reduce((sum, m) => sum + (m.purchase_cost || 0), 0);
  const fodderValue = fodder.reduce((sum, f) => sum + (f.quantity * (f.cost_per_unit || 0)), 0);
  const medsValue = medications.reduce((sum, m) => sum + (m.quantity * (m.cost_per_unit || 0)), 0);
  const totalStockValue = feedsValue + inputsValue + machineryValue + fodderValue + medsValue;


  return (
    <div className="space-y-6">
      {/* 4 Primary Stock KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        {/* KPI 1: Total Stock Items */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs hover:border-stone-400 dark:hover:border-stone-600 transition-all">
          <div className="text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Total Stock Items</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-1.5">
            {totalStockItemsCount}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>Across 5 inventory modules</span>
          </p>
        </div>

        {/* KPI 2: Low-Stock Alerts */}
        <div className={`p-3.5 sm:p-4 rounded-xl bg-white dark:bg-[#131F1A] border shadow-2xs transition-all ${
          totalLowStockCount > 0
            ? 'border-amber-400 dark:border-amber-600/80 bg-amber-50/20 dark:bg-amber-950/10'
            : 'border-white dark:border-stone-800'
        }`}>
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Low-Stock Alerts</span>
            {totalLowStockCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Action Req.
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-1.5">
            {totalLowStockCount}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            {totalLowStockCount > 0 ? 'Items below safety threshold' : 'All stockpiles healthy'}
          </p>
        </div>

        {/* KPI 3: Stock Valuation */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs hover:border-stone-400 dark:hover:border-stone-600 transition-all">
          <div className="text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Total Stock Value</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1.5 truncate">
            {formatCurrency(totalStockValue)}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            Combined capital &amp; feed assets
          </p>
        </div>

        {/* KPI 4: Machinery Condition */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs hover:border-stone-400 dark:hover:border-stone-600 transition-all">
          <div className="text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Machinery &amp; Tools</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-1.5">
            {machinery.length}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            {maintenanceMachinery.length > 0
              ? `${maintenanceMachinery.length} need maintenance`
              : `${machinery.filter(m => m.status === 'Operational').length} Operational`}
          </p>
        </div>
      </div>

      {/* Category Summaries Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
              Inventory Category Summaries
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Select any inventory category below to manage specific items, batches, and records.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <OwnerExportMenu
              compact
              onExportPDF={async () => {
                if (totalStockItemsCount === 0) {
                  showToast('No inventory items available to export.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const ok = await exportBrandedSectionPDF({
                  title: 'INVENTORY STOCK OVERVIEW',
                  subtitle: `${totalStockItemsCount} items across 5 modules`,
                  orientation: 'landscape',
                  farmName: resolvedFarmName,
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'inventory_stock_overview',
                  kpis: [
                    { label: 'Total Stock Items', value: String(totalStockItemsCount) },
                    { label: 'Low-Stock Alerts', value: String(totalLowStockCount) },
                    { label: 'Total Stock Value', value: formatCurrency(totalStockValue) },
                    { label: 'Machinery & Tools', value: String(machinery.length) },
                  ],
                  sections: [
                    {
                      sectionTitle: 'FEEDS & SUPPLEMENTS',
                      headers: ['NO', 'FEED NAME', 'CATEGORY', 'QTY', 'MIN THRESHOLD', 'STATUS', `TOTAL VALUE (${currency})`],
                      rows: feeds.map((f, idx) => [
                        idx + 1,
                        f.name,
                        f.category,
                        `${f.quantity} ${f.unit}`,
                        `${f.min_threshold} ${f.unit}`,
                        f.quantity <= f.min_threshold ? 'Low Stock' : 'In Stock',
                        (Number(f.quantity) * Number(f.cost_per_unit || 0)).toLocaleString(),
                      ]),
                      statusColumnIndexes: [5],
                      rightAlignColumnIndexes: [6],
                      totalsRow: [
                        { content: 'FEEDS SUBTOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `${currency} ${feedsValue.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                    {
                      sectionTitle: 'MACHINERY & EQUIPMENT',
                      headers: ['NO', 'EQUIPMENT NAME', 'CATEGORY', 'SERIAL / MODEL', 'QTY', 'STATUS', `COST (${currency})`],
                      rows: machinery.map((m, idx) => [
                        idx + 1,
                        m.name,
                        m.category,
                        m.model_or_serial || '—',
                        m.quantity,
                        m.status,
                        Number(m.purchase_cost || 0).toLocaleString(),
                      ]),
                      statusColumnIndexes: [5],
                      rightAlignColumnIndexes: [4, 6],
                      totalsRow: [
                        { content: 'MACHINERY SUBTOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `${currency} ${machineryValue.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                    {
                      sectionTitle: 'FARM INPUTS',
                      headers: ['NO', 'INPUT NAME', 'CATEGORY', 'QTY', 'MIN THRESHOLD', 'SUPPLIER', `TOTAL VALUE (${currency})`],
                      rows: farmInputs.map((i, idx) => [
                        idx + 1,
                        i.name,
                        i.category,
                        `${i.quantity} ${i.unit}`,
                        `${i.min_threshold} ${i.unit}`,
                        i.supplier || '—',
                        (Number(i.quantity) * Number(i.cost_per_unit || 0)).toLocaleString(),
                      ]),
                      rightAlignColumnIndexes: [6],
                      totalsRow: [
                        { content: 'FARM INPUTS SUBTOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `${currency} ${inputsValue.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                    {
                      sectionTitle: 'FODDER & FORAGE',
                      headers: ['NO', 'FORAGE NAME', 'TYPE', 'AVAILABLE QTY', 'GROWTH STAGE', 'STORAGE', `TOTAL VALUE (${currency})`],
                      rows: fodder.map((fd, idx) => [
                        idx + 1,
                        fd.name,
                        fd.fodder_type,
                        `${fd.quantity} ${fd.unit}`,
                        fd.growth_stage || '—',
                        fd.storage_location || '—',
                        (Number(fd.quantity) * Number(fd.cost_per_unit || 0)).toLocaleString(),
                      ]),
                      rightAlignColumnIndexes: [6],
                      totalsRow: [
                        { content: 'FODDER SUBTOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `${currency} ${fodderValue.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                    {
                      sectionTitle: 'MEDICATIONS & VACCINES',
                      headers: ['NO', 'MEDICATION', 'CATEGORY', 'STOCK QTY', 'EXPIRY DATE', 'STATUS', `TOTAL VALUE (${currency})`],
                      rows: medications.map((med, idx) => [
                        idx + 1,
                        med.name,
                        med.category,
                        `${med.quantity} ${med.unit}`,
                        med.expiry_date || '—',
                        med.quantity <= med.min_threshold ? 'Low Stock' : 'In Stock',
                        (Number(med.quantity) * Number(med.cost_per_unit || 0)).toLocaleString(),
                      ]),
                      statusColumnIndexes: [5],
                      rightAlignColumnIndexes: [6],
                      totalsRow: [
                        { content: 'MEDICATIONS SUBTOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
                        { content: `${currency} ${medsValue.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                      ],
                    },
                  ],
                });
                if (ok) showToast('Exported Inventory Overview to PDF.', 'success');
              }}
              onExportExcel={async () => {
                if (totalStockItemsCount === 0) {
                  showToast('No inventory items available to export.', 'info');
                  return;
                }
                const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                const ok = await downloadBrandedExcel({
                  farmName: resolvedFarmName,
                  filename: 'inventory_stock_overview',
                  sheets: [
                    {
                      sheetName: 'Feeds & Supplements',
                      title: 'Inventory Overview — Feeds & Supplements',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Feed Name', width: 26, align: 'left', bold: true },
                        { header: 'Category', width: 18, align: 'left' },
                        { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                        { header: 'Unit', width: 10, align: 'center' },
                        { header: 'Min Threshold', width: 14, align: 'right' },
                        { header: 'Status', width: 14, align: 'left', statusStyled: true },
                        { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                      ],
                      rows: feeds.map((f, idx) => [
                        idx + 1,
                        f.name,
                        f.category,
                        Number(f.quantity) || 0,
                        f.unit,
                        Number(f.min_threshold) || 0,
                        f.quantity <= f.min_threshold ? 'Low Stock' : 'In Stock',
                        Number(f.quantity) * Number(f.cost_per_unit || 0),
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 7, value: 'FEEDS TOTAL VALUE', align: 'right' },
                        { colIndex: 8, value: feedsValue, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                    {
                      sheetName: 'Machinery',
                      title: 'Inventory Overview — Machinery & Equipment',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Equipment Name', width: 26, align: 'left', bold: true },
                        { header: 'Category', width: 22, align: 'left' },
                        { header: 'Model / Serial', width: 18, align: 'left' },
                        { header: 'Qty', width: 9, align: 'right' },
                        { header: 'Status', width: 18, align: 'left', statusStyled: true },
                        { header: `Purchase Cost (${currency})`, width: 20, align: 'right', numFmt: '#,##0', bold: true },
                      ],
                      rows: machinery.map((m, idx) => [
                        idx + 1,
                        m.name,
                        m.category,
                        m.model_or_serial || '—',
                        Number(m.quantity) || 0,
                        m.status,
                        Number(m.purchase_cost || 0),
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 6, value: 'MACHINERY TOTAL VALUE', align: 'right' },
                        { colIndex: 7, value: machineryValue, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                    {
                      sheetName: 'Farm Inputs',
                      title: 'Inventory Overview — Farm Inputs',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Input Name', width: 26, align: 'left', bold: true },
                        { header: 'Category', width: 20, align: 'left' },
                        { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                        { header: 'Unit', width: 10, align: 'center' },
                        { header: 'Supplier', width: 20, align: 'left' },
                        { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                      ],
                      rows: farmInputs.map((i, idx) => [
                        idx + 1,
                        i.name,
                        i.category,
                        Number(i.quantity) || 0,
                        i.unit,
                        i.supplier || '—',
                        Number(i.quantity) * Number(i.cost_per_unit || 0),
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 6, value: 'INPUTS TOTAL VALUE', align: 'right' },
                        { colIndex: 7, value: inputsValue, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                    {
                      sheetName: 'Fodder',
                      title: 'Inventory Overview — Fodder & Forage',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Forage Name', width: 26, align: 'left', bold: true },
                        { header: 'Type', width: 18, align: 'left' },
                        { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                        { header: 'Unit', width: 10, align: 'center' },
                        { header: 'Storage', width: 20, align: 'left' },
                        { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                      ],
                      rows: fodder.map((fd, idx) => [
                        idx + 1,
                        fd.name,
                        fd.fodder_type,
                        Number(fd.quantity) || 0,
                        fd.unit,
                        fd.storage_location || '—',
                        Number(fd.quantity) * Number(fd.cost_per_unit || 0),
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 6, value: 'FODDER TOTAL VALUE', align: 'right' },
                        { colIndex: 7, value: fodderValue, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                    {
                      sheetName: 'Medications',
                      title: 'Inventory Overview — Medications & Vaccines',
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Medication Name', width: 26, align: 'left', bold: true },
                        { header: 'Category', width: 20, align: 'left' },
                        { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                        { header: 'Unit', width: 10, align: 'center' },
                        { header: 'Expiry Date', width: 14, align: 'center' },
                        { header: 'Status', width: 14, align: 'left', statusStyled: true },
                        { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                      ],
                      rows: medications.map((med, idx) => [
                        idx + 1,
                        med.name,
                        med.category,
                        Number(med.quantity) || 0,
                        med.unit,
                        med.expiry_date || '—',
                        med.quantity <= med.min_threshold ? 'Low Stock' : 'In Stock',
                        Number(med.quantity) * Number(med.cost_per_unit || 0),
                      ]),
                      totalsRow: [
                        { colIndex: 1, colEndIndex: 7, value: 'MEDICATIONS TOTAL VALUE', align: 'right' },
                        { colIndex: 8, value: medsValue, align: 'right', numFmt: '#,##0' },
                      ],
                    },
                  ],
                });
                if (ok) showToast('Exported Inventory Overview to Excel (.xlsx).', 'success');
              }}
            />
            <button
              type="button"
              id="btn-overview-add-item"
              onClick={() => onOpenAddModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Item / Batch</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {/* 1. Feeds & Supplements */}
          <div
            onClick={() => onNavigateTab('feeds')}
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden shadow-2xs hover:shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-all flex flex-col justify-between cursor-pointer group"
          >
            <div>
              {/* Photo Banner */}
              <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70">
                {firstFeedPhoto ? (
                  <img
                    src={firstFeedPhoto}
                    alt="Feeds & Supplements"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        const fallback = parent.querySelector('.photo-fallback');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${firstFeedPhoto ? 'hidden' : 'flex'}`}>
                  <Wheat className="w-5 h-5 stroke-1 text-emerald-600/70" />
                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">Feeds</span>
                </div>

                {/* Floating Status Badge */}
                <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                  lowStockFeeds.length > 0
                    ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                }`}>
                  {lowStockFeeds.length > 0 ? `${lowStockFeeds.length} Low` : 'Healthy'}
                </span>
              </div>

              {/* Card Body */}
              <div className="px-2.5 pt-2 pb-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate leading-tight">
                  Nutrition &amp; Feeds
                </span>
                <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  Feeds &amp; Concentrates
                </h4>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                      {feeds.length}
                    </span>
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      items
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-stone-700 dark:text-stone-300 truncate max-w-[95px]">
                    {formatCurrency(feedsValue)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                  <span>Low: <strong className={lowStockFeeds.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>{lowStockFeeds.length}</strong></span>
                  <span>Healthy: <strong className="text-stone-800 dark:text-stone-200">{Math.max(0, feeds.length - lowStockFeeds.length)}</strong></span>
                </div>
              </div>
            </div>

            <div className="px-2.5 pb-2.5 pt-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab('feeds');
                }}
                className="w-full py-1.5 px-2 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Manage Feeds</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* 2. Machinery & Equipment */}
          <div
            onClick={() => onNavigateTab('machinery')}
            className="bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 overflow-hidden shadow-2xs hover:shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-all flex flex-col justify-between cursor-pointer group"
          >
            <div>
              {/* Photo Banner */}
              <div className="w-full h-28 sm:h-32 bg-emerald-50/45 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-white dark:border-stone-800">
                {firstMachPhoto ? (
                  <img
                    src={firstMachPhoto}
                    alt="Machinery & Equipment"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        const fallback = parent.querySelector('.photo-fallback');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${firstMachPhoto ? 'hidden' : 'flex'}`}>
                  <Wrench className="w-5 h-5 stroke-1 text-[#0F6E56] dark:text-emerald-400" />
                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">Machinery</span>
                </div>

                {/* Floating Status Badge */}
                <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                  maintenanceMachinery.length > 0
                    ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                    : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                }`}>
                  {maintenanceMachinery.length > 0 ? `${maintenanceMachinery.length} Service` : 'Operational'}
                </span>
              </div>

              {/* Card Body */}
              <div className="px-2.5 pt-2 pb-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F6E56] dark:text-emerald-400 block truncate leading-tight">
                  Equipment &amp; Assets
                </span>
                <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                  Machinery &amp; Tools
                </h4>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                      {machinery.length}
                    </span>
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      units
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-stone-700 dark:text-stone-300 truncate max-w-[95px]">
                    {formatCurrency(machineryValue)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                  <span>Ready: <strong className="text-emerald-600 dark:text-emerald-400">{machinery.filter(m => m.status === 'Operational').length}</strong></span>
                  <span>Service: <strong className={maintenanceMachinery.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-800 dark:text-stone-200'}>{maintenanceMachinery.length}</strong></span>
                </div>
              </div>
            </div>

            <div className="px-2.5 pb-2.5 pt-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab('machinery');
                }}
                className="w-full py-1.5 px-2 bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-700 dark:hover:bg-emerald-600 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>View Machinery</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* 3. Farm Inputs */}
          <div
            onClick={() => onNavigateTab('farm_inputs')}
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden shadow-2xs hover:shadow-xs hover:border-amber-400 dark:hover:border-amber-600 transition-all flex flex-col justify-between cursor-pointer group"
          >
            <div>
              {/* Photo Banner */}
              <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70">
                {firstInputPhoto ? (
                  <img
                    src={firstInputPhoto}
                    alt="Farm Inputs"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        const fallback = parent.querySelector('.photo-fallback');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${firstInputPhoto ? 'hidden' : 'flex'}`}>
                  <Sprout className="w-5 h-5 stroke-1 text-amber-600/70" />
                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">Inputs</span>
                </div>

                {/* Floating Status Badge */}
                <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                  lowStockInputs.length > 0
                    ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                }`}>
                  {lowStockInputs.length > 0 ? `${lowStockInputs.length} Low` : 'In Stock'}
                </span>
              </div>

              {/* Card Body */}
              <div className="px-2.5 pt-2 pb-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 block truncate leading-tight">
                  Fertilizers &amp; Seeds
                </span>
                <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                  Farm Inputs
                </h4>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                      {farmInputs.length}
                    </span>
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      items
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-stone-700 dark:text-stone-300 truncate max-w-[95px]">
                    {formatCurrency(inputsValue)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                  <span>Low: <strong className={lowStockInputs.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>{lowStockInputs.length}</strong></span>
                  <span>Healthy: <strong className="text-stone-800 dark:text-stone-200">{Math.max(0, farmInputs.length - lowStockInputs.length)}</strong></span>
                </div>
              </div>
            </div>

            <div className="px-2.5 pb-2.5 pt-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab('farm_inputs');
                }}
                className="w-full py-1.5 px-2 bg-amber-600 hover:bg-amber-500 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Manage Inputs</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* 4. Fodder Management */}
          <div
            onClick={() => onNavigateTab('fodder')}
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden shadow-2xs hover:shadow-xs hover:border-stone-400 dark:hover:border-stone-600 transition-all flex flex-col justify-between cursor-pointer group"
          >
            <div>
              {/* Photo Banner */}
              <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70">
                {firstFodderPhoto ? (
                  <img
                    src={firstFodderPhoto}
                    alt="Fodder Management"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        const fallback = parent.querySelector('.photo-fallback');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${firstFodderPhoto ? 'hidden' : 'flex'}`}>
                  <Layers className="w-5 h-5 stroke-1 text-teal-600/70" />
                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">Fodder</span>
                </div>

                {/* Floating Status Badge */}
                <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                  lowStockFodder.length > 0
                    ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-teal-50/95 text-teal-700 border-white dark:bg-teal-950/90 dark:text-teal-300 dark:border-stone-800'
                }`}>
                  {lowStockFodder.length > 0 ? 'Low Reserve' : 'Available'}
                </span>
              </div>

              {/* Card Body */}
              <div className="px-2.5 pt-2 pb-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 block truncate leading-tight">
                  Forage &amp; Pasture
                </span>
                <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                  Fodder Management
                </h4>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                      {fodder.length}
                    </span>
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      plots
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-teal-600 dark:text-teal-400 truncate max-w-[95px]">
                    {fodder.reduce((sum, f) => sum + f.quantity, 0)} kg
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                  <span>Harvested: <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{fodder.reduce((sum, f) => sum + (f.total_produced || 0), 0)} kg</strong></span>
                </div>
              </div>
            </div>

            <div className="px-2.5 pb-2.5 pt-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab('fodder');
                }}
                className="w-full py-1.5 px-2 bg-teal-600 hover:bg-teal-500 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Manage Fodder</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* 5. Veterinary Supplies */}
          <div
            onClick={() => onNavigateTab('meds')}
            className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden shadow-2xs hover:shadow-xs hover:border-rose-400 dark:hover:border-rose-600 transition-all flex flex-col justify-between cursor-pointer group"
          >
            <div>
              {/* Photo Banner */}
              <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70">
                {firstMedPhoto ? (
                  <img
                    src={firstMedPhoto}
                    alt="Veterinary Supplies"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        const fallback = parent.querySelector('.photo-fallback');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${firstMedPhoto ? 'hidden' : 'flex'}`}>
                  <Pill className="w-5 h-5 stroke-1 text-rose-600/70" />
                  <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">Medicine</span>
                </div>

                {/* Floating Status Badge */}
                <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                  lowStockMeds.length > 0
                    ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                    : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                }`}>
                  {lowStockMeds.length > 0 ? `${lowStockMeds.length} Low` : 'Optimal'}
                </span>
              </div>

              {/* Card Body */}
              <div className="px-2.5 pt-2 pb-2 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 block truncate leading-tight">
                  Pharmacy &amp; Vet
                </span>
                <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                  Veterinary Supplies
                </h4>

                <div className="flex items-baseline justify-between gap-1 pt-0.5">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                      {medications.length}
                    </span>
                    <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      meds
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-bold text-stone-700 dark:text-stone-300 truncate max-w-[95px]">
                    {formatCurrency(medsValue)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                  <span>Low: <strong className={lowStockMeds.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>{lowStockMeds.length}</strong></span>
                  <span>Stocked: <strong className="text-stone-800 dark:text-stone-200">{Math.max(0, medications.length - lowStockMeds.length)}</strong></span>
                </div>
              </div>
            </div>

            <div className="px-2.5 pb-2.5 pt-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab('meds');
                }}
                className="w-full py-1.5 px-2 bg-rose-600 hover:bg-rose-500 active:scale-98 text-white rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>View Pharmacy</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Stock Alerts and Recent Movements Dual Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Critical Low-Stock Alerts */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-stone-900 dark:text-white">
              Low-Stock Attention Required ({totalLowStockCount})
            </h4>
          </div>

          {totalLowStockCount === 0 ? (
            <div className="p-6 text-center rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-white dark:border-stone-800">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                All Stockpiles Are Above Thresholds
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                Feeds, crop inputs, and medical reserves are well stocked.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-80 overflow-y-auto">
              {lowStockFeeds.map(f => {
                const photo = f.photo_url || f.image_url;
                return (
                  <div key={f.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-white dark:border-stone-800 overflow-hidden shrink-0 flex items-center justify-center">
                        {photo ? (
                          <img
                            src={photo}
                            alt={f.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                              const parent = e.currentTarget.parentElement;
                              if (parent) {
                                const fallback = parent.querySelector('.thumb-fallback');
                                if (fallback) (fallback as HTMLElement).style.display = 'flex';
                              }
                            }}
                          />
                        ) : null}
                        <div className={`thumb-fallback w-full h-full flex items-center justify-center text-emerald-600 ${photo ? 'hidden' : 'flex'}`}>
                          <Wheat className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-stone-900 dark:text-white block truncate text-xs sm:text-sm">
                          {f.name}
                        </span>
                        <span className="text-[10px] text-stone-500 block truncate">
                          Feeds • Min: {f.min_threshold} {f.unit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 text-[11px]">
                        {f.quantity} {f.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenRestockModal) {
                            onOpenRestockModal(f, 'feed');
                          } else {
                            onNavigateTab('feeds');
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors cursor-pointer"
                      >
                        Restock
                      </button>
                    </div>
                  </div>
                );
              })}

              {lowStockInputs.map(i => {
                const photo = i.photo_url || i.image_url;
                return (
                  <div key={i.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800/40 overflow-hidden shrink-0 flex items-center justify-center">
                        {photo ? (
                          <img
                            src={photo}
                            alt={i.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                              const parent = e.currentTarget.parentElement;
                              if (parent) {
                                const fallback = parent.querySelector('.thumb-fallback');
                                if (fallback) (fallback as HTMLElement).style.display = 'flex';
                              }
                            }}
                          />
                        ) : null}
                        <div className={`thumb-fallback w-full h-full flex items-center justify-center text-amber-600 ${photo ? 'hidden' : 'flex'}`}>
                          <Sprout className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-stone-900 dark:text-white block truncate text-xs sm:text-sm">
                          {i.name}
                        </span>
                        <span className="text-[10px] text-stone-500 block truncate">
                          Input • Min: {i.min_threshold} {i.unit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 text-[11px]">
                        {i.quantity} {i.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenRestockModal) {
                            onOpenRestockModal(i, 'input');
                          } else {
                            onNavigateTab('farm_inputs');
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors cursor-pointer"
                      >
                        Restock
                      </button>
                    </div>
                  </div>
                );
              })}

              {lowStockMeds.map(m => {
                const photo = m.photo_url || m.image_url;
                return (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-800/40 overflow-hidden shrink-0 flex items-center justify-center">
                        {photo ? (
                          <img
                            src={photo}
                            alt={m.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                              const parent = e.currentTarget.parentElement;
                              if (parent) {
                                const fallback = parent.querySelector('.thumb-fallback');
                                if (fallback) (fallback as HTMLElement).style.display = 'flex';
                              }
                            }}
                          />
                        ) : null}
                        <div className={`thumb-fallback w-full h-full flex items-center justify-center text-rose-600 ${photo ? 'hidden' : 'flex'}`}>
                          <Pill className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-stone-900 dark:text-white block truncate text-xs sm:text-sm">
                          {m.name}
                        </span>
                        <span className="text-[10px] text-stone-500 block truncate">
                          Medicine • Min: {m.min_threshold} {m.unit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 text-[11px]">
                        {m.quantity} {m.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenRestockModal) {
                            onOpenRestockModal(m, 'med');
                          } else {
                            onNavigateTab('meds');
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors cursor-pointer"
                      >
                        Restock
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Inventory Category Breakdown & Valuation */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-stone-900 dark:text-white">
              Inventory Asset Valuation
            </h4>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(totalStockValue)} Total
            </span>
          </div>

          <div className="space-y-2.5 pt-1">
            {/* Feeds */}
            <div
              onClick={() => onNavigateTab('feeds')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Feeds & Concentrates</span>
                  <span className="text-[11px] text-stone-500">{feeds.length} items registered</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(feedsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockFeeds.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {lowStockFeeds.length > 0 ? `${lowStockFeeds.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>

            {/* Machinery */}
            <div
              onClick={() => onNavigateTab('machinery')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#0F6E56] dark:bg-emerald-400" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Machinery & Equipment</span>
                  <span className="text-[11px] text-stone-500">{machinery.length} machines</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(machineryValue)}
                </span>
                <span className="text-[10px] text-stone-500">
                  {machinery.filter(m => m.status === 'Operational').length} active
                </span>
              </div>
            </div>

            {/* Farm Inputs */}
            <div
              onClick={() => onNavigateTab('farm_inputs')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Farm Inputs & Seeds</span>
                  <span className="text-[11px] text-stone-500">{farmInputs.length} items registered</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(inputsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockInputs.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {lowStockInputs.length > 0 ? `${lowStockInputs.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>

            {/* Fodder & Forage */}
            <div
              onClick={() => onNavigateTab('fodder')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Fodder & Pasture</span>
                  <span className="text-[11px] text-stone-500">{fodder.length} plots • {fodder.reduce((s, f) => s + f.quantity, 0)} kg available</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(fodderValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockFodder.length > 0 ? 'text-amber-600' : 'text-teal-600'}`}>
                  {lowStockFodder.length > 0 ? 'Low Reserve' : 'Healthy plots'}
                </span>
              </div>
            </div>

            {/* Medications */}
            <div
              onClick={() => onNavigateTab('meds')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Veterinary Medicine</span>
                  <span className="text-[11px] text-stone-500">{medications.length} medical supplies</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(medsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockMeds.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {lowStockMeds.length > 0 ? `${lowStockMeds.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
