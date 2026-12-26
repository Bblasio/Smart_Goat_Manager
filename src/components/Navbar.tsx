import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { formatActiveDurationCompact, resolveEstablishmentDateString } from '../utils/dateHelper';
import { AppView } from '../types';
import { SignOutConfirmationModal } from './SignOutConfirmationModal';
import {
  LayoutDashboard,
  ClipboardList,
  TrendingUp,
  PlusCircle,
  LogOut,
  RotateCcw,
  Calendar,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  CheckSquare,
  Package
} from 'lucide-react';

interface NavbarProps {
  activeTab: AppView;
  setActiveTab: (tab: AppView) => void;
  onOpenAddModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenAddModal,
}) => {
  const {
    farmName,
    daysActive,
    user,
    firebaseUser,
    syncStatus,
    syncError,
    logout,
    refreshFromFirebase,
    syncAllCurrentRecordsToFirebase,
  } = useFarm();

  const [isPushing, setIsPushing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  const handlePushData = async () => {
    setIsPushing(true);
    setSyncFeedback(null);
    try {
      const res = await syncAllCurrentRecordsToFirebase();
      setSyncFeedback(res.message);
      setTimeout(() => setSyncFeedback(null), 3500);
    } finally {
      setIsPushing(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-white">
      <div className="w-full px-3.5 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Farm Identity */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-white shadow-sm shrink-0 bg-stone-100">
              <img
                src="/app.png"
                alt={farmName}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-stone-900 text-lg leading-tight tracking-tight">
                  {farmName}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-black border border-stone-300" title={`${daysActive} days recorded`}>
                  <Calendar className="w-3 h-3" />
                  {formatActiveDurationCompact(daysActive, resolveEstablishmentDateString(user) || user?.created_at)} active
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {/* Sync Connection Status Badge */}
                {syncStatus === 'connected' && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Connected</span>
                  </span>
                )}
                {syncStatus === 'connecting' && (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <RefreshCw className="w-3 h-3 animate-spin text-amber-500" />
                    Connecting...
                  </span>
                )}
                {syncStatus === 'local_fallback' && (
                  <span className="inline-flex items-center gap-1 text-stone-500 font-medium">
                    <CloudOff className="w-3 h-3 text-stone-400" />
                    Local Mode
                  </span>
                )}
                {syncStatus === 'error' && (
                  <span
                    className="inline-flex items-center gap-1 text-rose-600 font-medium cursor-help"
                    title={syncError || 'Sync connection notice'}
                  >
                    <AlertCircle className="w-3 h-3" />
                    Sync Notice
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5 lg:gap-2">
            {[
              { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
              { id: 'tasks' as const, label: 'Tasks', icon: CheckSquare },
              { id: 'feed_supply' as const, label: 'Feed & Supply', icon: Package },
              { id: 'records' as const, label: 'Records', icon: ClipboardList },
              { id: 'reports' as const, label: 'Finances & Reports', icon: TrendingUp },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`nav-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition-all border ${
                    isActive
                      ? 'font-bold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border-white dark:border-stone-800 shadow-2xs'
                      : 'font-medium border-transparent text-stone-500 dark:text-stone-400 hover:text-black dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Actions & Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Sync / Upload to Firebase button (if logged into Firebase) */}
            {firebaseUser && (
              <button
                id="btn-sync-to-cloud"
                onClick={handlePushData}
                disabled={isPushing}
                title="Save and synchronize all farm records"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
              >
                <UploadCloud className={`w-3.5 h-3.5 ${isPushing ? 'animate-bounce text-emerald-600' : 'text-stone-500'}`} />
                <span>Sync Records</span>
              </button>
            )}

            <button
              id="btn-open-add-record"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Add Record</span>
            </button>

            <div className="h-6 w-px bg-stone-200 hidden md:block" />

            {/* Refresh from Realtime Database */}
            <button
              id="btn-refresh-database"
              onClick={async () => {
                const res = await refreshFromFirebase();
                if (res.success) {
                  setSyncFeedback('Data successfully fetched and synced from Realtime Database.');
                  setTimeout(() => setSyncFeedback(null), 3000);
                }
              }}
              title="Refresh from Realtime Database"
              className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors hidden md:inline-flex cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* User / Logout */}
            <button
              id="btn-logout"
              onClick={() => setShowSignOutConfirm(true)}
              title={`Logged in as ${firebaseUser?.email || user?.email || 'User'}`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-stone-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sync feedback notification bar if active */}
      {syncFeedback && (
        <div className="bg-emerald-600 text-white text-xs py-1.5 px-4 text-center font-medium shadow-inner transition-all flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {/* Sign Out Warning Confirmation Modal */}
      <SignOutConfirmationModal
        isOpen={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
      />
    </header>
  );
};
