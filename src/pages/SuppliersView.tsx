import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  PhoneCall,
  Copy,
  Check,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { SupplierRecord, SupplierCategory, AppView } from '../types';
import { ButtonLoader } from '../components/loaders';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';

interface SuppliersViewProps {
  onNavigate?: (view: AppView, subTab?: string) => void;
}

const SUPPLIER_CATEGORIES: SupplierCategory[] = [
  'Feeds & Nutrition',
  'Farm Inputs & Seeds',
  'Veterinary & Medicine',
  'Machinery & Hardware',
  'General Supplies',
];

export const SuppliersView: React.FC<SuppliersViewProps> = ({ onNavigate }) => {
  const { suppliers, addSupplier, updateSupplier, deleteSupplier, activeRole, farmName, user } = useFarm();
  const isOwner = activeRole === 'Owner';

  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRecord | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<SupplierCategory>('Feeds & Nutrition');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formStatus, setFormStatus] = useState<'Active' | 'Preferred' | 'Inactive'>('Active');
  const [formNotes, setFormNotes] = useState('');

  // Copy phone state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSubmittingSupplier, setIsSubmittingSupplier] = useState(false);

  // Filtered suppliers (strictly from user data / RTDB)
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(s => {
      if (selectedCategory !== 'All' && s.category !== selectedCategory) {
        return false;
      }
      if (selectedStatus !== 'All' && s.status !== selectedStatus) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesPhone = (s.phone || '').toLowerCase().includes(q);
        const matchesLocation = (s.location || '').toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesLocation) return false;
      }
      return true;
    });
  }, [suppliers, selectedCategory, selectedStatus, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setFormName('');
    setFormCategory('Feeds & Nutrition');
    setFormPhone('');
    setFormEmail('');
    setFormLocation('');
    setFormStatus('Active');
    setFormNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (supplier: SupplierRecord) => {
    setEditingSupplier(supplier);
    setFormName(supplier.name);
    setFormCategory(supplier.category);
    setFormPhone(supplier.phone || '');
    setFormEmail(supplier.email || '');
    setFormLocation(supplier.location || '');
    setFormStatus(supplier.status);
    setFormNotes(supplier.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast('Supplier name is required.', 'error');
      return;
    }

    setIsSubmittingSupplier(true);
    try {
      if (editingSupplier) {
        await runWithLoading(
          () =>
            updateSupplier(editingSupplier.id, {
              name: formName.trim(),
              category: formCategory,
              phone: formPhone.trim() || undefined,
              email: formEmail.trim() || undefined,
              location: formLocation.trim() || undefined,
              status: formStatus,
              notes: formNotes.trim() || undefined,
            }),
          `Updating ${formName}...`,
          'Syncing supplier record with database'
        );
        showToast(`Supplier "${formName}" updated successfully.`, 'success');
      } else {
        await runWithLoading(
          () =>
            addSupplier({
              name: formName.trim(),
              category: formCategory,
              phone: formPhone.trim() || undefined,
              email: formEmail.trim() || undefined,
              location: formLocation.trim() || undefined,
              status: formStatus,
              notes: formNotes.trim() || undefined,
            }),
          `Adding ${formName}...`,
          'Saving supplier to database'
        );
        showToast(`Supplier "${formName}" added successfully.`, 'success');
      }
      setIsModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save supplier.', 'error');
    } finally {
      setIsSubmittingSupplier(false);
    }
  };

  const handleDeleteSupplier = (supplier: SupplierRecord) => {
    confirmDelete({
      title: 'Delete Supplier?',
      itemName: supplier.name,
      message: `Are you sure you want to delete ${supplier.name}? This will remove the vendor from your directory.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await runWithLoading(
            () => deleteSupplier(supplier.id),
            `Deleting ${supplier.name}...`,
            'Removing vendor from database'
          );
          showToast(`Deleted supplier: ${supplier.name}`, 'info');
        } catch (err: any) {
          showToast(err?.message || 'Failed to delete supplier.', 'error');
        }
      },
    });
  };

  const handleCopyPhone = (id: string, phone: string) => {
    navigator.clipboard.writeText(phone);
    setCopiedId(id);
    showToast(`Copied ${phone} to clipboard`, 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white dark:border-stone-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight">
            Suppliers
          </h1>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {isOwner && (
            <OwnerExportMenu
              onExportPDF={async () => {
                const list = filteredSuppliers;
                if (list.length === 0) {
                  showToast('No suppliers match current filters to export.', 'info');
                  return;
                }
                const ok = await exportBrandedSectionPDF({
                  title: 'SUPPLIERS DIRECTORY',
                  subtitle: `${list.length} supplier(s)`,
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'suppliers_directory',
                  sections: [
                    {
                      headers: ['NO', 'SUPPLIER NAME', 'CATEGORY', 'PHONE', 'EMAIL', 'LOCATION', 'STATUS', 'NOTES'],
                      rows: list.map((s, i) => [
                        i + 1,
                        s.name,
                        s.category,
                        s.phone || '—',
                        s.email || '—',
                        s.location || '—',
                        s.status,
                        s.notes || '—',
                      ]),
                      statusColumnIndexes: [6],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} suppliers to PDF.`, 'success');
              }}
              onExportExcel={async () => {
                const list = filteredSuppliers;
                if (list.length === 0) {
                  showToast('No suppliers match current filters to export.', 'info');
                  return;
                }
                const ok = await downloadBrandedExcel({
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  filename: 'suppliers_directory',
                  sheets: [
                    {
                      sheetName: 'Suppliers',
                      title: 'Suppliers Directory',
                      subtitle: `Category: ${selectedCategory} | Status: ${selectedStatus} | Count: ${list.length}`,
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Supplier Name', width: 26, align: 'left', bold: true },
                        { header: 'Category', width: 22, align: 'left' },
                        { header: 'Phone', width: 16, align: 'left' },
                        { header: 'Email', width: 24, align: 'left' },
                        { header: 'Location', width: 20, align: 'left' },
                        { header: 'Status', width: 14, align: 'center', statusStyled: true },
                        { header: 'Notes', width: 30, align: 'left' },
                      ],
                      rows: list.map((s, i) => [
                        i + 1,
                        s.name,
                        s.category,
                        s.phone || '—',
                        s.email || '—',
                        s.location || '—',
                        s.status,
                        s.notes || '—',
                      ]),
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} suppliers to Excel (.xlsx).`, 'success');
              }}
            />
          )}
          <button
            type="button"
            id="btn-add-supplier-main"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Supplier</span>
          </button>
        </div>
      </div>

      {/* 2. Search & Category Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-white dark:border-stone-800 shadow-2xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search suppliers by name, phone, location..."
            className="w-full pl-9.5 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-stone-400 transition-colors"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold focus:outline-stone-400"
          >
            <option value="All">All Categories</option>
            {SUPPLIER_CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold focus:outline-stone-400"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Preferred">Preferred</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* 3. Suppliers Content: Empty State vs Table */}
      {suppliers.length === 0 ? (
        /* Brand new empty database state */
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-2xs">
            <Building2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-stone-900 dark:text-white">
              No suppliers added yet
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              Click below to add a supplier.
            </p>
          </div>
          <button
            type="button"
            id="btn-add-first-supplier"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Supplier</span>
          </button>
        </div>
      ) : filteredSuppliers.length === 0 ? (
        /* Filter/search yielded no results */
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs space-y-3">
          <Search className="w-8 h-8 text-stone-400 mx-auto" />
          <h4 className="text-sm font-bold text-stone-900 dark:text-white">
            No suppliers match your search &ldquo;{searchQuery}&rdquo;
          </h4>
          <p className="text-xs text-stone-500">
            Try clearing your search query or changing the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setSelectedStatus('All');
            }}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Mobile View (< 768px): Responsive Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredSuppliers.map((supplier, idx) => (
              <div
                key={`mobile-sup-${supplier.id || idx}`}
                className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                      {supplier.name}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-white dark:border-stone-800">
                        {supplier.category}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold shrink-0 ${
                      supplier.status === 'Preferred'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : supplier.status === 'Active'
                        ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                        : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                    }`}
                  >
                    {supplier.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div>
                    <span className="text-[10px] uppercase text-stone-400 block">Phone</span>
                    {supplier.phone ? (
                      <a
                        href={`tel:${supplier.phone}`}
                        className="font-mono text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                      >
                        {supplier.phone}
                      </a>
                    ) : (
                      <span className="text-stone-400">—</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-stone-400 block">Location</span>
                    <span className="text-stone-700 dark:text-stone-300 truncate block">
                      {supplier.location || '—'}
                    </span>
                  </div>
                </div>

                {supplier.email && (
                  <div className="text-xs text-stone-600 dark:text-stone-400 truncate">
                    {supplier.email}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(supplier)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSupplier(supplier)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/80 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Suppliers Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-280px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Supplier
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Category
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Phone
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Email
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Location
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3.5 py-3 bg-[#0F6E56] text-white font-bold text-right whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A] divide-stone-200/50 dark:divide-stone-800/80">
                {filteredSuppliers.map((supplier, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={supplier.id}
                      className={`transition-colors ${
                        isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                      } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                    >
                      <td className="px-3.5 py-3 align-middle">
                        <div className="font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                          {supplier.name}
                        </div>
                        {supplier.notes && (
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate max-w-[220px]" title={supplier.notes}>
                            {supplier.notes}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold bg-emerald-50/80 text-black dark:bg-emerald-950/50 dark:text-white border border-white dark:border-stone-800">
                          {supplier.category}
                        </span>
                      </td>

                      <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                        {supplier.phone ? (
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={`tel:${supplier.phone}`}
                              className="font-mono tabular-nums text-xs text-black dark:text-white font-bold hover:underline inline-flex items-center gap-1"
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span>{supplier.phone}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyPhone(supplier.id, supplier.phone!)}
                              className="p-1 rounded text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                              title="Copy phone"
                            >
                              {copiedId === supplier.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 align-middle text-xs whitespace-nowrap">
                        {supplier.email ? (
                          <a
                            href={`mailto:${supplier.email}`}
                            className="text-stone-700 dark:text-stone-300 hover:text-black dark:hover:text-white hover:underline truncate max-w-[180px] inline-block align-middle"
                          >
                            {supplier.email}
                          </a>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 align-middle text-xs text-stone-800 dark:text-stone-200 whitespace-nowrap">
                        {supplier.location || '—'}
                      </td>

                      <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold ${
                            supplier.status === 'Preferred'
                              ? 'bg-emerald-100 text-black dark:bg-emerald-950 dark:text-white'
                              : supplier.status === 'Active'
                              ? 'bg-teal-100 text-black dark:bg-teal-950 dark:text-white'
                              : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {supplier.status}
                        </span>
                      </td>

                      <td className="px-3.5 py-3 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(supplier)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 hover:text-black dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                            title="Edit supplier"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSupplier(supplier)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors cursor-pointer"
                              title="Delete supplier"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* 4. ADD / EDIT SUPPLIER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white dark:border-stone-800 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                    {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Vendor details will be saved to database and available in inventory modules.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3.5">
              {/* Supplier Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Supplier / Company Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Unga Farm Care, Kenya Seed Company, Local Siaya Agrovet"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-semibold focus:outline-stone-400"
                />
              </div>

              {/* Category & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Supplies Category *
                  </label>
                  <select
                    value={formCategory}
                    onChange={e => setFormCategory(e.target.value as SupplierCategory)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-medium focus:outline-stone-400"
                  >
                    {SUPPLIER_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-semibold focus:outline-stone-400"
                  >
                    <option value="Active">Active</option>
                    <option value="Preferred">Preferred Partner</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. +254 700 123 456"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. orders@supplier.co.ke"
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-stone-400"
                  />
                </div>
              </div>

              {/* Location */}
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Location / Town / Depot
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kisumu Depot / Bondo Outlet"
                  value={formLocation}
                  onChange={e => setFormLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-stone-400"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Notes &amp; Supplies Offered
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Primary supplier of dairy meal, salt licks, and certified pasture seeds."
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-stone-400"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmittingSupplier}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl disabled:opacity-50"
                >
                  Cancel
                </button>
                <ButtonLoader
                  type="submit"
                  isLoading={isSubmittingSupplier}
                  loadingText={editingSupplier ? 'Updating...' : 'Saving...'}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
                >
                  {editingSupplier ? 'Update Supplier' : 'Save Supplier'}
                </ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
