import React, { useState, useEffect } from 'react';
import {
  X,
  Wrench,
  Sprout,
  Truck,
  Trash2,
} from 'lucide-react';
import {
  MachineryRecord,
  MachineryCategory,
  MachineryStatus,
  FarmInputRecord,
  FarmInputCategory,
  FarmInputUnit,
  StockMovementType,
} from '../../types';
import { useUnits } from '../../context/UnitsContext';
import { useFarm } from '../../context/FarmContext';

// ==========================================
// 1. ADD / EDIT MACHINERY MODAL
// ==========================================
interface MachineryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  item?: MachineryRecord | null;
}

const MACHINERY_CATEGORIES: MachineryCategory[] = [
  'Farm Machinery & Vehicles',
  'Livestock Equipment',
  'Tools & Spare Parts',
  'Irrigation, Water & Power',
  'Cold Storage & Kitchen',
  'Security & Networking',
  'Computers & Electronics',
  'Other Equipment',
];

const MACHINERY_STATUSES: MachineryStatus[] = [
  'Operational',
  'Needs Maintenance',
  'In Repair',
  'Decommissioned',
];

export const AddEditMachineryModal: React.FC<MachineryModalProps> = ({
  isOpen,
  onClose,
  onSave,
  item,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MachineryCategory>('Farm Machinery & Vehicles');
  const [status, setStatus] = useState<MachineryStatus>('Operational');
  const [modelOrSerial, setModelOrSerial] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [purchaseCost, setPurchaseCost] = useState('');
  const [storageLocation, setStorageLocation] = useState('Main Equipment Shed');
  const [assignedTo, setAssignedTo] = useState('Farm Staff');
  const [photoUrl, setPhotoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name || '');
      setCategory(item.category || 'Farm Machinery & Vehicles');
      setStatus(item.status || 'Operational');
      setModelOrSerial(item.model_or_serial || '');
      setQuantity(String(item.quantity ?? 1));
      setPurchaseDate(item.purchase_date || new Date().toISOString().slice(0, 10));
      setPurchaseCost(item.purchase_cost !== undefined ? String(item.purchase_cost) : '');
      setStorageLocation(item.storage_location || 'Main Equipment Shed');
      setAssignedTo(item.assigned_to || 'Farm Staff');
      setPhotoUrl(item.photo_url || item.image_url || '');
      setNotes(item.notes || '');
    } else {
      setName('');
      setCategory('Farm Machinery & Vehicles');
      setStatus('Operational');
      setModelOrSerial('');
      setQuantity('1');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setPurchaseCost('');
      setStorageLocation('Main Equipment Shed');
      setAssignedTo('Farm Staff');
      setPhotoUrl('');
      setNotes('');
    }
  }, [item, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        category,
        status,
        quantity: parseInt(quantity) || 1,
        model_or_serial: modelOrSerial.trim() || undefined,
        purchase_date: purchaseDate,
        purchase_cost: purchaseCost ? parseFloat(purchaseCost) : undefined,
        storage_location: storageLocation.trim() || undefined,
        assigned_to: assignedTo.trim() || undefined,
        photo_url: photoUrl.trim() || undefined,
        image_url: photoUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                {item ? 'Edit Machinery / Equipment' : 'Add Machinery or Equipment'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Tractors, chaff cutters, milking kits, tools &amp; spare parts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Equipment / Machinery Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Chaff Cutter 5HP Electric, Milking Machine 2-Bucket, Tool Set"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-[#0F6E56] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Category *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as MachineryCategory)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-[#0F6E56] outline-none"
              >
                {MACHINERY_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Operating Status *
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as MachineryStatus)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-[#0F6E56] outline-none"
              >
                {MACHINERY_STATUSES.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Model / Serial / Tag #
              </label>
              <input
                type="text"
                value={modelOrSerial}
                onChange={e => setModelOrSerial(e.target.value)}
                placeholder="e.g. CC-300 Heavy Duty or SN-884920"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Quantity Units *
              </label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={e => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Cost ($)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={purchaseCost}
                onChange={e => setPurchaseCost(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Storage Location
              </label>
              <input
                type="text"
                value={storageLocation}
                onChange={e => setStorageLocation(e.target.value)}
                placeholder="Shed / Barn"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Photo / Image URL (Optional)
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={e => setPhotoUrl(e.target.value)}
              placeholder="https://example.com/equipment-photo.jpg"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Maintenance Notes / Specifications
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Next blade sharpening due in 3 months. 3-phase power."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : item ? 'Update Equipment' : 'Add Equipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 2. ADD / EDIT FARM INPUT MODAL
// ==========================================
interface FarmInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  item?: FarmInputRecord | null;
}

const INPUT_CATEGORIES: FarmInputCategory[] = [
  'Fertilizer',
  'Seeds',
  'Pesticides & Herbicides',
  'Soil Conditioner',
  'Planting Supplies',
];

const INPUT_UNITS: FarmInputUnit[] = ['kg', 'bags', 'liters', 'packets', 'bottles', 'tonnes'];

export const AddEditFarmInputModal: React.FC<FarmInputModalProps> = ({
  isOpen,
  onClose,
  onSave,
  item,
}) => {
  const { suppliers } = useFarm();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FarmInputCategory>('Fertilizer');
  const [quantity, setQuantity] = useState('50');
  const [unit, setUnit] = useState<FarmInputUnit>('kg');
  const [minThreshold, setMinThreshold] = useState('10');
  const [costPerUnit, setCostPerUnit] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [activeIngredient, setActiveIngredient] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [storageLocation, setStorageLocation] = useState('Store Room A');
  const [photoUrl, setPhotoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name || '');
      setCategory(item.category || 'Fertilizer');
      setQuantity(String(item.quantity ?? 0));
      setUnit(item.unit || 'kg');
      setMinThreshold(String(item.min_threshold ?? 10));
      setCostPerUnit(item.cost_per_unit !== undefined ? String(item.cost_per_unit) : '');
      setBatchNumber(item.batch_number || '');
      setActiveIngredient(item.active_ingredient || '');
      setExpiryDate(item.expiry_date || '');
      setSupplier(item.supplier || '');
      setStorageLocation(item.storage_location || 'Store Room A');
      setPhotoUrl(item.photo_url || item.image_url || '');
      setNotes(item.notes || '');
    } else {
      setName('');
      setCategory('Fertilizer');
      setQuantity('50');
      setUnit('kg');
      setMinThreshold('10');
      setCostPerUnit('');
      setBatchNumber('BAT-' + Math.random().toString(36).slice(2, 7).toUpperCase());
      setActiveIngredient('');
      setExpiryDate('');
      setSupplier('');
      setStorageLocation('Store Room A');
      setPhotoUrl('');
      setNotes('');
    }
  }, [item, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        category,
        quantity: parseFloat(quantity) || 0,
        unit,
        min_threshold: parseFloat(minThreshold) || 10,
        cost_per_unit: costPerUnit ? parseFloat(costPerUnit) : undefined,
        batch_number: batchNumber.trim() || undefined,
        active_ingredient: activeIngredient.trim() || undefined,
        expiry_date: expiryDate || undefined,
        supplier: supplier.trim() || undefined,
        storage_location: storageLocation.trim() || undefined,
        photo_url: photoUrl.trim() || undefined,
        image_url: photoUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                {item ? 'Edit Farm Input' : 'Add Farm Input Stock'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Fertilizers, seeds, pesticides &amp; crop supplies
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Input Product Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. CAN 26% Nitrogen Fertilizer, Certified Rhodes Grass Seed"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Category *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as FarmInputCategory)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              >
                {INPUT_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Batch / Lot #
              </label>
              <input
                type="text"
                value={batchNumber}
                onChange={e => setBatchNumber(e.target.value)}
                placeholder="e.g. BAT-2026-X"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Stock Quantity *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Unit *
              </label>
              <select
                value={unit}
                onChange={e => setUnit(e.target.value as FarmInputUnit)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              >
                {INPUT_UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Safety Threshold
              </label>
              <input
                type="number"
                min="0"
                value={minThreshold}
                onChange={e => setMinThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Cost Per Unit ($)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={costPerUnit}
                onChange={e => setCostPerUnit(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Expiry Date
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={e => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Storage Location
              </label>
              <input
                type="text"
                value={storageLocation}
                onChange={e => setStorageLocation(e.target.value)}
                placeholder="Store Room A"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Supplier (Select from Suppliers Module)
            </label>
            {suppliers && suppliers.length > 0 ? (
              <select
                value={supplier}
                onChange={e => setSupplier(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56]"
              >
                <option value="">-- Choose Supplier from Suppliers Module --</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.name}>
                    {s.name} ({s.category}){s.location ? ` • ${s.location}` : ''}
                  </option>
                ))}
                {supplier && !suppliers.some(s => s.name === supplier) && (
                  <option value={supplier}>{supplier} (Custom)</option>
                )}
              </select>
            ) : (
              <div className="space-y-1">
                <input
                  type="text"
                  value={supplier}
                  onChange={e => setSupplier(e.target.value)}
                  placeholder="e.g. Kenya Seed Company, Local Siaya Agrovet"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
                />
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Tip: Register your vendors in the <strong>Suppliers</strong> module to select them from a dropdown here.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Active Ingredient / Application Notes
            </label>
            <input
              type="text"
              value={activeIngredient}
              onChange={e => setActiveIngredient(e.target.value)}
              placeholder="e.g. 26% N, Azadirachtin 0.03%"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Photo / Image URL (Optional)
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={e => setPhotoUrl(e.target.value)}
              placeholder="https://example.com/farm-input-photo.jpg"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
            />
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : item ? 'Update Input Stock' : 'Add Input Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 3. USE / RESTOCK FARM INPUT MODAL
// ==========================================
interface UseRestockModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: FarmInputRecord | null;
  mode: 'use' | 'restock';
  onConfirm: (amount: number, notes?: string, cost?: number) => Promise<void>;
}

export const UseRestockFarmInputModal: React.FC<UseRestockModalProps> = ({
  isOpen,
  onClose,
  item,
  mode,
  onConfirm,
}) => {
  const { formatCurrency, currency } = useUnits();
  const [amount, setAmount] = useState('5');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (item && mode === 'restock') {
      setCost(item.cost_per_unit && item.cost_per_unit > 0 ? String(item.cost_per_unit) : '');
    } else {
      setCost('');
    }
  }, [item, mode]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) return;
    if (mode === 'use' && val > item.quantity) return;
    const costVal = cost && !isNaN(Number(cost)) && Number(cost) > 0 ? Number(cost) : undefined;
    setIsSubmitting(true);
    try {
      await onConfirm(val, notes.trim() || undefined, costVal);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const parsedAmount = parseFloat(amount) || 0;
  const exceedsStock = mode === 'use' && parsedAmount > item.quantity;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 w-full max-w-sm rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl p-5 animate-in fade-in zoom-in-95 duration-150">
        <h3 className="text-base font-bold text-stone-900 dark:text-white">
          {mode === 'use' ? 'Record Input Consumption' : 'Restock Input Item'}
        </h3>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
          {item.name} • Available: {item.quantity} {item.unit}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Quantity to {mode === 'use' ? 'Consume' : 'Add'} ({item.unit}) *
              </label>
              {mode === 'use' && (
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Available: {item.quantity} {item.unit}
                </span>
              )}
            </div>
            <input
              type="number"
              required
              min="0.01"
              step="any"
              max={mode === 'use' ? item.quantity : undefined}
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className={`w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56] ${
                exceedsStock
                  ? 'border-rose-500 text-rose-700 bg-rose-50/40'
                  : 'border-stone-200 dark:border-stone-700'
              }`}
            />
            {exceedsStock && (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                Cannot exceed available stock of {item.quantity} {item.unit}
              </p>
            )}
          </div>

          {mode === 'restock' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Cost per Unit ({currency}) — Auto-records Farm Expense
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={cost}
                onChange={e => setCost(e.target.value)}
                placeholder={item.cost_per_unit ? String(item.cost_per_unit) : 'e.g. 1200'}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56]"
              />
              {(() => {
                const qtyVal = parseFloat(amount) || 0;
                const effectiveCost =
                  cost && !isNaN(Number(cost)) && Number(cost) > 0
                    ? Number(cost)
                    : item.cost_per_unit && Number(item.cost_per_unit) > 0
                    ? Number(item.cost_per_unit)
                    : 0;
                return effectiveCost > 0 && qtyVal > 0 ? (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    Will add {formatCurrency(Math.round(qtyVal * effectiveCost))} to farm expenses (Farm Inputs).
                  </p>
                ) : null;
              })()}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Reason / Destination Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder={mode === 'use' ? 'e.g. Applied to Pasture Plot 2' : 'e.g. Purchased from Agrovet'}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
            />
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || exceedsStock || parsedAmount <= 0}
              className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Processing...' : mode === 'use' ? 'Deduct Stock' : 'Confirm Restock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 4. ADD STOCK MOVEMENT MODAL
// ==========================================
interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}

const MOVEMENT_TYPES: StockMovementType[] = [
  'Purchase',
  'Stock Received',
  'Issue',
  'Consumption',
  'Adjustment',
  'Transfer',
];

export const AddStockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [movementType, setMovementType] = useState<StockMovementType>('Stock Received');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<'Feeds & Supplements' | 'Machinery & Equipment' | 'Farm Inputs' | 'Fodder' | 'Medications'>('Feeds & Supplements');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState('kg');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState('MOV-' + Math.random().toString(36).slice(2, 7).toUpperCase());
  const [fromLocation, setFromLocation] = useState('Supplier Delivery');
  const [toLocation, setToLocation] = useState('Central Barn Store');
  const [handledBy, setHandledBy] = useState('Staff');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    setIsSubmitting(true);
    try {
      await onSave({
        movement_type: movementType,
        item_id: 'mov-' + Date.now().toString(36),
        item_name: itemName.trim(),
        inventory_category: category,
        quantity: parseFloat(quantity) || 0,
        unit,
        date,
        reference_no: referenceNo.trim() || undefined,
        from_location: fromLocation.trim() || undefined,
        to_location: toLocation.trim() || undefined,
        handled_by: handledBy.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Log Stock Movement
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Purchases, stock received, issues, consumption, adjustments &amp; transfers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Movement Type *
              </label>
              <select
                value={movementType}
                onChange={e => setMovementType(e.target.value as StockMovementType)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56]"
              >
                {MOVEMENT_TYPES.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Category *
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              >
                <option value="Feeds & Supplements">Feeds & Supplements</option>
                <option value="Machinery & Equipment">Machinery & Equipment</option>
                <option value="Farm Inputs">Farm Inputs</option>
                <option value="Fodder">Fodder</option>
                <option value="Medications">Medications</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Item Name *
            </label>
            <input
              type="text"
              required
              value={itemName}
              onChange={e => setItemName(e.target.value)}
              placeholder="e.g. Dairy Goat Pellets 50kg, Mineral Lick Block, Tractor Fuel"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0F6E56]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Quantity *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Unit *
              </label>
              <input
                type="text"
                required
                value={unit}
                onChange={e => setUnit(e.target.value)}
                placeholder="kg, bags, units"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Reference / PO #
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={e => setReferenceNo(e.target.value)}
                placeholder="e.g. PO-8940 or INV-102"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Handled By (Staff)
              </label>
              <input
                type="text"
                value={handledBy}
                onChange={e => setHandledBy(e.target.value)}
                placeholder="Staff Member name"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Source Location
              </label>
              <input
                type="text"
                value={fromLocation}
                onChange={e => setFromLocation(e.target.value)}
                placeholder="Where it came from"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Destination Location
              </label>
              <input
                type="text"
                value={toLocation}
                onChange={e => setToLocation(e.target.value)}
                placeholder="Where it is stored or used"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Movement Notes / Purpose
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Regular monthly replenishment for flock nutrition"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white outline-none"
            />
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Recording...' : 'Record Movement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 5. GENERIC BATCH DELETE CONFIRMATION MODAL
// ==========================================
interface BatchDeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  count: number;
  itemTypeLabel: string;
  onConfirm: () => Promise<void>;
}

export const BatchDeleteConfirmModal: React.FC<BatchDeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  count,
  itemTypeLabel,
  onConfirm,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 w-full max-w-sm rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl p-6 animate-in fade-in zoom-in-95 duration-150 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <Trash2 className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Delete Record?
        </h3>
        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
          Are you sure you want to delete these records? This action cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 px-4 py-2.5 text-xs font-medium bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="btn-confirm-batch-delete"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="flex-1 px-4 py-2.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
