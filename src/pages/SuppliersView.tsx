import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Filter,
  Phone,
  Mail,
  MapPin,
  Edit2,
  Trash2,
  X,
  CreditCard,
  FileText,
  CheckCircle2,
  PhoneCall,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { SupplierRecord, SupplierCategory, AppView } from '../types';
import { ButtonLoader } from '../components/loaders';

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
  const { suppliers, addSupplier, updateSupplier, deleteSupplier, activeRole } = useFarm();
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
  const [formContact, setFormContact] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formPaymentTerms, setFormPaymentTerms] = useState('M-Pesa / Cash');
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
        const matchesContact = (s.contact_person || '').toLowerCase().includes(q);
        const matchesPhone = (s.phone || '').toLowerCase().includes(q);
        const matchesLocation = (s.location || '').toLowerCase().includes(q);
        if (!matchesName && !matchesContact && !matchesPhone && !matchesLocation) return false;
      }
      return true;
    });
  }, [suppliers, selectedCategory, selectedStatus, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setFormName('');
    setFormCategory('Feeds & Nutrition');
    setFormContact('');
    setFormPhone('');
    setFormEmail('');
    setFormLocation('');
    setFormPaymentTerms('M-Pesa / Cash');
    setFormStatus('Active');
    setFormNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (supplier: SupplierRecord) => {
    setEditingSupplier(supplier);
    setFormName(supplier.name);
    setFormCategory(supplier.category);
    setFormContact(supplier.contact_person || '');
    setFormPhone(supplier.phone || '');
    setFormEmail(supplier.email || '');
    setFormLocation(supplier.location || '');
    setFormPaymentTerms(supplier.payment_terms || 'M-Pesa / Cash');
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
              contact_person: formContact.trim() || undefined,
              phone: formPhone.trim() || undefined,
              email: formEmail.trim() || undefined,
              location: formLocation.trim() || undefined,
              payment_terms: formPaymentTerms.trim() || undefined,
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
              contact_person: formContact.trim() || undefined,
              phone: formPhone.trim() || undefined,
              email: formEmail.trim() || undefined,
              location: formLocation.trim() || undefined,
              payment_terms: formPaymentTerms.trim() || undefined,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-emerald-200/80 dark:border-emerald-800/60">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight">
            Suppliers
          </h1>
        </div>

        {/* Primary Action Button */}
        <div>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#131F1A] p-4 rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search suppliers by name, contact, phone, location..."
            className="w-full pl-9.5 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-emerald-500 transition-colors"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold focus:outline-emerald-500"
          >
            <option value="All">All Categories</option>
            {SUPPLIER_CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold focus:outline-emerald-500"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Preferred">Preferred</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* 3. Suppliers Content: Empty State vs Cards Grid */}
      {suppliers.length === 0 ? (
        /* Brand new empty database state */
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs space-y-4">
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
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs space-y-3">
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
        /* Supplier Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map(supplier => (
            <div
              key={supplier.id}
              className="p-5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all flex flex-col justify-between"
            >
              <div>
                {/* Header: Category & Status */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">
                    {supplier.category}
                  </span>

                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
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

                {/* Supplier Name */}
                <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
                  {supplier.name}
                </h3>

                {/* Details List */}
                <div className="space-y-2 my-3 text-xs text-stone-600 dark:text-stone-400 border-y border-stone-100 dark:border-stone-800/80 py-3">
                  {supplier.contact_person && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Contact Person:</span>
                      <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                        {supplier.contact_person}
                      </span>
                    </div>
                  )}

                  {supplier.phone && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Phone:</span>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${supplier.phone}`}
                          className="font-mono text-emerald-600 dark:text-emerald-400 font-bold hover:underline inline-flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>{supplier.phone}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(supplier.id, supplier.phone!)}
                          className="p-1 rounded text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                          title="Copy phone"
                        >
                          {copiedId === supplier.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {supplier.email && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Email:</span>
                      <a
                        href={`mailto:${supplier.email}`}
                        className="text-stone-700 dark:text-stone-300 hover:text-emerald-600 truncate max-w-[180px]"
                      >
                        {supplier.email}
                      </a>
                    </div>
                  )}

                  {supplier.location && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Location:</span>
                      <span className="truncate max-w-[180px] text-stone-800 dark:text-stone-200">
                        {supplier.location}
                      </span>
                    </div>
                  )}

                  {supplier.payment_terms && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400">Payment Terms:</span>
                      <span className="font-medium text-stone-800 dark:text-stone-200">
                        {supplier.payment_terms}
                      </span>
                    </div>
                  )}
                </div>

                {/* Notes if provided */}
                {supplier.notes && (
                  <p className="text-[11px] text-stone-500 italic line-clamp-2 mb-2">
                    &ldquo;{supplier.notes}&rdquo;
                  </p>
                )}
              </div>

              {/* Bottom Actions: Edit & Delete */}
              <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-400 font-mono">
                  ID: {supplier.id.slice(0, 10)}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(supplier)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSupplier(supplier)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. ADD / EDIT SUPPLIER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-emerald-200/90 dark:border-emerald-800/60 space-y-4 my-8">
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
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-semibold focus:outline-emerald-500"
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
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-medium focus:outline-emerald-500"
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
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-semibold focus:outline-emerald-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Preferred">Preferred Partner</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Contact Person & Phone */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. David Mwangi"
                    value={formContact}
                    onChange={e => setFormContact(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. +254 700 123 456"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-emerald-500"
                  />
                </div>
              </div>

              {/* Email & Location */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. orders@supplier.co.ke"
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Location / Town / Depot
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kisumu Depot / Bondo Outlet"
                    value={formLocation}
                    onChange={e => setFormLocation(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-emerald-500"
                  />
                </div>
              </div>

              {/* Payment Terms */}
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Payment Terms
                </label>
                <input
                  type="text"
                  placeholder="e.g. M-Pesa on Delivery, Cash, Net 14 Days"
                  value={formPaymentTerms}
                  onChange={e => setFormPaymentTerms(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-emerald-500"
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
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-emerald-500"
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
