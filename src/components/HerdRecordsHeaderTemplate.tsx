import React from 'react';

interface HerdRecordsHeaderTemplateProps {
  farmName?: string;
  userName?: string;
  activeTab?: string;
  isOwner?: boolean;
}

export const HerdRecordsHeaderTemplate: React.FC<HerdRecordsHeaderTemplateProps> = ({
  farmName,
  activeTab = 'goats',
}) => {
  const getTitle = () => {
    switch (activeTab) {
      case 'kids':
        return 'Kids Nursery Records';
      default:
        return 'Herd Records & Registry';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="rounded-2xl p-4 sm:p-5 bg-emerald-50/60 dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 flex items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
            {getTitle()}
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
            {farmName || 'Lula Farm'}
          </span>
        </div>
      </div>
    </div>
  );
};
