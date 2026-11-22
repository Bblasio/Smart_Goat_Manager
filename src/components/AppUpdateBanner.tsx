import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useAppUpdateCheck } from '../hooks/useAppUpdateCheck';

/**
 * Non-intrusive notification banner that appears whenever a newer production
 * build is deployed (e.g. after pushing an update to GitHub).
 */
export const AppUpdateBanner: React.FC = () => {
  const { updateAvailable, isUpdating, currentVersion, latestVersion, applyUpdate, dismissUpdate } = useAppUpdateCheck();

  if (!updateAvailable) return null;

  const displayVersion = latestVersion || currentVersion;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[120] animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <div className="bg-white dark:bg-[#1B2320] border border-[#0F6E56]/30 dark:border-emerald-700/50 rounded-xl shadow-lg shadow-black/10 p-4 flex items-start gap-3">
        <div className="shrink-0 w-9 h-9 rounded-lg bg-[#E6F4EF] dark:bg-emerald-950/70 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center">
          <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[#1F1F1D] dark:text-white leading-snug">
              New update available{displayVersion ? ` (v${displayVersion})` : ''}
            </p>
            <button
              type="button"
              onClick={dismissUpdate}
              disabled={isUpdating}
              aria-label="Dismiss update notification"
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
            Version {displayVersion} of the system is ready. Refresh to load the latest updates and fixes.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={applyUpdate}
              disabled={isUpdating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#0B5643] disabled:opacity-60 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              {isUpdating ? 'Refreshing...' : 'Refresh Now'}
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              disabled={isUpdating}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
