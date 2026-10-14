import React, { useState, useMemo } from 'react';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200/90 dark:border-stone-800 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-farm-inputs-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search fertilizers, seeds, pesticides, active ingredients..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <select
            id="filter-farm-inputs-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer"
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
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-200'
              }`}
            >
              {isBatchMode ? 'Cancel Selection' : 'Batch Select'}
            </button>
          )}

          <button
            type="button"
            id="btn-add-farm-input"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Farm Input</span>
          </button>
        </div>
      </div>

      {/* Batch Actions Bar (when batch mode active) */}
      {isBatchMode && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex items-center justify-between gap-3 text-xs">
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
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
          <Sprout className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto mb-3" />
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
            className="mt-4 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Farm Input</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInputs.map(item => {
            const isSelected = selectedIds.includes(item.id);
            const isLow = item.quantity <= item.min_threshold;
            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl bg-white dark:bg-stone-900 border transition-all flex flex-col justify-between shadow-2xs ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/20'
                    : isLow
                    ? 'border-amber-400/80 dark:border-amber-700/80 bg-amber-50/15 dark:bg-amber-950/10'
                    : 'border-stone-200/90 dark:border-stone-800 hover:border-amber-300 dark:hover:border-amber-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {isBatchMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelectItem(item.id)}
                          className="mt-0.5 text-amber-600 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-stone-400" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-amber-600 dark:text-amber-400 block mb-0.5">
                          {item.category}
                        </span>
                        <h4 className="text-sm font-bold text-stone-900 dark:text-white truncate" title={item.name}>
                          {item.name}
                        </h4>
                        {item.batch_number && (
                          <span className="text-[11px] font-mono text-stone-500 block truncate">
                            Batch / Lot: {item.batch_number}
                          </span>
                        )}
                      </div>
                    </div>

                    {isLow ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-white shadow-2xs">
                        <AlertTriangle className="w-3 h-3" />
                        Low Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs">
                        <CheckCircle2 className="w-3 h-3" />
                        In Stock
                      </span>
                    )}
                  </div>

                  {/* Quantity and Safety Threshold Row */}
                  <div className="grid grid-cols-2 gap-2 py-2 my-2 border-y border-stone-100 dark:border-stone-800 text-xs">
                    <div>
                      <span className="text-[11px] text-stone-400 block">Available Quantity</span>
                      <span className="text-base font-bold font-mono text-stone-900 dark:text-stone-100">
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-400 block">Min Threshold</span>
                      <span className="font-medium text-stone-600 dark:text-stone-300">
                        {item.min_threshold} {item.unit}
                      </span>
                    </div>
                  </div>

                  {/* Extra Details */}
                  <div className="space-y-1.5 text-xs text-stone-600 dark:text-stone-400 my-2">
                    {item.active_ingredient && (
                      <div className="text-[11px] text-stone-500">
                        Active Ingredient: <strong className="text-stone-700 dark:text-stone-300">{item.active_ingredient}</strong>
                      </div>
                    )}
                    {item.target_crop_or_plot && (
                      <div className="text-[11px] text-stone-500">
                        Target Plot/Crop: <strong className="text-stone-700 dark:text-stone-300">{item.target_crop_or_plot}</strong>
                      </div>
                    )}
                    {item.expiry_date && (
                      <div className="text-[11px] flex items-center gap-1 text-stone-500">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>Expiry Date: <strong className="text-stone-700 dark:text-stone-300">{item.expiry_date}</strong></span>
                      </div>
                    )}
                    {item.supplier && (
                      <div className="text-[11px] text-stone-500">
                        Supplier: <span className="text-stone-700 dark:text-stone-300">{item.supplier}</span>
                      </div>
                    )}
                    {item.cost_per_unit && item.cost_per_unit > 0 && (
                      <div className="text-[11px] text-stone-500">
                        Cost: <strong className="font-mono text-stone-700 dark:text-stone-300">{formatCurrency(item.cost_per_unit)} / {item.unit}</strong>
                      </div>
                    )}
                    {item.notes && (
                      <p className="text-[11px] text-stone-500 italic line-clamp-2 mt-1">
                        "{item.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Actions Bottom */}
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUseInput(item)}
                      className="px-2.5 py-1 text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg transition-colors cursor-pointer"
                    >
                      Use / Issue
                    </button>
                    <button
                      type="button"
                      onClick={() => onRestockInput(item)}
                      className="px-2.5 py-1 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors cursor-pointer"
                    >
                      Restock
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {isOwnerOrManager && (
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(item)}
                        className="p-1.5 rounded-lg text-stone-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                        title="Edit Input"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {isOwnerOrManager && (
                      <button
                        type="button"
                        id={`btn-delete-input-${item.id}`}
                        onClick={() => onDeleteItem(item.id, item.name)}
                        className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        title="Delete Input"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
