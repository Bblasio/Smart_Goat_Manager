import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalRecords: number;
  pageSize?: number | 'all';
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number | 'all') => void;
  pageSizeOptions?: (number | 'all')[];
  itemName?: string;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalRecords,
  pageSize = 25,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemName = 'records',
  className = '',
}) => {
  if (totalRecords === 0) return null;

  // Calculate slice range numbers
  const startRecord = pageSize === 'all' ? 1 : Math.min((currentPage - 1) * pageSize + 1, totalRecords);
  const endRecord = pageSize === 'all' ? totalRecords : Math.min(currentPage * pageSize, totalRecords);

  // Compute numbered page array with ellipsis
  const getPageNumbers = (): (number | '...')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 rounded-2xl shadow-2xs text-[13px] ${className}`}
    >
      {/* Left: Record Range and optional Page Size */}
      <div className="flex flex-wrap items-center gap-2.5 text-stone-600 dark:text-stone-400">
        <span>
          Showing <strong className="font-semibold text-stone-900 dark:text-stone-100">{startRecord}</strong>
          {totalRecords > 1 && startRecord !== endRecord && (
            <>
              –<strong className="font-semibold text-stone-900 dark:text-stone-100">{endRecord}</strong>
            </>
          )}{' '}
          of <strong className="font-semibold text-stone-900 dark:text-stone-100">{totalRecords}</strong> {itemName}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 ml-1 pl-3 border-l border-stone-200 dark:border-stone-700">
            <span className="text-[12px] text-stone-500 dark:text-stone-400">Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                onPageSizeChange(val as any);
                onPageChange(1);
              }}
              className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'All' : opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Prev, Numbers, Ellipsis, Next */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1 sm:gap-1.5 select-none">
          {/* Prev Button */}
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 text-xs sm:text-[13px] font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-800 dark:hover:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden xs:inline">Prev</span>
          </button>

          {/* Numbered Buttons */}
          <div className="flex items-center gap-1">
            {pageNumbers.map((p, idx) => {
              if (p === '...') {
                return (
                  <span
                    key={`ellipsis-${idx}`}
                    className="w-7 text-center font-bold text-stone-400 dark:text-stone-500 select-none text-xs"
                  >
                    …
                  </span>
                );
              }

              const isCurrent = p === currentPage;
              return (
                <button
                  key={`page-${p}`}
                  type="button"
                  onClick={() => onPageChange(p)}
                  className={`min-w-[32px] sm:min-w-[36px] h-8 sm:h-9 px-2 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors flex items-center justify-center ${
                    isCurrent
                      ? 'bg-emerald-600 text-white shadow-xs cursor-default'
                      : 'border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-800 dark:hover:text-emerald-200 cursor-pointer'
                  }`}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {/* Next Button */}
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 text-xs sm:text-[13px] font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-800 dark:hover:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Next Page"
          >
            <span className="hidden xs:inline">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
