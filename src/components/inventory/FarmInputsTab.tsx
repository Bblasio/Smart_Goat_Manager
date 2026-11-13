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
  const { formatCurrency } = useUnits();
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-farm-inputs-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search fertilizers, seeds, pesticides, active ingredients..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-emerald-50/30 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <select
            id="filter-farm-inputs-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-emerald-50/30 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="All">All Categories</option>
            <option value="Fertilizer">Fertilizers</option>
            <option value="Seeds">Certified Seeds</option>
            <option value="Pesticides & Herbicides">Pesticides &amp; Herbicides</option>
            <option value="Soil Conditioner">Soil Conditioners</option>
            <option value="Planting Supplies">Planting Supplies</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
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
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-between gap-3 text-xs">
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
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60">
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
            const referenceMax = Math.max(item.quantity, (item.min_threshold || 1) * 2);
            const remainingPct = Math.min(100, Math.max(0, Math.round((item.quantity / referenceMax) * 100)));

            return (
              <div
                key={item.id}
                id={`input-card-${item.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/25'
                    : isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-emerald-200/80 dark:border-emerald-800/50'
                }`}
              >
                <div>
                  {/* Top Full-Width Photo Banner (Menu style) */}
                  <div className="w-full h-28 sm:h-32 bg-stone-100 dark:bg-stone-800/80 relative overflow-hidden flex items-center justify-center">
                    {Boolean(item.photo_url || item.image_url) ? (
                      <img
                        src={item.photo_url || item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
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
                      <ImageIcon className="w-6 h-6 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isDepleted
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-800'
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
                        className="absolute top-2 left-2 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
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
                  <div className="p-3 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 block truncate">
                      {item.category}{item.active_ingredient ? ` • ${item.active_ingredient}` : ''}
                    </span>

                    <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate" title={item.name}>
                      {item.name}
                    </h4>

                    {/* Stock Quantity */}
                    <div className="flex items-baseline justify-between gap-1 pt-0.5">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                          {item.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {item.unit}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          in stock
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-stone-500 font-semibold">
                        {remainingPct}%
                      </span>
                    </div>

                    {/* Progress Meter */}
                    <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDepleted ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-amber-600'
                        }`}
                        style={{ width: `${remainingPct}%` }}
                      />
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                        <span className="text-stone-400">Min:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-mono">{item.min_threshold} {item.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <span className="text-stone-400">Cost:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-mono">
                          {item.cost_per_unit && item.cost_per_unit > 0 ? formatCurrency(item.cost_per_unit) : 'N/A'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 truncate">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{item.target_crop_or_plot || (item.batch_number ? `Batch: ${item.batch_number}` : 'Storage Bay')}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="p-3 pt-0 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80 mt-1">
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
