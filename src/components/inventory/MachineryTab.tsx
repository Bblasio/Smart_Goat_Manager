import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit2,
  ShieldAlert,
  Calendar,
  Layers,
  MapPin,
  User,
  Filter,
  CheckSquare,
  Square,
} from 'lucide-react';
import { MachineryRecord, MachineryCategory, MachineryStatus } from '../../types';
import { useUnits } from '../../context/UnitsContext';

interface MachineryTabProps {
  machinery: MachineryRecord[];
  onOpenAddModal: () => void;
  onOpenEditModal: (item: MachineryRecord) => void;
  onDeleteItem: (id: string, name: string) => void;
  onBulkDelete: (ids: string[]) => void;
  isOwnerOrManager: boolean;
}

export const MachineryTab: React.FC<MachineryTabProps> = ({
  machinery,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteItem,
  onBulkDelete,
  isOwnerOrManager,
}) => {
  const { formatCurrency } = useUnits();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Batch selection state
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filteredMachinery = useMemo(() => {
    return machinery.filter(m => {
      const matchesSearch =
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.model_or_serial && m.model_or_serial.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.assigned_to && m.assigned_to.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.storage_location && m.storage_location.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory = selectedCategory === 'All' || m.category === selectedCategory;
      const matchesStatus = selectedStatus === 'All' || m.status === selectedStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [machinery, searchQuery, selectedCategory, selectedStatus]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredMachinery.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredMachinery.map(m => m.id));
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

  const getStatusBadge = (status: MachineryStatus) => {
    switch (status) {
      case 'Operational':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs">
            <CheckCircle2 className="w-3 h-3" />
            Operational
          </span>
        );
      case 'Needs Maintenance':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-white shadow-2xs">
            <AlertTriangle className="w-3 h-3" />
            Maintenance Due
          </span>
        );
      case 'In Repair':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-600 text-white shadow-2xs">
            <ShieldAlert className="w-3 h-3" />
            In Repair
          </span>
        );
      case 'Decommissioned':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-600 text-white shadow-2xs">
            Decommissioned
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
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-machinery-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search equipment, serial numbers, operators..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <select
            id="filter-machinery-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer"
          >
            <option value="All">All Categories</option>
            <option value="Tractor & Vehicle">Tractors &amp; Vehicles</option>
            <option value="Chaff Cutter & Grinder">Chaff Cutters &amp; Grinders</option>
            <option value="Milking Equipment">Milking Equipment</option>
            <option value="Hand Tools">Hand Tools</option>
            <option value="Spare Parts">Spare Parts</option>
            <option value="Irrigation & Pumping">Irrigation &amp; Pumping</option>
            <option value="Other Machinery">Other Equipment</option>
          </select>

          <select
            id="filter-machinery-status"
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer hidden md:block"
          >
            <option value="All">All Statuses</option>
            <option value="Operational">Operational</option>
            <option value="Needs Maintenance">Needs Maintenance</option>
            <option value="In Repair">In Repair</option>
            <option value="Decommissioned">Decommissioned</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isOwnerOrManager && (
            <button
              type="button"
              id="btn-toggle-machinery-batch"
              onClick={() => {
                setIsBatchMode(!isBatchMode);
                setSelectedIds([]);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                isBatchMode
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-200'
              }`}
            >
              {isBatchMode ? 'Cancel Selection' : 'Batch Select'}
            </button>
          )}

          <button
            type="button"
            id="btn-add-machinery"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Machinery &amp; Parts</span>
          </button>
        </div>
      </div>

      {/* Batch Actions Bar (when batch mode active) */}
      {isBatchMode && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 font-bold text-blue-700 dark:text-blue-300 cursor-pointer"
            >
              {selectedIds.length === filteredMachinery.length && filteredMachinery.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-blue-600" />
              ) : (
                <Square className="w-4 h-4 text-blue-600" />
              )}
              <span>
                {selectedIds.length === filteredMachinery.length && filteredMachinery.length > 0
                  ? 'Deselect All'
                  : 'Select All'}
              </span>
            </button>
            <span className="text-stone-500">
              {selectedIds.length} of {filteredMachinery.length} equipment item(s) selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-confirm-machinery-batch-delete"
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

      {/* Machinery Cards Grid */}
      {filteredMachinery.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
          <Wrench className="w-10 h-10 text-stone-300 dark:text-stone-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
            No Machinery &amp; Equipment Found
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
            {searchQuery || selectedCategory !== 'All'
              ? 'Try adjusting your search criteria or category filter.'
              : 'Add tractors, chaff cutters, milking equipment, hand tools, or spare parts to start tracking.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Machine / Tool</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMachinery.map(m => {
            const isSelected = selectedIds.includes(m.id);
            return (
              <div
                key={m.id}
                className={`p-5 rounded-2xl bg-white dark:bg-stone-900 border transition-all flex flex-col justify-between shadow-2xs ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-stone-200/90 dark:border-stone-800 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {isBatchMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelectItem(m.id)}
                          className="mt-0.5 text-blue-600 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-stone-400" />
                          )}
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 block mb-0.5">
                          {m.category}
                        </span>
                        <h4 className="text-sm font-bold text-stone-900 dark:text-white truncate" title={m.name}>
                          {m.name}
                        </h4>
                        {m.model_or_serial && (
                          <span className="text-[11px] font-mono text-stone-500 block truncate">
                            SN / Model: {m.model_or_serial}
                          </span>
                        )}
                      </div>
                    </div>
                    {getStatusBadge(m.status)}
                  </div>

                  {/* Quantity & Location Row */}
                  <div className="grid grid-cols-2 gap-2 py-2 my-2 border-y border-stone-100 dark:border-stone-800 text-xs">
                    <div>
                      <span className="text-[11px] text-stone-400 block">Quantity</span>
                      <span className="font-bold font-mono text-stone-800 dark:text-stone-200">
                        {m.quantity} unit{m.quantity > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-400 block">Storage Location</span>
                      <span className="font-medium text-stone-700 dark:text-stone-300 truncate block">
                        {m.storage_location || 'Main Bay'}
                      </span>
                    </div>
                  </div>

                  {/* Maintenance and Operator Details */}
                  <div className="space-y-1.5 text-xs text-stone-600 dark:text-stone-400 my-2">
                    {m.assigned_to && (
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="truncate">Assigned: <strong className="text-stone-800 dark:text-stone-200">{m.assigned_to}</strong></span>
                      </div>
                    )}
                    {m.next_service_due && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>Next Service Due: <strong className="text-stone-800 dark:text-stone-200">{m.next_service_due}</strong></span>
                      </div>
                    )}
                    {m.purchase_cost && m.purchase_cost > 0 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-stone-400">Capital Cost:</span>
                        <span className="font-mono font-bold text-stone-800 dark:text-stone-200">
                          {formatCurrency(m.purchase_cost)}
                        </span>
                      </div>
                    )}
                    {m.batch_number && (
                      <div className="text-[11px] text-stone-400">
                        Batch / Asset Tag: <strong className="text-stone-600 dark:text-stone-300 font-mono">{m.batch_number}</strong>
                      </div>
                    )}
                    {m.notes && (
                      <p className="text-[11px] text-stone-500 italic line-clamp-2 mt-1">
                        "{m.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Actions Bottom */}
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2">
                  {isOwnerOrManager && (
                    <button
                      type="button"
                      onClick={() => onOpenEditModal(m)}
                      className="p-1.5 rounded-lg text-stone-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                      title="Edit Equipment Details"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
                  {isOwnerOrManager && (
                    <button
                      type="button"
                      id={`btn-delete-machinery-${m.id}`}
                      onClick={() => onDeleteItem(m.id, m.name)}
                      className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Delete Equipment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
