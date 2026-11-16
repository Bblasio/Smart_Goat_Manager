import React, { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { useFarm } from '../context/FarmContext';

interface OwnerExportMenuProps {
  onExportPDF: () => Promise<void> | void;
  onExportExcel: () => Promise<void> | void;
  onExportCSV?: () => void;
  label?: string;
  compact?: boolean;
  align?: 'left' | 'right';
}

export const OwnerExportMenu: React.FC<OwnerExportMenuProps> = ({
  onExportPDF,
  onExportExcel,
  onExportCSV,
  label = 'Export',
  compact = false,
  align = 'right',
}) => {
  const { activeRole } = useFarm();
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (activeRole !== 'Owner') return null;

  const handleAction = async (fn: () => Promise<void> | void) => {
    if (isExporting) return;
    setIsOpen(false);
    setIsExporting(true);
    try {
      await fn();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        disabled={isExporting}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#131F1A] hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-900 dark:text-stone-100 font-bold shadow-2xs transition-colors cursor-pointer disabled:opacity-60 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 sm:px-3.5 py-2 text-xs sm:text-sm'
        }`}
        title="Export records to PDF or Excel"
      >
        {isExporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-600 dark:text-stone-300 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 text-stone-700 dark:text-stone-300 shrink-0" />
        )}
        <span>{isExporting ? 'Exporting...' : label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } top-full mt-1.5 w-48 bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-700 rounded-xl shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100`}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleAction(onExportPDF)}
            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <div>
              <div className="font-bold">PDF Document</div>
              <div className="text-[10px] text-stone-500 dark:text-stone-400 font-normal">
                Formatted report (.pdf)
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleAction(onExportExcel)}
            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="font-bold">Excel Workbook</div>
              <div className="text-[10px] text-stone-500 dark:text-stone-400 font-normal">
                Styled spreadsheet (.xlsx)
              </div>
            </div>
          </button>

          {onExportCSV && (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onExportCSV)}
              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2.5 border-t border-stone-100 dark:border-stone-800 mt-1 pt-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-stone-600 dark:text-stone-300 shrink-0" />
              <div>
                <div className="font-bold">CSV File</div>
                <div className="text-[10px] text-stone-500 dark:text-stone-400 font-normal">
                  Plain data table (.csv)
                </div>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
