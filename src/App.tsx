import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FarmProvider, useFarm } from './context/FarmContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { Sidebar } from './components/Sidebar';
import { DesktopHeader } from './components/DesktopHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { DashboardView } from './pages/DashboardView';
import { BreedingEstimatorView } from './pages/BreedingEstimatorView';
import { RecordsView } from './pages/RecordsView';
import { HealthCareView } from './pages/HealthCareView';
import { ReportsView } from './pages/ReportsView';
import { ProfileView } from './pages/ProfileView';
import { SettingsView } from './pages/SettingsView';
import { TasksView } from './pages/TasksView';
import { FeedSupplyView } from './pages/FeedSupplyView';
import { AuthView } from './pages/AuthView';
import { AddRecordModal } from './components/AddRecordModal';
import { AnimalRecordDetailModal } from './components/AnimalRecordDetailModal';
import { PedigreeTreeModal } from './components/PedigreeTreeModal';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { AppLaunchLoader } from './components/AppLaunchLoader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MobileTabletInstallPopup } from './components/MobileTabletInstallPopup';
import { AppFooter } from './components/AppFooter';
import { RecordType, AppView, GoatRecord } from './types';
import { getFarmNotifications } from './utils/notificationHelper';
import { UnitsProvider } from './context/UnitsContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Menu, X, Bell, Search, WifiOff } from 'lucide-react';

const MainLayout: React.FC = () => {
  const { isAuthenticated, authLoading, isDemoMode, farmName, user, logout, goats, breeding, health, isOnline } = useFarm();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AppView>('dashboard');
  const [isNavigating, setIsNavigating] = useState(false);
  const [navigatingMessage, setNavigatingMessage] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<RecordType>('goat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [minLaunchTimePassed, setMinLaunchTimePassed] = useState(false);
  const [profilePromptDismissed, setProfilePromptDismissed] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSettingsDrilledIn, setIsSettingsDrilledIn] = useState(false);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_dismissed_notifs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const notifications = useMemo(() => getFarmNotifications(goats, breeding, health), [goats, breeding, health]);
  const activeTodayCount = notifications.todayNotifications.filter(n => !dismissedNotificationIds.includes(n.id)).length;
  const dueGoatsCount = notifications.dueGoatsCount;

  const handleDismissNotification = (id: string) => {
    setDismissedNotificationIds(prev => {
      const next = [...prev, id];
      try {
        localStorage.setItem('sgm_dismissed_notifs', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleDismissAllToday = () => {
    setDismissedNotificationIds(prev => {
      const todayIds = notifications.todayNotifications.map(n => n.id);
      const next = Array.from(new Set([...prev, ...todayIds]));
      try {
        localStorage.setItem('sgm_dismissed_notifs', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    showToast('All alerts for today have been acknowledged', 'info');
  };

  const isProfileComplete = Boolean(
    user?.farm_name &&
    user?.owner_name &&
    user?.location &&
    user?.phone &&
    user?.primary_breed
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinLaunchTimePassed(true);
    }, 1100);
    return () => clearTimeout(timer);
  }, []);

  // Sidebar Navigation minimized state with localStorage persistence
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('smart_goat_sidebar_collapsed');
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('smart_goat_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Global Keyboard Shortcuts (⌘K, /, N, [, ⌘B)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      } else if (e.key === '/' && !isInput) {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      } else if ((e.key === 'n' || e.key === 'N') && !isInput && !isAddModalOpen && !isCommandPaletteOpen) {
        e.preventDefault();
        handleOpenAddModal('goat');
      } else if (!isInput && (e.key === '[' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b'))) {
        e.preventDefault();
        handleToggleSidebarCollapse();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isAddModalOpen, isCommandPaletteOpen, handleToggleSidebarCollapse]);

  const getTabLabel = (tab: AppView): string => {
    switch (tab) {
      case 'dashboard':
        return 'executive dashboard & livestock metrics...';
      case 'tasks':
        return 'daily schedules & pending task operations...';
      case 'feed_supply':
        return 'feed stockpiles & veterinary inventory...';
      case 'breeding_estimator':
        return 'breeding cycles & gestation predictor...';
      case 'records':
        return 'herd registry & livestock records...';
      case 'health_vet':
        return 'veterinary schedules & health logs...';
      case 'reports':
        return 'financial reports & lactation analytics...';
      case 'profile':
      case 'settings':
        return 'farm configuration & system settings...';
      default:
        return 'farm records & livestock ledger...';
    }
  };

  const [breedingInitialTab, setBreedingInitialTab] = useState<'pre_breeding' | 'mating_breeding' | 'pregnancy_kidding'>('pre_breeding');
  const [recordsInitialTab, setRecordsInitialTab] = useState<'goats' | 'kids' | 'breeding' | 'health' | 'milk' | 'sales' | 'workers' | 'advisor'>('goats');
  const [healthInitialTab, setHealthInitialTab] = useState<'checkups' | 'vaccinations' | 'treatments' | 'mortality'>('checkups');
  const [feedInitialTab, setFeedInitialTab] = useState<'feeds' | 'meds' | 'alerts'>('feeds');
  const [reportsInitialTab, setReportsInitialTab] = useState<'sales' | 'expenses' | 'analytics'>('sales');
  const [selectedGoatForRecord, setSelectedGoatForRecord] = useState<GoatRecord | null>(null);
  const [isAnimalRecordModalOpen, setIsAnimalRecordModalOpen] = useState(false);
  const [recordsSearchQuery, setRecordsSearchQuery] = useState('');
  const [pedigreeSubjectForModal, setPedigreeSubjectForModal] = useState<GoatRecord | null>(null);

  const currentActiveSubTab = useMemo(() => {
    if (activeTab === 'breeding_estimator') return breedingInitialTab;
    if (activeTab === 'records') return recordsInitialTab;
    if (activeTab === 'health_vet') return healthInitialTab;
    if (activeTab === 'feed_supply') return feedInitialTab;
    if (activeTab === 'reports') return reportsInitialTab;
    return undefined;
  }, [activeTab, breedingInitialTab, recordsInitialTab, healthInitialTab, feedInitialTab, reportsInitialTab]);

  const handleOpenGoatRecord = (goat: GoatRecord) => {
    setSelectedGoatForRecord(goat);
    setIsAnimalRecordModalOpen(true);
    setRecordsInitialTab('goats');
    setRecordsSearchQuery(goat.tag_number);
    handleNavigate('records', 'goats');
  };

  const handleNavigate = (newTab: AppView, subTab?: string) => {
    setIsSettingsDrilledIn(false);
    if (newTab === 'breeding_estimator' && subTab) {
      setBreedingInitialTab(subTab as any);
    }
    if (newTab === 'records' && subTab) {
      setRecordsInitialTab(subTab as any);
    }
    if (newTab === 'health_vet' && subTab) {
      setHealthInitialTab(subTab as any);
    }
    if (newTab === 'feed_supply' && subTab) {
      setFeedInitialTab(subTab as any);
    }
    if (newTab === 'reports' && subTab) {
      const normalized = subTab === 'analytical' ? 'analytics' : subTab;
      setReportsInitialTab(normalized as any);
    }
    const isSameSubTab =
      !subTab ||
      (activeTab === 'breeding_estimator' && subTab === breedingInitialTab) ||
      (activeTab === 'records' && subTab === recordsInitialTab) ||
      (activeTab === 'health_vet' && subTab === healthInitialTab) ||
      (activeTab === 'feed_supply' && subTab === feedInitialTab) ||
      (activeTab === 'reports' &&
        (subTab === reportsInitialTab ||
          (subTab === 'analytical' && reportsInitialTab === 'analytics')));

    if (newTab === activeTab && isSameSubTab) return;
    if (mobileSidebarOpen) setMobileSidebarOpen(false);

    setNavigatingMessage(`Loading ${getTabLabel(newTab)}`);
    setIsNavigating(true);

    // Render new tab smoothly behind the loader
    setTimeout(() => {
      setActiveTab(newTab);
    }, 160);
  };

  if (authLoading || !minLaunchTimePassed) {
    return (
      <AppLaunchLoader
        logoUrl={user?.logo_url}
        farmName={farmName}
      />
    );
  }

  if (!isAuthenticated) {
    return <AuthView />;
  }

  const handleOpenAddModal = (type: RecordType = 'goat') => {
    setModalDefaultType(type);
    setIsAddModalOpen(true);
  };

  const handleOpenSettings = () => {
    handleNavigate('settings');
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex transition-colors duration-200">
      {/* Navigation Loading Animation Overlay */}
      {isNavigating && (
        <AppLaunchLoader
          isNavigation={true}
          statusMessage={navigatingMessage}
          logoUrl={user?.logo_url}
          farmName={farmName}
          onComplete={() => setIsNavigating(false)}
        />
      )}

      {/* Left Navigation Plane */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        onOpenAddModal={() => handleOpenAddModal('goat')}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        onOpenNotificationModal={() => setIsNotificationModalOpen(true)}
        todayNotificationCount={activeTodayCount}
        dueGoatsCount={dueGoatsCount}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        activeSubTab={currentActiveSubTab}
      />

      {/* Main Content Area (ChatGPT-style: 0 padding when sidebar is collapsed, pl-64 when expanded) */}
      <div className={`flex-1 w-full max-w-full min-w-0 ${isSidebarCollapsed ? 'md:pl-0 xl:pl-0' : 'md:pl-64 xl:pl-64'} print:pl-0 flex flex-col transition-[padding] duration-300 ease-in-out`}>
        {/* Desktop & Tablet Sticky Header Bar */}
        <DesktopHeader
          activeTab={activeTab}
          setActiveTab={handleNavigate}
          onOpenSearchModal={() => setIsCommandPaletteOpen(true)}
          onOpenNotificationModal={() => setIsNotificationModalOpen(true)}
          todayNotificationCount={activeTodayCount}
          isSidebarCollapsed={isSidebarCollapsed}
        />

        {/* Offline Warning Banner */}
        {!isOnline && (
          <div className="no-print bg-amber-500/15 dark:bg-amber-950/60 border-b border-amber-300 dark:border-amber-800 px-4 py-2 text-xs font-semibold text-amber-950 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Working in Offline Mode. Records are saved safely on your device and will sync to the cloud automatically once reconnected.</span>
            </div>
          </div>
        )}

        {/* Mobile Header Bar (< 768px) */}
        <header className="no-print md:hidden sticky top-0 z-30 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-toggle-mobile-sidebar"
              onClick={() => setMobileSidebarOpen(true)}
              className="p-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl"
              aria-label="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-left">
              {user?.logo_url ? (
                <img
                  src={user.logo_url}
                  alt={farmName}
                  className="w-7 h-7 rounded-lg object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                />
              ) : (
                <img
                  src="/images/nav/profile.jpg"
                  alt={farmName}
                  className="w-7 h-7 rounded-lg object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                />
              )}
              <span className="font-bold text-stone-900 dark:text-stone-100 text-sm truncate max-w-[140px]">{farmName}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              id="btn-mobile-search"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="p-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl"
              title="Quick Search (⌘K / /)"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              id="btn-mobile-notifications"
              onClick={() => setIsNotificationModalOpen(true)}
              className="relative p-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl"
              title="View daily notifications"
            >
              <Bell className="w-5 h-5" />
              {activeTodayCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white dark:ring-stone-900 animate-pulse" />
              )}
            </button>
          </div>
        </header>

        {/* Dynamic Main Views */}
        <main className="flex-1 w-full max-w-full overflow-x-hidden pb-24 md:pb-12">
          <div key={activeTab} className="animate-in fade-in slide-in-from-bottom-1 duration-200">
            {activeTab === 'dashboard' && (
              <DashboardView
                onNavigateToRecords={() => handleNavigate('records')}
                onNavigateToReports={() => handleNavigate('reports')}
                onNavigateToBreedingEstimator={() => handleNavigate('breeding_estimator')}
                onNavigateToHealth={() => handleNavigate('health_vet')}
                onNavigateToTasks={() => handleNavigate('tasks')}
                onNavigateToFeedSupply={() => handleNavigate('feed_supply')}
                onNavigateToProfile={() => handleNavigate('profile')}
                onOpenAddHealthModal={() => handleOpenAddModal('health')}
                onOpenAddSaleModal={() => handleOpenAddModal('sale')}
                onOpenAddExpenseModal={() => handleOpenAddModal('expense')}
                onOpenNotificationModal={() => setIsNotificationModalOpen(true)}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView
                onNavigate={handleNavigate}
                onOpenAddModal={handleOpenAddModal}
              />
            )}

            {activeTab === 'feed_supply' && <FeedSupplyView initialTab={feedInitialTab} />}

            {activeTab === 'breeding_estimator' && (
              <BreedingEstimatorView
                onNavigate={handleNavigate}
                initialTab={breedingInitialTab}
              />
            )}

            {activeTab === 'records' && (
              <RecordsView
                onOpenAddModal={handleOpenAddModal}
                onNavigate={handleNavigate}
                onOpenNotificationModal={() => setIsNotificationModalOpen(true)}
                initialTab={recordsInitialTab}
                initialSearchQuery={recordsSearchQuery}
                onSelectGoatRecord={handleOpenGoatRecord}
              />
            )}

            {activeTab === 'health_vet' && (
              <HealthCareView
                onNavigate={handleNavigate}
                onOpenAddModal={() => handleOpenAddModal('health')}
                initialTab={healthInitialTab}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                initialTab={reportsInitialTab}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                onNavigate={handleNavigate}
                onMobileDrillChange={setIsSettingsDrilledIn}
              />
            )}

            {activeTab === 'profile' && (
              <SettingsView
                onNavigate={handleNavigate}
                initialSection="you_and_farm"
                onMobileDrillChange={setIsSettingsDrilledIn}
              />
            )}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar (Hidden when drawer is open or when settings is drilled into a sub-page) */}
        <MobileBottomNav
          activeTab={activeTab}
          setActiveTab={handleNavigate}
          isDrawerOpen={mobileSidebarOpen || (activeTab === 'settings' && isSettingsDrilledIn)}
        />

        {/* Furnished Application Enterprise Footer */}
        <AppFooter
          onNavigate={handleNavigate}
          onOpenAddModal={handleOpenAddModal}
        />
      </div>

      {/* Global Add Record Modal */}
      <AddRecordModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        defaultType={modalDefaultType}
      />

      {/* Global Command Palette Modal */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
        onOpenAddModal={handleOpenAddModal}
        onSelectGoat={handleOpenGoatRecord}
      />

      {/* Global Animal Record Detail Modal */}
      <AnimalRecordDetailModal
        isOpen={isAnimalRecordModalOpen}
        onClose={() => setIsAnimalRecordModalOpen(false)}
        goat={selectedGoatForRecord}
        onEditGoat={(goat) => {
          setIsAnimalRecordModalOpen(false);
          setRecordsInitialTab('goats');
          setRecordsSearchQuery(goat.tag_number);
          handleNavigate('records', 'goats');
        }}
        onViewPedigree={(goat) => {
          setPedigreeSubjectForModal(goat);
        }}
        onOpenAddRecord={(type) => {
          setIsAnimalRecordModalOpen(false);
          handleOpenAddModal(type);
        }}
        onSelectGoatByTag={(tagNumber) => {
          const target = goats.find(g => g.tag_number.toLowerCase() === tagNumber.toLowerCase());
          if (target) {
            setSelectedGoatForRecord(target);
          }
        }}
      />

      {/* Global Pedigree Tree Modal */}
      <PedigreeTreeModal
        isOpen={!!pedigreeSubjectForModal}
        onClose={() => setPedigreeSubjectForModal(null)}
        rootSubject={pedigreeSubjectForModal}
        allGoats={goats}
      />

      {/* Global Notification Center Modal (Upcoming Breeding & Vaccination Alerts) */}
      <NotificationCenterModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        notifications={notifications.all}
        todayNotifications={notifications.todayNotifications}
        upcomingNotifications={notifications.upcomingNotifications}
        dismissedIds={dismissedNotificationIds}
        onDismiss={handleDismissNotification}
        onDismissAllToday={handleDismissAllToday}
        onNavigate={handleNavigate}
      />

      {/* Offline connectivity indicator banner */}
      <OfflineIndicator />

      {/* Mobile and Tablet Transient Installation Pop-up */}
      <MobileTabletInstallPopup />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FarmProvider>
          <UnitsProvider>
            <ToastProvider>
              <MainLayout />
            </ToastProvider>
          </UnitsProvider>
        </FarmProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

