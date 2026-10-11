import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface HerdRecordsHeaderTemplateProps {
  farmName?: string;
  userName?: string;
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
  tabs?: { id: string; label: string; count?: number; description?: string }[];
  isOwner?: boolean;
}

export const HerdRecordsHeaderTemplate: React.FC<HerdRecordsHeaderTemplateProps> = ({
  farmName,
  activeTab = 'goats',
  isOwner = true,
}) => {
  const getTitle = () => {
    switch (activeTab) {
      case 'kids':
        return 'Kids Nursery Records';
      case 'workers':
        return 'Farm Staff Directory';
      default:
        return 'Herd Records & Registry';
    }
  };

  const getSubtitle = () => {
    switch (activeTab) {
      case 'kids':
        return 'Monitor kid birth records, daily weight gain, weaning milestones, and early nutritional stages.';
      case 'workers':
        return 'Manage farm personnel, staff roles, and system credentials. Restricted exclusively to the Farm Owner.';
      default:
        return 'Comprehensive livestock herd inventory, ear tags, breeding statuses, pedigrees, and physical evaluations.';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="rounded-2xl p-4 sm:p-5 bg-stone-50 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              {getTitle()}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
              {farmName || 'Lula Farm'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-2xl font-normal">
            {getSubtitle()}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-medium text-stone-600 dark:text-stone-300 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Farm Ledger Active</span>
          </div>
          {isOwner && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Owner Access</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
