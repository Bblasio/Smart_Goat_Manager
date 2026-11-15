import React from 'react';
import { useFarm } from '../context/FarmContext';
import { AppView } from '../types';
import { ChevronUp } from 'lucide-react';

interface AppFooterProps {
  onNavigate?: (view: AppView) => void;
  onOpenAddModal?: () => void;
  isSettingsOpen?: boolean;
  onToggleSettings?: () => void;
}

export const AppFooter: React.FC<AppFooterProps> = () => {
  const { farmName, user } = useFarm();

  const currentYear = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="no-print mt-auto mb-16 md:mb-0 transition-colors border-t border-white/10 bg-gradient-to-r from-[#032D24] via-[#04382D] to-[#02231C] text-white py-3.5">
      <div className="w-full px-3.5 sm:px-5 lg:px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-center sm:text-left text-white/95">
            <span>© {currentYear} <strong className="text-white">{user?.farm_name || farmName}</strong>. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              id="btn-footer-scroll-top"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#095C47]/60 border border-transparent hover:bg-[#10B981] hover:border-white/25 text-white font-semibold text-xs transition-colors shadow-2xs active:scale-98 cursor-pointer"
              title="Return to top of page"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Back to Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
