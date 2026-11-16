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
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { exportBrandedSectionPDF } from '../../utils/pdfExport';
import { downloadBrandedExcel } from '../../utils/excelExport';
import { OwnerExportMenu } from '../OwnerExportMenu';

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
  const { currency, formatCurrency } = useUnits();
  const { user, farmName } = useFarm();
  const { showToast } = useToast();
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
          <span className="shrink-0 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border bg-emerald-50 text-emerald-700 border-white dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-stone-800">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-white dark:border-stone-800 shadow-2xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="search-machinery-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search equipment, serial numbers, operators..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 focus:border-stone-400"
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

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <OwnerExportMenu
            compact
            onExportPDF={async () => {
              if (filteredMachinery.length === 0) {
                showToast('No machinery records match the current filter.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const totalCost = filteredMachinery.reduce((s, m) => s + (Number(m.purchase_cost) || 0), 0);
              const operationalCount = filteredMachinery.filter(m => m.status === 'Operational').length;
              const ok = await exportBrandedSectionPDF({
                title: 'MACHINERY & EQUIPMENT',
                subtitle: `${filteredMachinery.length} asset record(s)`,
                orientation: 'landscape',
                farmName: resolvedFarmName,
                userEmail: user?.email || 'farmlula7@gmail.com',
                farmLocation: user?.location || 'Sidindi, Kenya',
                farmLogo: user?.logo_url,
                filename: 'machinery_equipment_registry',
                kpis: [
                  { label: 'Total Assets', value: String(filteredMachinery.length) },
                  { label: 'Operational', value: String(operationalCount) },
                  { label: 'Needs Attention', value: String(filteredMachinery.length - operationalCount) },
                  { label: 'Total Capital Cost', value: `${currency} ${totalCost.toLocaleString()}` },
                ],
                sections: [
                  {
                    headers: ['NO', 'EQUIPMENT NAME', 'CATEGORY', 'SERIAL / MODEL', 'QTY', 'STATUS', 'LOCATION', 'ASSIGNED TO', `COST (${currency})`],
                    rows: filteredMachinery.map((m, idx) => [
                      idx + 1,
                      m.name,
                      m.category,
                      m.model_or_serial || '—',
                      m.quantity,
                      m.status,
                      m.storage_location || '—',
                      m.assigned_to || '—',
                      Number(m.purchase_cost || 0).toLocaleString(),
                    ]),
                    statusColumnIndexes: [5],
                    rightAlignColumnIndexes: [4, 8],
                    totalsRow: [
                      { content: 'TOTAL CAPITAL VALUE', colSpan: 8, styles: { halign: 'right', fontStyle: 'bold' } },
                      { content: `${currency} ${totalCost.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                    ],
                  },
                ],
              });
              if (ok) showToast(`Exported ${filteredMachinery.length} machinery records to PDF.`, 'success');
            }}
            onExportExcel={async () => {
              if (filteredMachinery.length === 0) {
                showToast('No machinery records match the current filter.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const totalCost = filteredMachinery.reduce((s, m) => s + (Number(m.purchase_cost) || 0), 0);
              const ok = await downloadBrandedExcel({
                farmName: resolvedFarmName,
                filename: 'machinery_equipment_registry',
                sheets: [
                  {
                    sheetName: 'Machinery Registry',
                    title: 'Machinery & Equipment Registry',
                    columns: [
                      { header: 'No', width: 7, align: 'center' },
                      { header: 'Equipment Name', width: 26, align: 'left', bold: true },
                      { header: 'Category', width: 24, align: 'left' },
                      { header: 'Serial / Model', width: 18, align: 'left' },
                      { header: 'Qty', width: 9, align: 'right' },
                      { header: 'Status', width: 18, align: 'left', statusStyled: true },
                      { header: 'Storage Location', width: 20, align: 'left' },
                      { header: 'Assigned To', width: 18, align: 'left' },
                      { header: `Purchase Cost (${currency})`, width: 20, align: 'right', numFmt: '#,##0', bold: true },
                    ],
                    rows: filteredMachinery.map((m, idx) => [
                      idx + 1,
                      m.name,
                      m.category,
                      m.model_or_serial || '—',
                      Number(m.quantity) || 0,
                      m.status,
                      m.storage_location || '—',
                      m.assigned_to || '—',
                      Number(m.purchase_cost || 0),
                    ]),
                    totalsRow: [
                      { colIndex: 1, colEndIndex: 8, value: 'TOTAL CAPITAL VALUE', align: 'right' },
                      { colIndex: 9, value: totalCost, align: 'right', numFmt: '#,##0' },
                    ],
                  },
                ],
              });
              if (ok) showToast(`Exported ${filteredMachinery.length} machinery records to Excel (.xlsx).`, 'success');
            }}
          />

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
                  ? 'bg-emerald-600 text-white border-transparent shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700'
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
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-white dark:border-stone-800 flex items-center justify-between gap-3 text-xs">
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
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800">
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

            return (
              <div
                key={m.id}
                id={`machinery-card-${m.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-white ring-2 ring-stone-400/20'
                    : m.status === 'In Repair'
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : m.status === 'Needs Maintenance'
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-white dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Product Image Stage */}
                  <div className="w-full h-28 sm:h-32 bg-stone-50/90 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-stone-100 dark:border-stone-800/70 group">
                    {Boolean(m.photo_url || m.image_url) ? (
                      <img
                        src={m.photo_url || m.image_url}
                        alt={m.name}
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
                    <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(m.photo_url || m.image_url) ? 'hidden' : 'flex'}`}>
                      <ImageIcon className="w-5 h-5 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <div className="absolute top-2 right-2 z-10 shadow-xs backdrop-blur-xs">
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
                        className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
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
                  <div className="px-2.5 pt-2 pb-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate leading-tight">
                      {m.category}{m.model_or_serial ? ` • ${m.model_or_serial}` : ''}
                    </span>

                    <h4 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug" title={m.name}>
                      {m.name}
                    </h4>

                    {/* Prominent Stock Quantity & Availability */}
                    <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
                      <div className="flex items-baseline gap-1 min-w-0">
                        <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                          {m.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {m.quantity > 1 ? 'units' : 'unit'}
                        </span>
                        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                          logged
                        </span>
                      </div>
                      {m.purchase_cost && m.purchase_cost > 0 && (
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-stone-600 dark:text-stone-300 shrink-0">
                          {formatCurrency(m.purchase_cost)}
                        </span>
                      )}
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate min-w-0">
                        <User className="w-3 h-3 text-stone-400 shrink-0" />
                        <strong className="text-stone-800 dark:text-stone-200 font-medium truncate">
                          {m.assigned_to || 'General'}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1 truncate shrink-0">
                        <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                        <span className="text-stone-500 dark:text-stone-400">Svc:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-medium truncate max-w-[70px]">
                          {m.next_service_due || 'OK'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{m.storage_location || 'Main Bay'}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80">
                  <button
                    type="button"
                    onClick={() => onOpenEditModal(m)}
                    className="flex-1 py-1 px-2 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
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
