import React, { useState, useMemo, useEffect } from 'react';
import {
  Sprout,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit2,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Layers,
  MapPin,
  CheckSquare,
  Square,
  ShieldCheck,
  MoreHorizontal,
  Image as ImageIcon,
} from 'lucide-react';
import { FarmInputRecord, FarmInputCategory } from '../../types';
import { useUnits } from '../../context/UnitsContext';
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { exportBrandedSectionPDF } from '../../utils/pdfExport';
import { downloadBrandedExcel } from '../../utils/excelExport';
import { OwnerExportMenu } from '../OwnerExportMenu';

interface FarmInputsTabProps {
  farmInputs: FarmInputRecord[];
  onOpenAddModal: () => void;
  onOpenEditModal: (item: FarmInputRecord) => void;
  onDeleteItem: (id: string, name: string) => void;
  onBulkDelete: (ids: string[]) => void;
  onUseInput: (item: FarmInputRecord) => void;
  onRestockInput: (item: FarmInputRecord) => void;
  isOwnerOrManager: boolean;
}

export const FarmInputsTab: React.FC<FarmInputsTabProps> = ({
  farmInputs,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteItem,
  onBulkDelete,
  onUseInput,
  onRestockInput,
  isOwnerOrManager,
}) => {
  const { currency, formatCurrency } = useUnits();
  const { user, farmName } = useFarm();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Batch selection state
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    const handleCloseMenu = () => setOpenMenuId(null);
    window.addEventListener('click', handleCloseMenu);
    return () => window.removeEventListener('click', handleCloseMenu);
  }, []);

  const filteredInputs = useMemo(() => {
    return farmInputs.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.batch_number && item.batch_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.active_ingredient && item.active_ingredient.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.target_crop_or_plot && item.target_crop_or_plot.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.supplier && item.supplier.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [farmInputs, searchQuery, selectedCategory]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredInputs.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredInputs.map(i => i.id));
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBatchDelete = () => {
    if (selectedIds.length === 0) return;
    onBulkDelete(selectedIds);
    setSelectedIds([]);
    setIsBatchMode(false);
  };

  return (
    <div className="space-y-5">
      {/* Search, Filter & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-white dark:border-stone-800 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-farm-inputs-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search fertilizers, seeds, pesticides, active ingredients..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-emerald-50/30 dark:bg-emerald-950/30 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
            />
          </div>

          <select
            id="filter-farm-inputs-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-emerald-50/30 dark:bg-emerald-950/30 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-400 cursor-pointer"
          >
            <option value="All">All Categories</option>
            <option value="Fertilizer">Fertilizers</option>
            <option value="Seeds">Certified Seeds</option>
            <option value="Pesticides & Herbicides">Pesticides &amp; Herbicides</option>
            <option value="Soil Conditioner">Soil Conditioners</option>
            <option value="Planting Supplies">Planting Supplies</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <OwnerExportMenu
            compact
            onExportPDF={async () => {
              if (filteredInputs.length === 0) {
                showToast('No farm inputs match the current filter.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const totalVal = filteredInputs.reduce((s, i) => s + Number(i.quantity) * Number(i.cost_per_unit || 0), 0);
              const lowCount = filteredInputs.filter(i => i.quantity <= i.min_threshold).length;
              const ok = await exportBrandedSectionPDF({
                title: 'FARM INPUTS REGISTRY',
                subtitle: `${filteredInputs.length} input item(s)`,
                orientation: 'landscape',
                farmName: resolvedFarmName,
                userEmail: user?.email || 'farmlula7@gmail.com',
                farmLocation: user?.location || 'Sidindi, Kenya',
                farmLogo: user?.logo_url,
                filename: 'farm_inputs_registry',
                kpis: [
                  { label: 'Input Items', value: String(filteredInputs.length) },
                  { label: 'Low Stock Alerts', value: String(lowCount) },
                  { label: 'Inventory Value', value: `${currency} ${totalVal.toLocaleString()}` },
                ],
                sections: [
                  {
                    headers: ['NO', 'INPUT NAME', 'CATEGORY', 'QTY', 'MIN THRESHOLD', 'BATCH #', 'EXPIRY', 'SUPPLIER', 'TARGET PLOT', `VALUE (${currency})`],
                    rows: filteredInputs.map((i, idx) => [
                      idx + 1,
                      i.name,
                      i.category,
                      `${i.quantity} ${i.unit}`,
                      `${i.min_threshold} ${i.unit}`,
                      i.batch_number || '—',
                      i.expiry_date || '—',
                      i.supplier || '—',
                      i.target_crop_or_plot || '—',
                      (Number(i.quantity) * Number(i.cost_per_unit || 0)).toLocaleString(),
                    ]),
                    centerAlignColumnIndexes: [0, 6],
                    rightAlignColumnIndexes: [9],
                    totalsRow: [
                      { content: 'TOTAL INPUT VALUE', colSpan: 9, styles: { halign: 'right', fontStyle: 'bold' } },
                      { content: `${currency} ${totalVal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                    ],
                  },
                ],
              });
              if (ok) showToast(`Exported ${filteredInputs.length} farm input items to PDF.`, 'success');
            }}
            onExportExcel={async () => {
              if (filteredInputs.length === 0) {
                showToast('No farm inputs match the current filter.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const totalVal = filteredInputs.reduce((s, i) => s + Number(i.quantity) * Number(i.cost_per_unit || 0), 0);
              const ok = await downloadBrandedExcel({
                farmName: resolvedFarmName,
                filename: 'farm_inputs_registry',
                sheets: [
                  {
                    sheetName: 'Farm Inputs',
                    title: 'Farm Inputs & Crop Care Registry',
                    columns: [
                      { header: 'No', width: 7, align: 'center' },
                      { header: 'Input Name', width: 26, align: 'left', bold: true },
                      { header: 'Category', width: 22, align: 'left' },
                      { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                      { header: 'Unit', width: 10, align: 'center' },
                      { header: 'Min Threshold', width: 14, align: 'right' },
                      { header: 'Status', width: 14, align: 'left', statusStyled: true },
                      { header: 'Batch #', width: 15, align: 'left' },
                      { header: 'Expiry Date', width: 14, align: 'center' },
                      { header: 'Supplier', width: 20, align: 'left' },
                      { header: 'Target Crop / Plot', width: 20, align: 'left' },
                      { header: `Unit Cost (${currency})`, width: 16, align: 'right', numFmt: '#,##0' },
                      { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                    ],
                    rows: filteredInputs.map((i, idx) => [
                      idx + 1,
                      i.name,
                      i.category,
                      Number(i.quantity) || 0,
                      i.unit,
                      Number(i.min_threshold) || 0,
                      i.quantity <= i.min_threshold ? 'Low Stock' : 'In Stock',
                      i.batch_number || '—',
                      i.expiry_date || '—',
                      i.supplier || '—',
                      i.target_crop_or_plot || '—',
                      Number(i.cost_per_unit || 0),
                      Number(i.quantity) * Number(i.cost_per_unit || 0),
                    ]),
                    totalsRow: [
                      { colIndex: 1, colEndIndex: 12, value: 'TOTAL INPUT VALUE', align: 'right' },
                      { colIndex: 13, value: totalVal, align: 'right', numFmt: '#,##0' },
                    ],
                  },
                ],
              });
              if (ok) showToast(`Exported ${filteredInputs.length} farm input items to Excel (.xlsx).`, 'success');
            }}
          />

          {isOwnerOrManager && (
            <button
              type="button"
              id="btn-toggle-inputs-batch"
              onClick={() => {
                setIsBatchMode(!isBatchMode);
                setSelectedIds([]);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                isBatchMode
                  ? 'bg-emerald-700 text-white border-transparent shadow-xs'
                  : 'bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
              }`}
            >
              {isBatchMode ? 'Cancel Selection' : 'Batch Select'}
            </button>
          )}

          <button
            type="button"
            id="btn-add-farm-input"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Farm Input</span>
          </button>
        </div>
      </div>

      {/* Batch Actions Bar (when batch mode active) */}
      {isBatchMode && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-white dark:border-stone-800 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-200 cursor-pointer"
            >
              {selectedIds.length === filteredInputs.length && filteredInputs.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-amber-600" />
              ) : (
                <Square className="w-4 h-4 text-amber-600" />
              )}
              <span>
                {selectedIds.length === filteredInputs.length && filteredInputs.length > 0
                  ? 'Deselect All'
                  : 'Select All'}
              </span>
            </button>
            <span className="text-stone-500">
              {selectedIds.length} of {filteredInputs.length} input item(s) selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-confirm-inputs-batch-delete"
              disabled={selectedIds.length === 0}
              onClick={handleConfirmBatchDelete}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected ({selectedIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Farm Inputs Grid */}
      {filteredInputs.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800">
          <Sprout className="w-10 h-10 text-emerald-300 dark:text-emerald-700 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
            No Farm Inputs Recorded
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
            {searchQuery || selectedCategory !== 'All'
              ? 'No supplies matched your search or category filter.'
              : 'Add fertilizers, pasture seeds, pesticides, and crop supplies to manage stock levels.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Farm Input</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredInputs.map(item => {
            const isSelected = selectedIds.includes(item.id);
            const isLow = item.quantity <= item.min_threshold;
            const isDepleted = item.quantity === 0;

            return (
              <div
                key={item.id}
                id={`input-card-${item.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-white ring-2 ring-stone-400/25'
                    : isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-white dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Product Image Stage */}
                  <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70 group">
                    {Boolean(item.photo_url || item.image_url) ? (
                      <img
                        src={item.photo_url || item.image_url}
                        alt={item.name}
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
                    <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(item.photo_url || item.image_url) ? 'hidden' : 'flex'}`}>
                      <ImageIcon className="w-5 h-5 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isDepleted
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                    }`}>
                      {isDepleted ? 'Depleted' : isLow ? 'Low Stock' : 'In Stock'}
                    </span>

                    {/* Batch checkbox */}
                    {isBatchMode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedIds.includes(item.id)) {
                            setSelectedIds(selectedIds.filter(id => id !== item.id));
                          } else {
                            setSelectedIds([...selectedIds, item.id]);
                          }
                        }}
                        className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-stone-400" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Card Body Content */}
                  <div className="px-2.5 pt-2 pb-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 block truncate leading-tight">
                      {item.category}{item.active_ingredient ? ` • ${item.active_ingredient}` : ''}
                    </span>

                    <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug" title={item.name}>
                      {item.name}
                    </h4>

                    {/* Prominent Stock Quantity & Availability */}
                    <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
                      <div className="flex items-baseline gap-1 min-w-0">
                        <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                          {item.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {item.unit}
                        </span>
                        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                          in stock
                        </span>
                      </div>
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                        <span className="text-stone-500 dark:text-stone-400">Min:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{item.min_threshold} {item.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate shrink-0">
                        <span className="text-stone-500 dark:text-stone-400">Cost:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">
                          {item.cost_per_unit && item.cost_per_unit > 0 ? formatCurrency(item.cost_per_unit) : 'N/A'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.target_crop_or_plot || (item.batch_number ? `Batch: ${item.batch_number}` : 'Storage Bay')}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      id={`btn-restock-input-${item.id}`}
                      onClick={() => onRestockInput(item)}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Restock</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-use-input-${item.id}`}
                      onClick={() => onUseInput(item)}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <Sprout className="w-3 h-3" />
                      <span>Use</span>
                    </button>
                  </div>

                  {/* Three-dots menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      id={`btn-input-menu-${item.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === item.id ? null : item.id);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                      title="More options"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>

                    {openMenuId === item.id && (
                      <div
                        className="absolute right-0 bottom-full mb-1 w-28 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isOwnerOrManager && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onOpenEditModal(item);
                            }}
                            className="w-full text-left px-2.5 py-1.5 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3 text-stone-400" />
                            <span>Edit</span>
                          </button>
                        )}
                        {isOwnerOrManager && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onDeleteItem(item.id, item.name);
                            }}
                            className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3 text-rose-500" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
