import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { FarmProvider, useFarm } from './context/FarmContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { ActionLoadingProvider, useActionLoading } from './context/ActionLoadingContext';
import { ConfirmDialogProvider } from './context/ConfirmDialogContext';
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
import { SuppliersView } from './pages/SuppliersView';
import { UserManagementView } from './pages/UserManagementView';
import { ActivityLogsView } from './pages/ActivityLogsView';
import { AuthView } from './pages/AuthView';
import { StaffFrontlineView } from './pages/StaffFrontlineView';
import { VetFrontlineView } from './pages/VetFrontlineView';
import { AddRecordModal } from './components/AddRecordModal';
import { AnimalRecordDetailModal } from './components/AnimalRecordDetailModal';
import { PedigreeTreeModal } from './components/PedigreeTreeModal';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { AppLaunchLoader } from './components/AppLaunchLoader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { MobileTabletInstallPopup } from './components/MobileTabletInstallPopup';
import { AppFooter } from './components/AppFooter';
import { RecordType, AppView, GoatRecord } from './types';
import { getFarmNotifications, getRoleSpecificAlerts, triggerDeviceNotification, RoleFarmAlert } from './utils/notificationHelper';
import { IncomingNotificationPopup } from './components/IncomingNotificationPopup';
import { UnitsProvider } from './context/UnitsContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageContentSkeleton } from './components/PageContentSkeleton';
import { TopProgressBar, PullToRefresh } from './components/loaders';
import { Menu, X, Bell, Search, WifiOff, Loader2 } from 'lucide-react';

const MainLayout: React.FC = () => {
  const {
    isAuthenticated,
    authLoading,
    isDemoMode,
    farmName,
    user,
    logout,
    goats,
    breeding,
    health,
    feeds,
    medications,
    fodder,
    farmTasks,
    isOnline,
    activeRole,
    setActiveRole,
    activeStaffUser,
    setActiveStaffUser,
    recordsLoaded,
    vaccinationEvents,
    kidGrowthRecords,
    sales,
    expenses,
    quarantineRecords,
    farmInputs,
    refreshFromFirebase,
  } = useFarm();
  const { showToast } = useToast();
  const { loadingState } = useActionLoading();
  const [activeTab, setActiveTab] = useState<AppView>('dashboard');
  const [isNavigating, setIsNavigating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [navigatingMessage, setNavigatingMessage] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<RecordType>('goat');
  const [modalPrefillGoatTag, setModalPrefillGoatTag] = useState<string | undefined>(undefined);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [minLaunchTimePassed, setMinLaunchTimePassed] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem('sgm_user') || localStorage.getItem('sgm_active_staff_user'));
    } catch {
      return false;
    }
  });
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

  const notifications = useMemo(
    () =>
      getFarmNotifications(
        goats,
        breeding,
        health,
        feeds,
        medications,
        farmTasks || [],
        undefined,
        fodder,
        vaccinationEvents,
        sales,
        quarantineRecords
      ),
    [
      goats,
      breeding,
      health,
      feeds,
      medications,
      farmTasks,
      fodder,
      vaccinationEvents,
      sales,
      quarantineRecords,
    ]
  );

  // Role-specific alerts count for notification badge
  const roleAlerts = useMemo(() => {
    return getRoleSpecificAlerts(
      activeRole,
      goats,
      breeding,
      health,
      feeds,
      medications,
      fodder,
      farmTasks || [],
      vaccinationEvents,
      sales,
      expenses,
      quarantineRecords,
      farmInputs
    );
  }, [
    activeRole,
    goats,
    breeding,
    health,
    feeds,
    medications,
    fodder,
    farmTasks,
    vaccinationEvents,
    sales,
    expenses,
    quarantineRecords,
    farmInputs,
  ]);

  // Active alerts count for bell badge
  const todayAlertCount = useMemo(() => {
    try {
      const stored = localStorage.getItem('sgm_cleared_role_alerts');
      const clearedIds: string[] = stored ? JSON.parse(stored) : [];
      return roleAlerts.filter(a => !clearedIds.includes(a.id)).length;
    } catch {
      return roleAlerts.length;
    }
  }, [roleAlerts, isNotificationModalOpen]);

  // Track incoming alerts: completely silent upon login, triggers sound & popup only on new alerts received after login
  const prevAlertIdsRef = useRef<Set<string> | null>(null);
  const wasAuthenticatedRef = useRef<boolean>(isAuthenticated);
  const [incomingNotificationPopup, setIncomingNotificationPopup] = useState<RoleFarmAlert | null>(null);

  useEffect(() => {
    // If not authenticated, reset alert ref and close any popup
    if (!isAuthenticated) {
      prevAlertIdsRef.current = null;
      wasAuthenticatedRef.current = false;
      setIncomingNotificationPopup(null);
      return;
    }

    const currentIds = new Set(roleAlerts.map(a => a.id));

    // When logging in / first load after authentication, SILENTLY sync alerts without playing chime or showing popup
    if (!wasAuthenticatedRef.current) {
      wasAuthenticatedRef.current = true;
      prevAlertIdsRef.current = currentIds;
      return;
    }

    // Only fire for brand new alerts received AFTER the user is already authenticated and active
    if (prevAlertIdsRef.current !== null) {
      const incoming = roleAlerts.filter(a => !prevAlertIdsRef.current!.has(a.id));
      if (incoming.length > 0) {
        const latest = incoming[0];
        triggerDeviceNotification(latest.title, latest.description);
        setIncomingNotificationPopup(latest);
      }
    }
    prevAlertIdsRef.current = currentIds;
  }, [roleAlerts, isAuthenticated]);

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
    if (minLaunchTimePassed) return;
    const timer = setTimeout(() => {
      setMinLaunchTimePassed(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [minLaunchTimePassed]);

  // Role-Based Access Control: ensure Staff stays within their operational views
  useEffect(() => {
    if (activeRole === 'Staff' && (activeTab === 'settings' || activeTab === 'profile')) {
      setActiveTab('dashboard');
    }
    if (activeRole !== 'Owner' && activeTab === 'users') {
      setActiveTab('dashboard');
    }
  }, [activeRole, activeTab]);

  // Ensure that upon successful authentication/login, dashboard is always the destination page
  useEffect(() => {
    if (isAuthenticated) {
      setActiveTab('dashboard');
    }
  }, [isAuthenticated]);

  // Session Inactivity Logout: automatically log out after 10 minutes (600,000ms) of no use
  useEffect(() => {
    if (!isAuthenticated) return;

    const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
    let lastActive = Date.now();
    try {
      localStorage.setItem('sgm_last_activity', lastActive.toString());
    } catch {}

    const updateActivity = () => {
      const now = Date.now();
      if (now - lastActive > 2000) {
        lastActive = now;
        try {
          localStorage.setItem('sgm_last_activity', now.toString());
        } catch {}
      }
    };

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(evt => window.addEventListener(evt, updateActivity, { passive: true }));

    const checkInactivity = () => {
      let latestActive = lastActive;
      try {
        const stored = localStorage.getItem('sgm_last_activity');
        if (stored) {
          const parsed = parseInt(stored, 10);
          if (!isNaN(parsed)) latestActive = parsed;
        }
      } catch {}

      if (Date.now() - latestActive >= INACTIVITY_TIMEOUT_MS) {
        try {
          localStorage.setItem('sgm_session_expired', 'true');
        } catch {}
        logout();
        showToast('You have been logged out due to 10 minutes of inactivity.', 'warning');
      }
    };

    const checkInterval = setInterval(checkInactivity, 10000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      }
    };
    window.addEventListener('focus', checkInactivity);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      events.forEach(evt => window.removeEventListener(evt, updateActivity));
      window.removeEventListener('focus', checkInactivity);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      clearInterval(checkInterval);
    };
  }, [isAuthenticated, logout, showToast]);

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
        return 'farm inventory, machinery & feed stockpile...';
      case 'suppliers':
      case 'supplies':
        return 'farm suppliers & vendor directory...';
      case 'breeding_estimator':
        return 'breeding cycles & gestation predictor...';
      case 'records':
        return 'herd registry & livestock records...';
      case 'health_vet':
        return 'veterinary schedules & health logs...';
      case 'reports':
        return 'finances & farm reports...';
      case 'users':
        return 'user accounts, staff privileges & login credentials...';
      case 'activity_logs':
        return 'system audit trail & activity logs...';
      case 'profile':
      case 'settings':
        return 'farm configuration & system settings...';
      default:
        return 'farm records & livestock ledger...';
    }
  };

  const [breedingInitialTab, setBreedingInitialTab] = useState<'pre_breeding' | 'mating_breeding' | 'pregnancy_kidding'>('pre_breeding');
  const [recordsInitialTab, setRecordsInitialTab] = useState<'goats' | 'kids' | 'breeding' | 'health' | 'milk' | 'sales' | 'advisor'>('goats');
  const [healthInitialTab, setHealthInitialTab] = useState<'health_records' | 'checkups' | 'vaccinations' | 'treatments' | 'quarantine' | 'mortality'>('health_records');
  const [feedInitialTab, setFeedInitialTab] = useState<'overview' | 'feeds' | 'machinery' | 'farm_inputs' | 'fodder' | 'meds'>('overview');
  const [reportsInitialTab, setReportsInitialTab] = useState<'sales' | 'expenses' | 'analytics' | 'farm_advisor'>('sales');
  const [selectedGoatForRecord, setSelectedGoatForRecord] = useState<GoatRecord | null>(null);
  const [isAnimalRecordModalOpen, setIsAnimalRecordModalOpen] = useState(false);
  const [recordsSearchQuery, setRecordsSearchQuery] = useState('');
  const [pedigreeSubjectForModal, setPedigreeSubjectForModal] = useState<GoatRecord | null>(null);

  const currentActiveSubTab = useMemo(() => {
    if (activeTab === 'breeding_estimator') return breedingInitialTab;
    if (activeTab === 'records') return recordsInitialTab;
    if (activeTab === 'health_vet') return healthInitialTab === 'checkups' || healthInitialTab === 'treatments' ? 'health_records' : healthInitialTab;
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
    if (newTab === 'breeding_estimator') {
      const tabStr = typeof subTab === 'string' ? subTab.toLowerCase() : '';
      if (tabStr === 'gestation' || tabStr === 'gestating' || tabStr === 'pregnancy' || tabStr === 'pregnancy_kidding') {
        setBreedingInitialTab('pregnancy_kidding');
      } else if (tabStr === 'mating' || tabStr === 'breeding' || tabStr === 'mating_breeding') {
        setBreedingInitialTab('mating_breeding');
      } else if (tabStr === 'pre_breeding' || tabStr === 'flushing') {
        setBreedingInitialTab('pre_breeding');
      } else {
        setBreedingInitialTab('pregnancy_kidding');
      }
    }
    if (newTab === 'records' && subTab) {
      setRecordsInitialTab(subTab as any);
    }
    if (newTab === 'health_vet' && subTab) {
      if (subTab === 'checkups' || subTab === 'treatments' || subTab === 'health_records') {
        setHealthInitialTab('health_records');
      } else {
        setHealthInitialTab(subTab as any);
      }
    }
    if (newTab === 'feed_supply') {
      if (subTab) {
        setFeedInitialTab(subTab as any);
      } else {
        setFeedInitialTab('overview');
      }
    }
    if (newTab === 'reports' && subTab) {
      const normalized = subTab === 'analytical' ? 'analytics' : subTab;
      if (normalized === 'farm_advisor' && activeRole !== 'Owner') {
        setReportsInitialTab('sales');
      } else {
        setReportsInitialTab(normalized as any);
      }
    }

    if (newTab === activeTab) {
      if (mobileSidebarOpen) setMobileSidebarOpen(false);
      return;
    }
    if (mobileSidebarOpen) setMobileSidebarOpen(false);

    setNavigatingMessage(`Loading ${getTabLabel(newTab)}`);
    setIsNavigating(true);

    // Render new tab smoothly behind the loader
    setTimeout(() => {
      setActiveTab(newTab);
    }, 160);
  };

  const handlePullRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await refreshFromFirebase();
      showToast(res.message, res.success ? 'success' : 'warning');
    } catch {
      showToast('Unable to refresh farm records right now.', 'error');
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshFromFirebase, showToast]);

  if (authLoading || !minLaunchTimePassed) {
    return (
      <AppLaunchLoader
        logoUrl={user?.logo_url}
        farmName={farmName}
      />
    );
  }

  if (!isAuthenticated) {
    return <AuthView onLoginSuccess={() => setActiveTab('dashboard')} />;
  }

  // Staff Dedicated 4-Page Frontline
  if (activeRole === 'Staff') {
    return (
      <div className="min-h-screen bg-[#f8f9fa] dark:bg-[#121312]">
        <StaffFrontlineView />
        <OfflineIndicator />
        <MobileTabletInstallPopup />
      </div>
    );
  }

  // Veterinarian Dedicated 4-Page Frontline
  if (activeRole === 'Vet') {
    return (
      <div className="min-h-screen bg-[#f8f9fa] dark:bg-[#121312]">
        <VetFrontlineView />
        <OfflineIndicator />
        <MobileTabletInstallPopup />
      </div>
    );
  }

  const handleOpenAddModal = (type: RecordType = 'goat', prefillTag?: string) => {
    setModalDefaultType(type);
    setModalPrefillGoatTag(prefillTag);
    setIsAddModalOpen(true);
  };

  const handleOpenSettings = () => {
    handleNavigate('settings');
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex transition-colors duration-200">
      <TopProgressBar isActive={!recordsLoaded || isNavigating || isRefreshing || loadingState.isLoading} />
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
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        activeSubTab={currentActiveSubTab}
      />

      {/* Main Content Area (ChatGPT-style: 0 padding when sidebar is collapsed, pl-60 when expanded) */}
      <div className={`flex-1 w-full max-w-full min-w-0 ${isSidebarCollapsed ? 'md:pl-0 xl:pl-0' : 'md:pl-60 xl:pl-60'} print:pl-0 flex flex-col transition-[padding] duration-300 ease-in-out`}>
        {/* Top Header Bar (Desktop & Mobile) */}
        <DesktopHeader
          activeTab={activeTab}
          setActiveTab={handleNavigate}
          onOpenSearchModal={() => setIsCommandPaletteOpen(true)}
          onOpenNotificationModal={() => setIsNotificationModalOpen(true)}
          todayNotificationCount={todayAlertCount}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setMobileSidebarOpen(prev => !prev);
            } else {
              handleToggleSidebarCollapse();
            }
          }}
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

        {/* Dynamic Main Views */}
        <main className="flex-1 w-full max-w-full overflow-x-clip pb-24 md:pb-12">
          <PullToRefresh onRefresh={handlePullRefresh}>
          {!recordsLoaded ? (
            <PageContentSkeleton targetTab={activeTab} />
          ) : (
            <div key={activeTab} className="w-full animate-in fade-in slide-in-from-bottom-1 duration-200">
            {activeTab === 'dashboard' && (
              <DashboardView
                onNavigateToRecords={() => handleNavigate('records')}
                onNavigateToFarmStaff={() => handleNavigate('users')}
                onNavigateToReports={() => handleNavigate('reports')}
                onNavigateToBreedingEstimator={(subTab?: string) => handleNavigate('breeding_estimator', typeof subTab === 'string' ? subTab : 'pregnancy_kidding')}
                onNavigateToHealth={(subTab?: string) => handleNavigate('health_vet', subTab || 'health_records')}
                onNavigateToMortality={() => handleNavigate('health_vet', 'mortality')}
                onNavigateToTasks={() => handleNavigate('tasks')}
                onNavigateToFeedSupply={() => handleNavigate('feed_supply')}
                onNavigateToProfile={() => handleNavigate('profile')}
                onOpenAddModal={() => handleOpenAddModal('goat')}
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

            {activeTab === 'feed_supply' && (
              <FeedSupplyView
                initialTab={feedInitialTab}
                onNavigateTab={(tab) => setFeedInitialTab(tab as any)}
              />
            )}

            {(activeTab === 'suppliers' || (activeTab as string) === 'supplies') && (
              <SuppliersView
                onNavigate={handleNavigate}
              />
            )}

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
                onSelectGoatRecord={handleOpenGoatRecord}
              />
            )}

            {activeTab === 'users' && activeRole === 'Owner' && (
              <UserManagementView
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'activity_logs' && activeRole === 'Owner' && (
              <ActivityLogsView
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
          )}
          </PullToRefresh>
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
        onClose={() => {
          setIsAddModalOpen(false);
          setModalPrefillGoatTag(undefined);
        }}
        defaultType={modalDefaultType}
        prefillGoatTag={modalPrefillGoatTag}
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
        onOpenAddRecord={(type, prefillTag) => {
          setIsAnimalRecordModalOpen(false);
          handleOpenAddModal(type, prefillTag);
        }}
        onNavigate={handleNavigate}
        onSelectGoatByTag={(tagNumber) => {
          const clean = tagNumber.replace(/^#+/, '').trim().toLowerCase();
          const target = goats.find(g => g.tag_number.replace(/^#+/, '').trim().toLowerCase() === clean);
          if (target) {
            setSelectedGoatForRecord(target);
            return;
          }
          const matchedKid = (kidGrowthRecords || []).find(
            k => k.kid_tag.replace(/^#+/, '').trim().toLowerCase() === clean
          );
          if (matchedKid) {
            setSelectedGoatForRecord({
              id: matchedKid.id,
              tag_number: matchedKid.kid_tag,
              name: matchedKid.kid_name || `Kid ${matchedKid.kid_tag.replace(/^#+/, '')}`,
              breed: matchedKid.breed,
              gender: matchedKid.gender,
              dob: matchedKid.dob,
              weight_kg: matchedKid.weaning_weight_kg || matchedKid.thirty_day_weight_kg || matchedKid.birth_weight_kg,
              status: (matchedKid.status === 'Retained' ? 'Active' : (matchedKid.status || 'Nursing')) as any,
              dam_tag: matchedKid.dam_tag,
              sire_tag: matchedKid.sire_tag,
              group: 'Nursery',
              created_at: matchedKid.created_at,
            });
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

      {/* In-App Real-Time Notification Pop-up Banner */}
      <IncomingNotificationPopup
        notification={incomingNotificationPopup}
        onClose={() => setIncomingNotificationPopup(null)}
        onOpenCenter={() => setIsNotificationModalOpen(true)}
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
        <ActionLoadingProvider>
          <FarmProvider>
            <UnitsProvider>
              <ToastProvider>
                <ConfirmDialogProvider>
                  <MainLayout />
                  <AppUpdateBanner />
                </ConfirmDialogProvider>
              </ToastProvider>
            </UnitsProvider>
          </FarmProvider>
        </ActionLoadingProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

