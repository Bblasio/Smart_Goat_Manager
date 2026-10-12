import React, { useState, useMemo } from 'react';
import {
  Truck,
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  Trash2,
  ArrowDownRight,
  ArrowUpRight,
  CheckSquare,
  Square,
  FileText,
  User,
  Filter,
} from 'lucide-react';
import { StockMovementRecord, StockMovementType } from '../../types';

interface StockMovementsTabProps {
  stockMovements: StockMovementRecord[];
  onOpenAddMovementModal: () => void;
  onDeleteMovement: (id: string, name: string) => void;
  onBulkDelete: (ids: string[]) => void;
  isOwnerOrManager: boolean;
}

export const StockMovementsTab: React.FC<StockMovementsTabProps> = ({
  stockMovements,
  onOpenAddMovementModal,
  onDeleteMovement,
  onBulkDelete,
  isOwnerOrManager,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Batch selection state
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filteredMovements = useMemo(() => {
    return stockMovements
      .filter(m => {
        const matchesSearch =
          m.item_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (m.batch_number && m.batch_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (m.reference_no && m.reference_no.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (m.handled_by && m.handled_by.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (m.notes && m.notes.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesType = selectedType === 'All' || m.movement_type === selectedType;
        const matchesCategory = selectedCategory === 'All' || m.inventory_category === selectedCategory;

        return matchesSearch && matchesType && matchesCategory;
      })
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [stockMovements, searchQuery, selectedType, selectedCategory]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredMovements.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredMovements.map(m => m.id));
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

  const getTypeBadge = (type: StockMovementType) => {
    switch (type) {
      case 'Purchase':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white shadow-2xs">
            <ArrowDownRight className="w-3 h-3" />
            Purchase
          </span>
        );
      case 'Stock Received':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs">
            <CheckCircle2 className="w-3 h-3" />
            Received
          </span>
        );
      case 'Issue':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-600 text-white shadow-2xs">
            <ArrowUpRight className="w-3 h-3" />
            Issue
          </span>
        );
      case 'Consumption':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-white shadow-2xs">
            <ArrowUpRight className="w-3 h-3" />
            Consumption
          </span>
        );
      case 'Adjustment':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-600 text-white shadow-2xs">
            Adjustment
          </span>
        );
      case 'Transfer':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-600 text-white shadow-2xs">
            Transfer
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Search, Filter & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200/90 dark:border-stone-800 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-movements-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search item, invoice #, batch, staff..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>

          <select
            id="filter-movement-type"
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer"
          >
            <option value="All">All Movement Types</option>
            <option value="Purchase">Purchases</option>
            <option value="Stock Received">Stock Received</option>
            <option value="Issue">Issues</option>
            <option value="Consumption">Consumption</option>
            <option value="Adjustment">Adjustments</option>
            <option value="Transfer">Transfers</option>
          </select>

          <select
            id="filter-movement-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer hidden md:block"
          >
            <option value="All">All Categories</option>
            <option value="Feeds & Supplements">Feeds &amp; Supplements</option>
            <option value="Machinery & Equipment">Machinery &amp; Equipment</option>
            <option value="Farm Inputs">Farm Inputs</option>
            <option value="Fodder">Fodder</option>
            <option value="Medications">Medications</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isOwnerOrManager && (
            <button
              type="button"
              id="btn-toggle-movements-batch"
              onClick={() => {
                setIsBatchMode(!isBatchMode);
                setSelectedIds([]);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                isBatchMode
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-200'
              }`}
            >
              {isBatchMode ? 'Cancel Selection' : 'Batch Select'}
            </button>
          )}

          <button
            type="button"
            id="btn-add-movement"
            onClick={onOpenAddMovementModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Record Movement</span>
          </button>
        </div>
      </div>

      {/* Batch Actions Bar (when batch mode active) */}
      {isBatchMode && (
        <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-200 cursor-pointer"
            >
              {selectedIds.length === filteredMovements.length && filteredMovements.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-purple-600" />
              ) : (
                <Square className="w-4 h-4 text-purple-600" />
              )}
              <span>
                {selectedIds.length === filteredMovements.length && filteredMovements.length > 0
                  ? 'Deselect All'
                  : 'Select All'}
              </span>
            </button>
            <span className="text-stone-500">
              {selectedIds.length} of {filteredMovements.length} log entry/entries selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-confirm-movements-batch-delete"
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

      {/* Movements Table */}
      {filteredMovements.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
          <Truck className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
            No Stock Movements Logged
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
            {searchQuery || selectedType !== 'All'
              ? 'No movements matched your current filter criteria.'
              : 'Log purchases, feed issues, input consumption, or warehouse transfers to maintain an audit trail.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddMovementModal}
            className="mt-4 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record First Movement</span>
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 dark:bg-stone-800/60 border-b border-stone-200/80 dark:border-stone-700/60 text-stone-600 dark:text-stone-400 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  {isBatchMode && <th className="py-3 px-3 w-10 text-center">Select</th>}
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Item &amp; Category</th>
                  <th className="py-3 px-3">Movement Type</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-3">Ref / Invoice</th>
                  <th className="py-3 px-4">From &rarr; To Location</th>
                  <th className="py-3 px-3">Handled By</th>
                  {isOwnerOrManager && <th className="py-3 px-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                {filteredMovements.map(m => {
                  const isSelected = selectedIds.includes(m.id);
                  return (
                    <tr
                      key={m.id}
                      className={`hover:bg-stone-50/70 dark:hover:bg-stone-800/40 transition-colors ${
                        isSelected ? 'bg-purple-50/40 dark:bg-purple-950/20' : ''
                      }`}
                    >
                      {isBatchMode && (
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSelectItem(m.id)}
                            className="text-purple-600 cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4 text-stone-400" />
                            )}
                          </button>
                        </td>
                      )}
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-stone-600 dark:text-stone-400">
                        {m.date}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-stone-900 dark:text-white block">
                          {m.item_name}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {m.inventory_category} {m.batch_number ? `• Batch: ${m.batch_number}` : ''}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {getTypeBadge(m.movement_type)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-stone-900 dark:text-white">
                          {m.movement_type === 'Purchase' || m.movement_type === 'Stock Received' ? '+' : '-'}
                          {m.quantity} {m.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-stone-500">
                        {m.reference_no || '—'}
                      </td>
                      <td className="py-3 px-4 text-stone-600 dark:text-stone-400">
                        {m.from_location && m.to_location ? (
                          <span>{m.from_location} &rarr; {m.to_location}</span>
                        ) : m.to_location ? (
                          <span>Dest: {m.to_location}</span>
                        ) : m.from_location ? (
                          <span>From: {m.from_location}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-stone-600 dark:text-stone-400">
                        {m.handled_by || 'Staff'}
                      </td>
                      {isOwnerOrManager && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onDeleteMovement(m.id, m.item_name)}
                            className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Delete Movement Entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
