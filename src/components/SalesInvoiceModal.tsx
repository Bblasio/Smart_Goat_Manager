import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer, Save, X, CheckCircle2, FileText, Loader2 } from 'lucide-react';
import { GoatRecord, KidGrowthRecord, SaleRecord } from '../types';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { exportSaleInvoicePDF } from '../utils/pdfExport';
import { generateInvoiceNumber, getTodayDateKey } from '../utils/dateFilter';

export interface SalesInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  sales: SaleRecord[];
  goats?: GoatRecord[];
  kids?: KidGrowthRecord[];
  onSaved?: (updated: SaleRecord[]) => void;
}

export const SalesInvoiceModal: React.FC<SalesInvoiceModalProps> = ({
  isOpen,
  onClose,
  sales,
  goats: goatsProp,
  kids: kidsProp,
  onSaved,
}) => {
  const { user, goats: ctxGoats, kidGrowthRecords: ctxKids, farmName: ctxFarmName, updateSale } = useFarm();
  const { currency } = useUnits();
  const goats = goatsProp || ctxGoats || [];
  const kids = kidsProp || ctxKids || [];

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(getTodayDateKey());
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Pending' | 'Partial'>('Paid');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerLocation, setBuyerLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen || !sales || sales.length === 0) return;
    const primary = sales[0];
    setInvoiceNumber(primary.invoice_number || generateInvoiceNumber(primary.sale_date));
    setInvoiceDate(primary.sale_date || getTodayDateKey());
    setPaymentStatus(primary.payment_status || 'Paid');
    setPaymentMethod(primary.payment_method || 'Cash');
    setBuyerName(primary.buyer_name || '');
    setBuyerPhone(primary.buyer_phone || '');
    setBuyerEmail(primary.buyer_email || '');
    setBuyerLocation(primary.buyer_location || '');
    setNotes(primary.notes || '');
    setSavedNotice(false);
  }, [isOpen, sales]);

  const enrichedItems = useMemo(() => {
    return sales.map(s => {
      const clean = (s.goat_id || '').trim().toUpperCase();
      const cleanNoHash = clean.replace(/^#+/, '');
      const goat = goats.find(
        g =>
          (g.tag_number || '').trim().toUpperCase() === clean ||
          g.id === s.goat_id ||
          (g.name && g.name.trim().toUpperCase() === clean)
      );
      const kid = !goat
        ? kids.find(
            k =>
              (k.kid_tag || '').trim().replace(/^#+/, '').toUpperCase() === cleanNoHash ||
              k.id === s.goat_id ||
              (k.kid_name && k.kid_name.trim().toUpperCase() === clean)
          )
        : undefined;
      return {
        sale: s,
        tag: goat?.tag_number || kid?.kid_tag || s.goat_id || '—',
        description: goat?.name
          ? `${goat.name} (${s.sale_date || invoiceDate})`
          : kid
          ? `${kid.kid_name || 'Kid'} (${s.sale_date || invoiceDate})`
          : `Livestock Sale (${s.sale_date || invoiceDate})`,
        breedSex: goat
          ? [goat.breed, goat.gender].filter(Boolean).join(' / ') || 'Goat'
          : kid
          ? [kid.breed, kid.gender].filter(Boolean).join(' / ') || 'Kid'
          : s.group || 'Goat',
        amount: Number(s.price) || 0,
      };
    });
  }, [sales, goats, kids, invoiceDate]);

  const totalAmount = useMemo(
    () => enrichedItems.reduce((sum, item) => sum + item.amount, 0),
    [enrichedItems]
  );

  if (!isOpen || sales.length === 0) return null;

  const farmName = user?.farm_name || ctxFarmName || 'Lula Farm';
  const farmEmail = user?.email || '';
  const farmLocation = user?.location || '';
  const farmPhone = user?.phone || '';
  const farmLogo = user?.logo_url || '';
  const activeCurrency = currency || 'KES';

  const persistMetadata = async (): Promise<SaleRecord[]> => {
    const cleanInv = invoiceNumber.trim() || generateInvoiceNumber(invoiceDate);
    const updates: Partial<SaleRecord> = {
      invoice_number: cleanInv,
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      buyer_name: buyerName.trim() || sales[0]?.buyer_name || 'Customer',
      buyer_phone: buyerPhone.trim(),
      buyer_email: buyerEmail.trim(),
      buyer_location: buyerLocation.trim(),
      notes: notes.trim(),
    };

    const updatedList: SaleRecord[] = [];
    for (const sale of sales) {
      await updateSale(sale.id, updates);
      updatedList.push({ ...sale, ...updates });
    }
    setInvoiceNumber(cleanInv);
    return updatedList;
  };

  const handleDownloadPdf = async (saveFirst: boolean) => {
    if (saveFirst) {
      setIsSaving(true);
    } else {
      setIsExporting(true);
    }
    try {
      let targetSales = sales;
      if (saveFirst) {
        targetSales = await persistMetadata();
        setSavedNotice(true);
        onSaved?.(targetSales);
      }
      await exportSaleInvoicePDF({
        sales: targetSales,
        goats,
        kids,
        invoiceNumber: invoiceNumber.trim() || generateInvoiceNumber(invoiceDate),
        invoiceDate,
        paymentStatus,
        paymentMethod,
        buyerName: buyerName.trim() || 'Customer',
        buyerPhone: buyerPhone.trim(),
        buyerEmail: buyerEmail.trim(),
        buyerLocation: buyerLocation.trim(),
        notes: notes.trim(),
        currency: activeCurrency,
        farmName,
        userEmail: farmEmail,
        farmLocation,
        farmPhone,
        farmLogo,
      });
    } finally {
      setIsSaving(false);
      setIsExporting(false);
    }
  };

  const handleSaveOnly = async () => {
    setIsSaving(true);
    try {
      const updated = await persistMetadata();
      setSavedNotice(true);
      onSaved?.(updated);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white dark:bg-[#111C17] border border-emerald-200/70 dark:border-emerald-900/60 rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden print:max-h-none print:border-0 print:shadow-none print:rounded-none">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#0F4C3A] text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-emerald-100" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">Sales Invoice</h2>
              <p className="text-[11px] text-emerald-100/80 tabular-nums truncate">
                {invoiceNumber || 'Draft'} • {sales.length} item{sales.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 print:block print:p-0">
          {/* Editable Controls */}
          <div className="lg:col-span-4 space-y-3 print:hidden">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                  Invoice No.
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={e => setInvoiceNumber(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                  Invoice Date
                </label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={e => setInvoiceDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                Buyer Name
              </label>
              <input
                type="text"
                value={buyerName}
                onChange={e => setBuyerName(e.target.value)}
                placeholder="Customer"
                className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                  Buyer Phone
                </label>
                <input
                  type="tel"
                  value={buyerPhone}
                  onChange={e => setBuyerPhone(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                  Buyer Email
                </label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={e => setBuyerEmail(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-300 mb-1">
                Buyer Location
              </label>
              <input
                type="text"
                value={buyerLocation}
                onChange={e => setBuyerLocation(e.target.value)}
                placeholder="Optional"
                className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
              />
            </div>

            {savedNotice && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Saved.
              </div>
            )}
          </div>

          {/* Printable Invoice Preview (Exact Match) */}
          <div className="lg:col-span-8 print:col-span-12">
            <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 text-stone-900 shadow-xs print:border-0 print:shadow-none print:rounded-none">
              {/* Header */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#0e382c]">
                <div className="flex items-center gap-3.5 min-w-0">
                  {farmLogo ? (
                    <img
                      src={farmLogo}
                      alt={farmName}
                      className="w-14 h-14 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-[#f6faf8] border border-[#d1e5dd] flex items-center justify-center text-[#0e382c] font-bold text-base shrink-0">
                      {farmName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold text-[#0e382c] leading-tight truncate">{farmName}</h3>
                    {(farmEmail || farmPhone) && (
                      <p className="text-xs font-semibold text-[#0F6E56] mt-0.5 truncate">
                        {[farmEmail, farmPhone].filter(Boolean).join('  |  ')}
                      </p>
                    )}
                    {farmLocation && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{farmLocation}</p>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <div className="text-2xl font-extrabold tracking-wide text-[#0e382c]">INVOICE</div>
                </div>
              </div>

              {/* Two Meta Boxes: Bill To + Invoice No. / Invoice Date */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 my-6">
                <div className="sm:col-span-7 rounded-xl bg-[#f6faf8] border border-[#d1e5dd] px-4 py-3.5 min-h-[82px] flex flex-col justify-center">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F6E56] mb-1">BILL TO</div>
                  <div className="text-base font-bold text-slate-900">{buyerName || 'Customer'}</div>
                  {buyerPhone.trim() && <div className="text-xs text-slate-600 mt-0.5">{buyerPhone}</div>}
                  {buyerEmail.trim() && <div className="text-xs text-slate-600">{buyerEmail}</div>}
                  {buyerLocation.trim() && <div className="text-xs text-slate-600">{buyerLocation}</div>}
                </div>
                <div className="sm:col-span-5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] px-4 py-3.5 min-h-[82px] flex flex-col justify-center gap-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Invoice No.</span>
                    <span className="font-bold text-slate-900 tabular-nums">{invoiceNumber || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Invoice Date</span>
                    <span className="text-slate-900 tabular-nums">{invoiceDate}</span>
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="overflow-x-auto border border-[#cbd5e1]">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#0e382c] text-white">
                    <tr>
                      <th className="py-2.5 px-2.5 text-left font-bold uppercase border-r border-[#0e382c] w-9">NO</th>
                      <th className="py-2.5 px-2.5 text-left font-bold uppercase border-r border-[#0e382c]">TAG / ID</th>
                      <th className="py-2.5 px-2.5 text-left font-bold uppercase border-r border-[#0e382c]">DESCRIPTION</th>
                      <th className="py-2.5 px-2.5 text-left font-bold uppercase border-r border-[#0e382c]">BREED / SEX</th>
                      <th className="py-2.5 px-2.5 text-left font-bold uppercase border-r border-[#0e382c] w-11">QTY</th>
                      <th className="py-2.5 px-2.5 text-right font-bold uppercase border-r border-[#0e382c] whitespace-nowrap">UNIT PRICE ({activeCurrency})</th>
                      <th className="py-2.5 px-2.5 text-right font-bold uppercase whitespace-nowrap">AMOUNT ({activeCurrency})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrichedItems.map((item, idx) => (
                      <tr key={item.sale.id} className="bg-white border-t border-[#cbd5e1]">
                        <td className="py-2.5 px-2.5 text-slate-700 border-r border-[#cbd5e1] tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-2.5 font-bold text-slate-900 border-r border-[#cbd5e1] whitespace-nowrap">{item.tag}</td>
                        <td className="py-2.5 px-2.5 text-slate-700 border-r border-[#cbd5e1]">{item.description}</td>
                        <td className="py-2.5 px-2.5 text-slate-700 border-r border-[#cbd5e1]">{item.breedSex}</td>
                        <td className="py-2.5 px-2.5 font-semibold text-slate-900 border-r border-[#cbd5e1] tabular-nums">1</td>
                        <td className="py-2.5 px-2.5 text-right text-slate-800 border-r border-[#cbd5e1] tabular-nums whitespace-nowrap">
                          {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="flex justify-end mt-5">
                <div className="w-full sm:w-72 space-y-2">
                  <div className="flex items-center justify-between text-sm text-slate-600 px-3">
                    <span>Subtotal</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {activeCurrency} {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#0e382c] text-white text-base font-bold">
                    <span>TOTAL</span>
                    <span className="tabular-nums">
                      {activeCurrency} {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 bg-stone-50 dark:bg-stone-900/80 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors cursor-pointer"
          >
            Close
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="h-9 px-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-stone-800 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveOnly}
              className="h-9 px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>
            <button
              type="button"
              disabled={isSaving || isExporting}
              onClick={() => handleDownloadPdf(true)}
              className="h-9 px-4 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSaving || isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Save & Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
