import React, { useState, useMemo, useEffect } from 'react';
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
  MoreHorizontal,
  Image as ImageIcon,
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    const handleCloseMenu = () => setOpenMenuId(null);
    window.addEventListener('click', handleCloseMenu);
    return () => window.removeEventListener('click', handleCloseMenu);
  }, []);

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
          <span className="shrink-0 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            Operational
          </span>
        );
      case 'Needs Maintenance':
        return (
          <span className="shrink-0 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            Maintenance
          </span>
        );
      case 'In Repair':
        return (
          <span className="shrink-0 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
            In Repair
          </span>
        );
      case 'Decommissioned':
        return (
          <span className="shrink-0 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border bg-stone-100 text-stone-600 border-stone-200/80 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-machinery-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search equipment, serial numbers, operators..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          <select
            id="filter-machinery-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer"
          >
            <option value="All">All Categories</option>
            <option value="Farm Machinery & Vehicles">Farm Machinery &amp; Vehicles</option>
            <option value="Livestock Equipment">Livestock Equipment</option>
            <option value="Tools & Spare Parts">Tools &amp; Spare Parts</option>
            <option value="Irrigation, Water & Power">Irrigation, Water &amp; Power</option>
            <option value="Cold Storage & Kitchen">Cold Storage &amp; Kitchen</option>
            <option value="Security & Networking">Security &amp; Networking</option>
            <option value="Computers & Electronics">Computers &amp; Electronics</option>
            <option value="Other Equipment">Other Equipment</option>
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
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              {isBatchMode ? 'Cancel Selection' : 'Batch Select'}
            </button>
          )}

          <button
            type="button"
            id="btn-add-machinery"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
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
              className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
            >
              {selectedIds.length === filteredMachinery.length && filteredMachinery.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-emerald-600" />
              ) : (
                <Square className="w-4 h-4 text-emerald-600" />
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
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60">
          <Wrench className="w-10 h-10 text-emerald-600/40 dark:text-emerald-400/40 mx-auto mb-3" />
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
            className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Machine / Tool</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredMachinery.map(m => {
            const isSelected = selectedIds.includes(m.id);
            const statusHealth =
              m.status === 'Operational'
                ? { pct: 100, bar: 'bg-emerald-600' }
                : m.status === 'Needs Maintenance'
                ? { pct: 45, bar: 'bg-amber-500' }
                : m.status === 'In Repair'
                ? { pct: 20, bar: 'bg-rose-500' }
                : { pct: 0, bar: 'bg-stone-400' };

            return (
              <div
                key={m.id}
                id={`machinery-card-${m.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : m.status === 'In Repair'
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : m.status === 'Needs Maintenance'
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-emerald-200/80 dark:border-emerald-800/50'
                }`}
              >
                <div>
                  {/* Top Full-Width Photo Banner (Menu style) */}
                  <div className="w-full h-28 sm:h-32 bg-stone-100 dark:bg-stone-800/80 relative overflow-hidden flex items-center justify-center">
                    {Boolean(m.photo_url || m.image_url) ? (
                      <img
                        src={m.photo_url || m.image_url}
                        alt={m.name}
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
                    <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(m.photo_url || m.image_url) ? 'hidden' : 'flex'}`}>
                      <ImageIcon className="w-6 h-6 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <div className="absolute top-2 right-2 shadow-xs backdrop-blur-xs">
                      {getStatusBadge(m.status)}
                    </div>

                    {/* Batch checkbox */}
                    {isBatchMode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedIds.includes(m.id)) {
                            setSelectedIds(selectedIds.filter(id => id !== m.id));
                          } else {
                            setSelectedIds([...selectedIds, m.id]);
                          }
                        }}
                        className="absolute top-2 left-2 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-stone-400" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Card Body Content */}
                  <div className="p-3 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate">
                      {m.category}{m.model_or_serial ? ` • ${m.model_or_serial}` : ''}
                    </span>

                    <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate" title={m.name}>
                      {m.name}
                    </h4>

                    {/* Quantity */}
                    <div className="flex items-baseline justify-between gap-1 pt-0.5">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                          {m.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {m.quantity > 1 ? 'units' : 'unit'}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          logged
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-stone-500 font-semibold">
                        {statusHealth.pct}%
                      </span>
                    </div>

                    {/* Health meter */}
                    <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${statusHealth.bar}`}
                        style={{ width: `${statusHealth.pct}%` }}
                      />
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate">
                        <User className="w-2.5 h-2.5 text-stone-400 shrink-0" />
                        <span className="text-stone-400">Assigned:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-medium truncate max-w-[70px]">
                          {m.assigned_to || 'General'}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <Clock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                        <span className="text-stone-400">Svc:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-medium truncate max-w-[65px]">
                          {m.next_service_due || 'OK'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 truncate">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{m.storage_location || 'Main Bay'}</span>
                      {m.purchase_cost && m.purchase_cost > 0 && (
                        <span className="font-mono text-stone-400 ml-auto">{formatCurrency(m.purchase_cost)}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="p-3 pt-0 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80 mt-1">
                  <button
                    type="button"
                    onClick={() => onOpenEditModal(m)}
                    className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                  >
                    <Wrench className="w-3 h-3" />
                    <span>Manage</span>
                  </button>

                  {/* Three-dots menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      id={`btn-machinery-menu-${m.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === m.id ? null : m.id);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                      title="More options"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>

                    {openMenuId === m.id && (
                      <div
                        className="absolute right-0 bottom-full mb-1 w-28 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isOwnerOrManager && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onOpenEditModal(m);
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
                              onDeleteItem(m.id, m.name);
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
