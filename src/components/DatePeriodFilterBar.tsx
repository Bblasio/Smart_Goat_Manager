import React, { useEffect, useState } from 'react';
import { Calendar, ChevronDown, Filter, Layers, Search, X } from 'lucide-react';
import {
  DateFilterState,
  PeriodFilterMode,
  getWeekBounds,
} from '../utils/dateFilter';

export interface FilterDropdownOption {
  value: string;
  label: string;
}

interface PeriodFilterControlsProps {
  value: DateFilterState;
  onApply: (next: DateFilterState) => void;
  idPrefix?: string;
}

const MODE_OPTIONS: Array<{ value: PeriodFilterMode; label: string }> = [
  { value: 'all', label: 'All Dates' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom' },
];

export const PeriodFilterControls: React.FC<PeriodFilterControlsProps> = ({
  value,
  onApply,
  idPrefix = 'period-filter',
}) => {
  const [draft, setDraft] = useState<DateFilterState>(value);

  useEffect(() => {
    setDraft(value);
  }, [value.mode, value.date, value.month, value.startDate, value.endDate]);

  const handleModeChange = (nextMode: PeriodFilterMode) => {
    const nextDraft: DateFilterState = { ...draft, mode: nextMode };
    setDraft(nextDraft);
    if (nextMode === 'all') {
      onApply(nextDraft);
    }
  };

  const handleApply = () => {
    let finalDraft = draft;
    if (draft.mode === 'custom' && draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
      finalDraft = {
        ...draft,
        startDate: draft.endDate,
        endDate: draft.startDate,
      };
      setDraft(finalDraft);
    }
    onApply(finalDraft);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleApply();
    }
  };

  const weekBounds = draft.mode === 'weekly' && draft.date ? getWeekBounds(draft.date) : null;

  return (
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      {/* Period Selector */}
      <div className="relative flex items-center">
        <Calendar className="w-3.5 h-3.5 text-stone-400 dark:text-stone-400 absolute left-3 pointer-events-none" />
        <select
          id={`${idPrefix}-mode`}
          aria-label="Filter period"
          value={draft.mode}
          onChange={e => handleModeChange(e.target.value as PeriodFilterMode)}
          className="appearance-none h-9 pl-8 pr-8 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors cursor-pointer"
        >
          {MODE_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
      </div>

      {/* Mode-specific Date Input(s) */}
      {draft.mode === 'daily' && (
        <input
          id={`${idPrefix}-daily-date`}
          type="date"
          aria-label="Select date"
          value={draft.date}
          onChange={e => setDraft(prev => ({ ...prev, date: e.target.value }))}
          onKeyDown={handleKeyDown}
          className="h-9 px-3 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
        />
      )}

      {draft.mode === 'weekly' && (
        <input
          id={`${idPrefix}-weekly-date`}
          type="date"
          aria-label="Select week date"
          title={weekBounds ? `${weekBounds.start} to ${weekBounds.end}` : 'Select any day in the week'}
          value={draft.date}
          onChange={e => setDraft(prev => ({ ...prev, date: e.target.value }))}
          onKeyDown={handleKeyDown}
          className="h-9 px-3 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
        />
      )}

      {draft.mode === 'monthly' && (
        <input
          id={`${idPrefix}-monthly-date`}
          type="month"
          aria-label="Select month"
          value={draft.month}
          onChange={e => setDraft(prev => ({ ...prev, month: e.target.value }))}
          onKeyDown={handleKeyDown}
          className="h-9 px-3 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
        />
      )}

      {draft.mode === 'custom' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            id={`${idPrefix}-start-date`}
            type="date"
            aria-label="Start date"
            value={draft.startDate}
            onChange={e => setDraft(prev => ({ ...prev, startDate: e.target.value }))}
            onKeyDown={handleKeyDown}
            className="h-9 px-2.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
          />
          <span className="text-xs text-stone-400">–</span>
          <input
            id={`${idPrefix}-end-date`}
            type="date"
            aria-label="End date"
            value={draft.endDate}
            onChange={e => setDraft(prev => ({ ...prev, endDate: e.target.value }))}
            onKeyDown={handleKeyDown}
            className="h-9 px-2.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
          />
        </div>
      )}

      {/* Apply Button (Emerald brand primary) */}
      <button
        type="button"
        id={`${idPrefix}-apply`}
        onClick={handleApply}
        className="h-9 px-4 bg-[#0F6E56] hover:bg-[#085041] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
      >
        Apply
      </button>
    </div>
  );
};

interface DatePeriodFilterBarProps {
  dateFilter: DateFilterState;
  onApplyDateFilter: (next: DateFilterState) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  categoryOptions?: FilterDropdownOption[];
  categoryValue?: string;
  onCategoryChange?: (val: string) => void;
  categoryAriaLabel?: string;
  statusOptions?: FilterDropdownOption[];
  statusValue?: string;
  onStatusChange?: (val: string) => void;
  statusAriaLabel?: string;
  idPrefix?: string;
  className?: string;
}

/**
 * Unified horizontal filter bar matching the reference layout:
 * [Period v] [Date Picker(s)] [Apply] [Search...] [Category v] [Status v]
 */
export const DatePeriodFilterBar: React.FC<DatePeriodFilterBarProps> = ({
  dateFilter,
  onApplyDateFilter,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search description or reference...',
  categoryOptions,
  categoryValue,
  onCategoryChange,
  categoryAriaLabel = 'Filter by category',
  statusOptions,
  statusValue,
  onStatusChange,
  statusAriaLabel = 'Filter by status',
  idPrefix = 'filter-bar',
  className = '',
}) => {
  return (
    <div
      className={`bg-white dark:bg-[#131F1A] border border-emerald-200/70 dark:border-emerald-900/60 rounded-2xl p-2.5 sm:p-3 shadow-2xs flex flex-wrap xl:flex-nowrap items-center gap-2 ${className}`}
    >
      <PeriodFilterControls
        value={dateFilter}
        onApply={onApplyDateFilter}
        idPrefix={idPrefix}
      />

      {onSearchChange !== undefined && (
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={`${idPrefix}-search`}
            type="text"
            value={searchQuery || ''}
            onChange={e => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-9 pl-8.5 pr-8 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {categoryOptions && onCategoryChange && (
        <div className="relative flex items-center shrink-0">
          <Layers className="w-3.5 h-3.5 text-stone-400 absolute left-3 pointer-events-none" />
          <select
            id={`${idPrefix}-category`}
            aria-label={categoryAriaLabel}
            value={categoryValue || ''}
            onChange={e => onCategoryChange(e.target.value)}
            className="appearance-none h-9 pl-8 pr-8 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors cursor-pointer"
          >
            {categoryOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
        </div>
      )}

      {statusOptions && onStatusChange && (
        <div className="relative flex items-center shrink-0">
          <Filter className="w-3.5 h-3.5 text-stone-400 absolute left-3 pointer-events-none" />
          <select
            id={`${idPrefix}-status`}
            aria-label={statusAriaLabel}
            value={statusValue || ''}
            onChange={e => onStatusChange(e.target.value)}
            className="appearance-none h-9 pl-8 pr-8 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors cursor-pointer"
          >
            {statusOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-2.5 pointer-events-none" />
        </div>
      )}
    </div>
  );
};
