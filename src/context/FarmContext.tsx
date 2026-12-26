import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  GoatRecord,
  BreedingRecord,
  HealthRecord,
  SaleRecord,
  ExpenseRecord,
  WorkerRecord,
  MilkRecord,
  FarmUser,
  FeedRecord,
  MedicationRecord,
  KidGrowthRecord,
  MortalityRecord,
  FodderRecord,
  UserRole,
  FarmActivity,
  QuarantineRecord,
  QuarantineRoutineItem,
  FarmTaskItem,
  MachineryRecord,
  FarmInputRecord,
  StockMovementRecord,
  DoeFlushingRecord,
  BuckConditioningRecord,
  VaccinationEvent,
  SupplierRecord,
  SupplyTransactionRecord,
  SupplyItemType,
  DailyReportRecord,
  GoatWeightLog
} from '../types';
import { generateInvoiceNumber } from '../utils/dateFilter';
import {
  initialFarmUser,
  initialGoats,
  initialBreeding,
  initialHealth,
  initialSales,
  initialExpenses,
  initialWorkers,
  initialMilk,
  initialFeeds,
  initialMedications,
  initialKidGrowthRecords,
  initialFodder,
  initialMortalities,
  initialMachinery,
  initialFarmInputs,
  initialStockMovements,
  initialSuppliers,
  initialSupplyTransactions
} from '../data/mockData';
import {
  auth,
  rtdb,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile,
  ref,
  onValue,
  set,
  push,
  remove,
  get,
  update,
  User
} from '../lib/firebase';
import {
  safeSetItem,
  safeGetItem,
  safeRemoveItem,
  sanitizeProfileForLocalCache,
  sanitizeRecordsForLocalCache,
  cleanStorageQuota
} from '../utils/safeStorage';
import { createQuarantineBiosecurityTasks, getDailyFarmOperationTasks } from '../utils/taskHelper';
import { createInitialQuarantineRoutines, ensureArray } from '../utils/quarantineHelper';
import {
  hashStaffPassword,
  verifyStaffPassword,
  stripWorkerPassword,
  stripWorkersPasswords,
} from '../utils/passwordPolicy';
import { parseLocalDateString, resolveEstablishmentDateString } from '../utils/dateHelper';

export type SyncStatus = 'connected' | 'connecting' | 'local_fallback' | 'error';

interface FarmContextType {
  user: FarmUser | null;
  firebaseUser: User | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  isDemoMode: boolean;
  farmName: string;
  daysActive: number;
  syncStatus: SyncStatus;
  syncError: string | null;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  isFirebaseActive: boolean;
  recordsLoaded: boolean;
  goats: GoatRecord[];
  breeding: BreedingRecord[];
  health: HealthRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  workers: WorkerRecord[];
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  activeStaffUser: WorkerRecord | null;
  setActiveStaffUser: (worker: WorkerRecord | null) => void;
  milk: MilkRecord[];
  feeds: FeedRecord[];
  fodder: FodderRecord[];
  medications: MedicationRecord[];
  machinery: MachineryRecord[];
  farmInputs: FarmInputRecord[];
  stockMovements: StockMovementRecord[];
  kidGrowthRecords: KidGrowthRecord[];
  mortalities: MortalityRecord[];
  login: (email: string, password?: string, farmName?: string) => Promise<{ success: boolean; error?: string }>;
  signup: (
    email: string,
    password: string,
    farmName: string,
    profileDetails?: {
      owner_name?: string;
      location?: string;
      farm_size?: string;
      primary_breed?: string;
      phone?: string;
      bio?: string;
      production_focus?: string;
      grazing_system?: string;
      founded_year?: string;
      established_year?: string;
      established_date?: string;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  updateFarmProfile: (profile: Partial<FarmUser>) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  enterDemoMode: () => void;
  addGoat: (goat: Omit<GoatRecord, 'id' | 'created_at'>) => Promise<GoatRecord>;
  addMultipleGoats: (goats: Omit<GoatRecord, 'id' | 'created_at'>[]) => Promise<GoatRecord[]>;
  updateGoat: (id: string, updates: Partial<GoatRecord>) => Promise<void>;
  addGoatWeightRecord: (goatId: string, weightKg: number, date?: string, notes?: string) => Promise<void>;
  bulkUpdateGoats: (ids: string[], updates: Partial<GoatRecord>) => Promise<void>;
  bulkDeleteGoats: (ids: string[]) => Promise<void>;
  deleteGoat: (id: string) => Promise<void>;
  addBreeding: (breed: Omit<BreedingRecord, 'id'>) => Promise<void>;
  updateBreeding: (id: string, breed: Partial<BreedingRecord>) => Promise<void>;
  deleteBreeding: (id: string) => Promise<void>;
  addHealth: (item: Omit<HealthRecord, 'id'>) => Promise<void>;
  updateHealth: (id: string, updates: Partial<HealthRecord>) => Promise<void>;
  deleteHealth: (id: string) => Promise<void>;
  bulkDeleteHealth: (ids: string[]) => Promise<void>;
  addSale: (sale: Omit<SaleRecord, 'id'>) => Promise<SaleRecord>;
  updateSale: (id: string, updates: Partial<SaleRecord>) => Promise<void>;
  deleteSale: (id: string, returnToFarm?: boolean) => Promise<void>;
  bulkDeleteSales: (ids: string[]) => Promise<void>;
  addExpense: (expense: Omit<ExpenseRecord, 'id'>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  bulkDeleteExpenses: (ids: string[]) => Promise<void>;
  addWorker: (worker: Omit<WorkerRecord, 'id'>) => Promise<void>;
  updateWorker: (id: string, updates: Partial<WorkerRecord>) => Promise<void>;
  deleteWorker: (id: string) => Promise<void>;
  addMilk: (milkItem: Omit<MilkRecord, 'id'>) => Promise<void>;
  deleteMilk: (id: string) => Promise<void>;
  addFeed: (feed: Omit<FeedRecord, 'id'>) => Promise<void>;
  updateFeed: (id: string, updates: Partial<FeedRecord>) => Promise<void>;
  deleteFeed: (id: string) => Promise<void>;
  clearAllFeeds: () => Promise<void>;
  consumeFeed: (id: string, amount: number, notes?: string) => Promise<void>;
  restockFeed: (id: string, amount: number, cost?: number) => Promise<void>;
  addFodder: (item: Omit<FodderRecord, 'id' | 'created_at'>) => Promise<void>;
  updateFodder: (id: string, updates: Partial<FodderRecord>) => Promise<void>;
  deleteFodder: (id: string) => Promise<void>;
  consumeFodder: (id: string, amount: number, notes?: string, targetGroup?: string) => Promise<void>;
  harvestFodder: (id: string, amount: number, notes?: string) => Promise<void>;
  clearAllFodder: () => Promise<void>;
  addMedication: (med: Omit<MedicationRecord, 'id'>) => Promise<void>;
  updateMedication: (id: string, updates: Partial<MedicationRecord>) => Promise<void>;
  deleteMedication: (id: string) => Promise<void>;
  clearAllMedications: () => Promise<void>;
  consumeMedication: (id: string, amount: number, goatId?: string, notes?: string) => Promise<void>;
  restockMedication: (id: string, amount: number, cost?: number) => Promise<void>;
  bulkDeleteFeeds: (ids: string[]) => Promise<void>;
  bulkDeleteFodder: (ids: string[]) => Promise<void>;
  bulkDeleteMedications: (ids: string[]) => Promise<void>;
  addMachinery: (item: Omit<MachineryRecord, 'id' | 'created_at'>) => Promise<void>;
  updateMachinery: (id: string, updates: Partial<MachineryRecord>) => Promise<void>;
  deleteMachinery: (id: string) => Promise<void>;
  bulkDeleteMachinery: (ids: string[]) => Promise<void>;
  clearAllMachinery: () => Promise<void>;
  addFarmInput: (item: Omit<FarmInputRecord, 'id' | 'created_at'>) => Promise<void>;
  updateFarmInput: (id: string, updates: Partial<FarmInputRecord>) => Promise<void>;
  restockFarmInput: (id: string, amount: number, cost?: number, notes?: string) => Promise<void>;
  deleteFarmInput: (id: string) => Promise<void>;
  bulkDeleteFarmInput: (ids: string[]) => Promise<void>;
  clearAllFarmInputs: () => Promise<void>;
  addStockMovement: (item: Omit<StockMovementRecord, 'id' | 'created_at'>) => Promise<void>;
  deleteStockMovement: (id: string) => Promise<void>;
  bulkDeleteStockMovements: (ids: string[]) => Promise<void>;
  clearAllStockMovements: () => Promise<void>;
  addKidGrowthRecord: (record: Omit<KidGrowthRecord, 'id' | 'created_at'>) => Promise<void>;
  addMultipleKidGrowthRecords: (records: Omit<KidGrowthRecord, 'id' | 'created_at'>[]) => Promise<KidGrowthRecord[]>;
  updateKidGrowthRecord: (id: string, updates: Partial<KidGrowthRecord>) => Promise<void>;
  deleteKidGrowthRecord: (id: string) => Promise<void>;
  clearAllKidGrowthRecords: () => Promise<void>;
  addMortality: (record: Omit<MortalityRecord, 'id' | 'created_at'>) => Promise<void>;
  updateMortality: (id: string, updates: Partial<MortalityRecord>) => Promise<void>;
  deleteMortality: (id: string) => Promise<void>;
  bulkDeleteMortalities: (ids: string[]) => Promise<void>;
  restoreMortalityGoat: (id: string) => Promise<void>;
  clearAllMortalities: () => Promise<void>;
  importBatchRecords: (records: {
    goats?: Omit<GoatRecord, 'id' | 'created_at'>[];
    breeding?: Omit<BreedingRecord, 'id'>[];
    health?: Omit<HealthRecord, 'id'>[];
    milk?: Omit<MilkRecord, 'id'>[];
    sales?: Omit<SaleRecord, 'id'>[];
    expenses?: Omit<ExpenseRecord, 'id'>[];
    workers?: Omit<WorkerRecord, 'id'>[];
  }) => Promise<{ totalImported: number }>;
  pushSeedDataToFirebase: () => Promise<{ success: boolean; message: string }>;
  syncAllCurrentRecordsToFirebase: () => Promise<{ success: boolean; message: string }>;
  resetToSampleData: () => void;
  refreshFromFirebase: () => Promise<{ success: boolean; message: string }>;
  confirmActivation: (email?: string) => Promise<{ success: boolean; error?: string }>;
  checkActivationStatus: (email?: string) => Promise<{ activated: boolean; emailVerified: boolean }>;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  activities: FarmActivity[];
  quarantineRecords: QuarantineRecord[];
  logActivity: (
    action: string,
    category: FarmActivity['category'],
    details?: string,
    actorOverride?: { name?: string; role?: UserRole; actionType?: 'completed' | 'reported' }
  ) => Promise<void>;
  deleteActivity: (id: string) => Promise<void>;
  isolateGoatToQuarantine: (
    goatIdOrTag: string,
    reason: string,
    penLocation: string,
    durationDays: number,
    notes?: string
  ) => Promise<void>;
  releaseGoatFromQuarantine: (quarantineId: string, goatTag: string, targetGroup?: string) => Promise<void>;
  bulkReleaseFromQuarantine: (
    items: {
      quarantineId?: string;
      goatId: string;
      goatTag: string;
      targetGroup?: string;
      examiner?: string;
      targetPen?: string;
      notes?: string;
    }[]
  ) => Promise<void>;
  updateQuarantineRoutine: (
    goatTagOrId: string,
    routineId: string,
    completed: boolean,
    administeredBy?: string,
    notes?: string
  ) => Promise<void>;
  bulkUpdateQuarantineRoutines: (
    goatTagsOrIds: string[],
    routineIds: string[],
    completed: boolean,
    administeredBy?: string,
    notes?: string
  ) => Promise<void>;
  farmTasks: FarmTaskItem[];
  addFarmTask: (task: Omit<FarmTaskItem, 'id' | 'created_at'>) => Promise<void>;
  toggleTaskDone: (taskId: string, isDone: boolean, title?: string, actorName?: string) => Promise<void>;
  deleteFarmTask: (taskId: string) => Promise<void>;
  doeFlushingRecords: DoeFlushingRecord[];
  buckConditioningRecords: BuckConditioningRecord[];
  addDoeFlushingRecord: (record: Omit<DoeFlushingRecord, 'id' | 'created_at'>) => Promise<void>;
  updateDoeFlushingRecord: (id: string, updates: Partial<DoeFlushingRecord>) => Promise<void>;
  deleteDoeFlushingRecord: (id: string) => Promise<void>;
  addBuckConditioningRecord: (record: Omit<BuckConditioningRecord, 'id' | 'created_at'>) => Promise<void>;
  updateBuckConditioningRecord: (id: string, updates: Partial<BuckConditioningRecord>) => Promise<void>;
  deleteBuckConditioningRecord: (id: string) => Promise<void>;
  vaccinationEvents: VaccinationEvent[];
  addVaccinationEvent: (data: Omit<VaccinationEvent, 'id' | 'created_at'>) => Promise<VaccinationEvent>;
  updateVaccinationEvent: (id: string, updates: Partial<VaccinationEvent>) => Promise<void>;
  deleteVaccinationEvent: (id: string) => Promise<void>;
  suppliers: SupplierRecord[];
  addSupplier: (supplier: Omit<SupplierRecord, 'id' | 'created_at'>) => Promise<SupplierRecord>;
  updateSupplier: (id: string, updates: Partial<SupplierRecord>) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  supplyTransactions: SupplyTransactionRecord[];
  addSupplyTransaction: (
    tx: Omit<SupplyTransactionRecord, 'id' | 'created_at'>,
    options?: {
      recordExpense?: boolean;
      feedCategory?: string;
      inputCategory?: string;
      minThreshold?: number;
      storageLocation?: string;
    }
  ) => Promise<SupplyTransactionRecord>;
  deleteSupplyTransaction: (id: string) => Promise<void>;
  dailyReports: DailyReportRecord[];
  submitDailyReport: (report: Omit<DailyReportRecord, 'id' | 'created_at'>) => Promise<void>;
  acknowledgeDailyReport: (reportId: string) => Promise<void>;
  carryOverTask: (taskId: string, reason?: string) => Promise<void>;
  remindReporter: (role: 'Staff' | 'Vet') => Promise<void>;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

export const FarmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isFirebaseActive, setIsFirebaseActive] = useState<boolean>(false);
  const [recordsLoaded, setRecordsLoaded] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(() => new Date());

  // Demo mode flag (strictly false unless explicitly entered)
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  // Helper to retrieve canonical Lula Farm operational records (Strictly empty unless entered by user)
  const getInitialFarmDataset = () => {
    try {
      const raw = safeGetItem('sgm_farm_canonical_records');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) {
          // Filter out mock IDs if present
          const isReal = (item: any) => item && !String(item.id || '').startsWith('mock-');
          return {
            goats: Array.isArray(parsed.goats) ? parsed.goats.filter(isReal) : [],
            breeding: Array.isArray(parsed.breeding) ? parsed.breeding.filter(isReal) : [],
            health: Array.isArray(parsed.health) ? parsed.health.filter(isReal) : [],
            sales: Array.isArray(parsed.sales) ? parsed.sales.filter(isReal) : [],
            expenses: Array.isArray(parsed.expenses) ? parsed.expenses.filter(isReal) : [],
            workers: Array.isArray(parsed.workers) ? parsed.workers.filter(isReal) : [],
            milk: Array.isArray(parsed.milk) ? parsed.milk.filter(isReal) : [],
            feeds: Array.isArray(parsed.feeds) ? parsed.feeds.filter(isReal) : [],
            fodder: Array.isArray(parsed.fodder) ? parsed.fodder.filter(isReal) : [],
            medications: Array.isArray(parsed.medications) ? parsed.medications.filter(isReal) : [],
            machinery: Array.isArray(parsed.machinery) ? parsed.machinery.filter(isReal) : [],
            farm_inputs: Array.isArray(parsed.farm_inputs) ? parsed.farm_inputs.filter(isReal) : [],
            stock_movements: Array.isArray(parsed.stock_movements) ? parsed.stock_movements.filter(isReal) : [],
            kid_growth: Array.isArray(parsed.kid_growth) ? parsed.kid_growth.filter(isReal) : [],
            mortalities: Array.isArray(parsed.mortalities) ? parsed.mortalities.filter(isReal) : [],
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      goats: [],
      breeding: [],
      health: [],
      sales: [],
      expenses: [],
      workers: [],
      milk: [],
      feeds: [],
      fodder: [],
      medications: [],
      machinery: [],
      farm_inputs: [],
      stock_movements: [],
      kid_growth: [],
      mortalities: [],
    };
  };

  const initialFarmData = getInitialFarmDataset();

  // User state: starts with logged in session or initialFarmUser (Blasio Ochieng - Owner)
  const [user, setUser] = useState<FarmUser | null>(() => {
    try {
      const saved = localStorage.getItem('sgm_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.email || parsed.uid)) return parsed;
      }
    } catch {
      // ignore
    }
    return initialFarmUser;
  });

  // Herd and farm records helper for cached local data strictly scoped to a specific user UID
  const getInitialSaved = (field: string, targetUid?: string | null) => {
    try {
      const uid = targetUid !== undefined ? targetUid : null;
      if (!uid) return null;

      const raw = safeGetItem(`sgm_records_${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed[field])) {
          const list = parsed[field];
          const seen = new Set<string>();
          return list.filter((item: any) => {
            if (!item) return false;
            const itemId = item.id || item.tag_number || item._id;
            if (itemId && seen.has(itemId)) return false;
            if (itemId) seen.add(itemId);
            return true;
          });
        }
      }
    } catch {
      // ignore
    }
    return null;
  };

  const [goats, setGoats] = useState<GoatRecord[]>(() => initialFarmData.goats);
  const goatsRef = useRef<GoatRecord[]>(goats);
  goatsRef.current = goats;
  const [breeding, setBreeding] = useState<BreedingRecord[]>(() => initialFarmData.breeding);
  const [health, setHealth] = useState<HealthRecord[]>(() => initialFarmData.health);
  const [sales, setSales] = useState<SaleRecord[]>(() => initialFarmData.sales);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => initialFarmData.expenses);
  const [workers, setWorkers] = useState<WorkerRecord[]>(() => initialFarmData.workers);

  // Role-Based Access Control (RBAC): Owner, Manager, Staff
  const [activeRole, setActiveRoleState] = useState<UserRole>(() => {
    try {
      const saved = localStorage.getItem('sgm_active_role');
      if (saved === 'Owner' || saved === 'Vet' || saved === 'Staff') {
        return saved as UserRole;
      }
    } catch {
      // ignore
    }
    return 'Owner';
  });

  const [activeStaffUser, setActiveStaffUserState] = useState<WorkerRecord | null>(() => {
    try {
      const saved = localStorage.getItem('sgm_active_staff_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const setActiveRole = (role: UserRole) => {
    setActiveRoleState(role);
    try {
      localStorage.setItem('sgm_active_role', role);
      if (role === 'Owner') {
        localStorage.setItem('sgm_owner_last_login', new Date().toISOString());
      }
    } catch {
      // ignore
    }
  };

  const setActiveStaffUser = (worker: WorkerRecord | null) => {
    setActiveStaffUserState(worker);
    if (worker) {
      const role = worker.role || 'Staff';
      setActiveRole(role);
      const nowIso = new Date().toISOString();
      const updatedWorker = { ...worker, last_login: nowIso, is_online: true };
      try {
        localStorage.setItem('sgm_active_staff_user', JSON.stringify(updatedWorker));
      } catch {
        // ignore
      }
      setWorkers(prev => prev.map(w => w.id === worker.id ? { ...w, last_login: nowIso, is_online: true } : w));
    } else {
      try {
        localStorage.removeItem('sgm_active_staff_user');
      } catch {
        // ignore
      }
    }
  };

  const [milk, setMilk] = useState<MilkRecord[]>(() => initialFarmData.milk);
  const [feeds, setFeeds] = useState<FeedRecord[]>(() => initialFarmData.feeds);
  const [medications, setMedications] = useState<MedicationRecord[]>(() => initialFarmData.medications);
  const [fodder, setFodder] = useState<FodderRecord[]>(() => initialFarmData.fodder);
  const [mortalities, setMortalities] = useState<MortalityRecord[]>(() => initialFarmData.mortalities);
  const [machinery, setMachinery] = useState<MachineryRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_machinery');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [farmInputs, setFarmInputs] = useState<FarmInputRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_farm_inputs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_stock_movements');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [doeFlushingRecords, setDoeFlushingRecords] = useState<DoeFlushingRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_doe_flushing_records');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [buckConditioningRecords, setBuckConditioningRecords] = useState<BuckConditioningRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_buck_conditioning_records');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [vaccinationEvents, setVaccinationEvents] = useState<VaccinationEvent[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_vaccination_events_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((e: any) => !String(e.id || '').startsWith('vac-evt-00'));
      }
    } catch {}
    return [];
  });

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_farm_suppliers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(s => !['sup-unga-01', 'sup-kseed-02', 'sup-bimeda-03', 'sup-baraka-04'].includes(s.id));
        }
      }
    } catch {}
    return [];
  });

  const [supplyTransactions, setSupplyTransactions] = useState<SupplyTransactionRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_supply_transactions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [activities, setActivities] = useState<FarmActivity[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_farm_activities');
      const parsed: FarmActivity[] = saved ? JSON.parse(saved) : [];
      const localDelKey = 'sgm_deleted_record_ids';
      const localDel: string[] = JSON.parse(localStorage.getItem(localDelKey) || '[]');
      const delSet = new Set(localDel.map(s => String(s).toLowerCase()));
      return parsed.filter(a => {
        const idLower = String(a.id || '').toLowerCase();
        return (
          !delSet.has(idLower) &&
          !delSet.has(`activities:${idLower}`) &&
          !delSet.has(idLower.replace('act-', '')) &&
          !delSet.has(`activities:${idLower.replace('act-', '')}`)
        );
      });
    } catch {
      return [];
    }
  });

  const [quarantineRecords, setQuarantineRecords] = useState<QuarantineRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_farm_quarantine');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const quarantineRecordsRef = useRef<QuarantineRecord[]>(quarantineRecords);
  quarantineRecordsRef.current = quarantineRecords;

  const [farmTasks, setFarmTasks] = useState<FarmTaskItem[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_farm_tasks_list');
      const loaded: FarmTaskItem[] = saved ? JSON.parse(saved) : [];
      const todayStr = new Date().toISOString().split('T')[0];
      const sanitizedLoaded = loaded.filter(t => {
        if (!t) return false;
        const titleLower = (t.title || '').trim().toLowerCase();
        if (titleLower === 'farm task' || titleLower === 'sample task' || titleLower === 'test task') return false;
        const descLower = (t.description || '').toLowerCase();
        const isQuar =
          titleLower.includes('quarantine') ||
          descLower.includes('quarantine') ||
          (t.id || '').includes('quarantine') ||
          (t.id || '').startsWith('tsk-q-');
        if (isQuar) {
          return (t.title || '').startsWith('Quarantine activity day ') && t.due_date === todayStr;
        }
        return true;
      });
      const dailyChores = getDailyFarmOperationTasks(todayStr, false);
      const existingTitles = new Set(sanitizedLoaded.map(t => (t.title || '').trim().toLowerCase()));
      const toAdd = dailyChores.filter(c => !existingTitles.has((c.title || '').trim().toLowerCase()));
      return toAdd.length > 0 ? [...toAdd, ...sanitizedLoaded] : sanitizedLoaded;
    } catch {
      return getDailyFarmOperationTasks(new Date().toISOString().split('T')[0], false);
    }
  });

  const [dailyReports, setDailyReports] = useState<DailyReportRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_daily_reports');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out legacy dummy/mock reports
          return parsed.filter(
            r =>
              !r.notes?.includes('Rain started at noon') &&
              !r.reported_issues?.includes('Goat 014 off feed') &&
              !r.incomplete_reasons?.['tsk-clean-pens']
          );
        }
      }
    } catch {}
    return [];
  });

  // Helper to validate and sanitize kid growth records, eliminating corrupt phantom rows
  const sanitizeKidRecords = (records: any[]): KidGrowthRecord[] => {
    if (!Array.isArray(records)) return [];
    return records
      .filter(k => k && typeof k === 'object')
      .map(val => {
        const kidTag = (val.kid_tag || val.tag_number || val.tag || '').trim().toUpperCase();
        if (!kidTag) return null; // strictly exclude records with no tag!

        const dob = val.dob || val.date_of_birth || val.birth_date || '';
        const parsedBirthWt =
          val.birth_weight_kg !== undefined && val.birth_weight_kg !== null && val.birth_weight_kg !== '' && !isNaN(Number(val.birth_weight_kg)) && Number(val.birth_weight_kg) > 0
            ? Number(val.birth_weight_kg)
            : val.weight_kg !== undefined && val.weight_kg !== null && val.weight_kg !== '' && !isNaN(Number(val.weight_kg)) && Number(val.weight_kg) > 0
            ? Number(val.weight_kg)
            : undefined;
        return {
          id: val.id || 'kid-' + Math.random().toString(36).slice(2, 7),
          kid_tag: kidTag,
          kid_name: val.kid_name || val.name || '',
          gender: (val.gender === 'Female' || val.gender === 'Male' ? val.gender : '') as any,
          breed: val.breed || '',
          dob: dob,
          dam_tag: val.dam_tag || '',
          dam_name: val.dam_name || '',
          sire_tag: val.sire_tag || '',
          sire_name: val.sire_name || '',
          birth_weight_kg: parsedBirthWt,
          thirty_day_weight_kg:
            val.thirty_day_weight_kg !== undefined && val.thirty_day_weight_kg !== null && !isNaN(Number(val.thirty_day_weight_kg))
              ? Number(val.thirty_day_weight_kg)
              : undefined,
          weaning_date: val.weaning_date || '',
          weaning_weight_kg:
            val.weaning_weight_kg !== undefined && val.weaning_weight_kg !== null && !isNaN(Number(val.weaning_weight_kg))
              ? Number(val.weaning_weight_kg)
              : undefined,
          target_weaning_weight_kg:
            val.target_weaning_weight_kg !== undefined && val.target_weaning_weight_kg !== null && !isNaN(Number(val.target_weaning_weight_kg))
              ? Number(val.target_weaning_weight_kg)
              : 15.0,
          adg_grams_per_day:
            val.adg_grams_per_day !== undefined && val.adg_grams_per_day !== null && !isNaN(Number(val.adg_grams_per_day))
              ? Number(val.adg_grams_per_day)
              : undefined,
          status: (['Nursing', 'Weaned', 'Sold', 'Retained', 'Dead'].includes(val.status) ? val.status : 'Nursing') as ('Nursing' | 'Weaned' | 'Sold' | 'Retained' | 'Dead'),
          notes: val.notes || '',
          created_at: val.created_at || new Date().toISOString(),
        };
      })
      .filter(Boolean) as KidGrowthRecord[];
  };

  const [kidGrowthRecords, setKidGrowthRecords] = useState<KidGrowthRecord[]>([]);

  // Ref to track active UID to avoid stale closures
  const activeUidRef = useRef<string | null>(null);
  activeUidRef.current = firebaseUser?.uid || (typeof localStorage !== 'undefined' ? localStorage.getItem('sgm_primary_farm_uid') : null) || 'usr-one-farm';

  // Monitor browser network online/offline state
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (firebaseUser) {
        setSyncStatus('connecting');
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('local_fallback');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [firebaseUser]);

  // Monitor connection to Firebase RTDB server
  useEffect(() => {
    const connectedRef = ref(rtdb, '.info/connected');
    const unsubscribe = onValue(connectedRef, snap => {
      const isConnected = snap.val() === true;
      if (isConnected) {
        setIsFirebaseActive(true);
        if (firebaseUser) {
          setSyncStatus('connected');
          setLastSyncedAt(new Date());
        }
      } else {
        if (!navigator.onLine) {
          setIsOnline(false);
          setSyncStatus('local_fallback');
        } else if (firebaseUser) {
          setSyncStatus('connecting');
        }
      }
    }, err => {
      console.warn('Firebase RTDB .info/connected warning:', err.message);
    });

    return () => unsubscribe();
  }, [firebaseUser]);

  // Helper to safely execute async promises with a strict timeout to prevent indefinite hangs
  const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> => {
    return Promise.race([
      promise,
      new Promise<T>(resolve => setTimeout(() => resolve(fallback), ms))
    ]);
  };

  // Hard safety fallback: guarantee authLoading never lingers indefinitely on initial load
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      setAuthLoading(false);
    }, 800);
    return () => clearTimeout(safetyTimer);
  }, []);

  // Auto-populate daily operational farm tasks (feeding, pen cleaning, kid feeding, evening lockdown, and per-day quarantine activity)
  useEffect(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const activeQuarantined = goats.filter(g => {
      const st = (g.status || '').toLowerCase().trim();
      if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(g.death_date)) return false;
      return g.status === 'Quarantine';
    });
    const dailyChores = getDailyFarmOperationTasks(todayStr, activeQuarantined);

    setFarmTasks(prev => {
      // Clean out obsolete individual quarantine tasks, legacy 7-day/14-day tasks, and future quarantine tasks
      const obsoleteTaskIds: string[] = [];
      const sanitizedPrev = prev.filter(t => {
        if (!t) return false;
        const titleLower = (t.title || '').toLowerCase();
        const descLower = (t.description || '').toLowerCase();
        const isQuar =
          titleLower.includes('quarantine') ||
          descLower.includes('quarantine') ||
          (t.id || '').includes('quarantine') ||
          (t.id || '').startsWith('tsk-q-');

        if (isQuar) {
          const isTodayUnified = (t.title || '').startsWith('Quarantine activity day ') && t.due_date === todayStr;
          if (!isTodayUnified) {
            obsoleteTaskIds.push(t.id);
            return false;
          }
        }
        return true;
      });

      // Asynchronously purge obsolete tasks from RTDB
      obsoleteTaskIds.forEach(id => {
        remove(ref(rtdb, `farm_tasks/${id}`)).catch(() => {});
      });

      const existingIds = new Set(sanitizedPrev.map(t => t.id));
      const toAdd = dailyChores.filter(c => !existingIds.has(c.id));
      if (toAdd.length === 0 && sanitizedPrev.length === prev.length) return prev;
      const updated = [...toAdd, ...sanitizedPrev];
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      toAdd.forEach(t => {
        syncWriteToRtdb('farm_tasks', t.id, t).catch(() => {});
      });
      return updated;
    });
  }, [goats]);

  // Helper to safely cache user profile without hitting quota limit or crashing on QuotaExceededError
  const cacheUserProfileLocally = (profile: FarmUser, uid?: string) => {
    try {
      const sanitized = sanitizeProfileForLocalCache(profile);
      const jsonStr = JSON.stringify(sanitized);
      safeSetItem('sgm_user', jsonStr);
      const effectiveUid = uid || profile.uid;
      if (effectiveUid) {
        safeSetItem(`sgm_profile_${effectiveUid}`, jsonStr);
      }
    } catch (err) {
      console.warn('cacheUserProfileLocally notice:', err);
    }
  };

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      setFirebaseUser(fbUser);
      setAuthLoading(false);

      if (fbUser) {
        setIsDemoMode(false);
        try {
          localStorage.removeItem('sgm_is_demo');
        } catch {
          // ignore
        }
        setIsFirebaseActive(true);
        setSyncStatus('connecting');

        // Retrieve cached profile for this user UID or email first so profile details are never lost on reload or re-login
        const prefix = (fbUser.email || 'Farm').split('@')[0];
        let defaultFarmName = fbUser.displayName || (prefix.charAt(0).toUpperCase() + prefix.slice(1) + ' Goat Farm');
        let initialCachedUser: FarmUser | null = null;
        try {
          const userEmail = (fbUser.email || '').trim().toLowerCase();
          const cached =
            localStorage.getItem(`sgm_profile_${fbUser.uid}`) ||
            (userEmail ? localStorage.getItem(`sgm_profile_email_${userEmail}`) : null) ||
            localStorage.getItem('sgm_user');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && (parsed.uid === fbUser.uid || (userEmail && parsed.email?.toLowerCase() === userEmail))) {
              initialCachedUser = parsed;
              defaultFarmName = parsed.farm_name || defaultFarmName;
            }
          }
        } catch {
          // ignore
        }

        const immediateUser: FarmUser = {
          uid: fbUser.uid,
          email: fbUser.email || initialCachedUser?.email || '',
          farm_name: initialCachedUser?.farm_name || defaultFarmName,
          owner_name: initialCachedUser?.owner_name || '',
          location: initialCachedUser?.location || '',
          farm_size: initialCachedUser?.farm_size || '',
          primary_breed: initialCachedUser?.primary_breed || '',
          phone: initialCachedUser?.phone || '',
          bio: initialCachedUser?.bio || '',
          production_focus: initialCachedUser?.production_focus || '',
          grazing_system: initialCachedUser?.grazing_system || '',
          founded_year: initialCachedUser?.founded_year || '',
          established_year: initialCachedUser?.established_year || initialCachedUser?.founded_year || '',
          established_date: initialCachedUser?.established_date || '',
          logo_url: initialCachedUser?.logo_url || '',
          created_at: initialCachedUser?.created_at || new Date().toISOString(),
        };

        setUser(immediateUser);
        cacheUserProfileLocally(immediateUser, fbUser.uid);

        // Load cached records immediately while RTDB listener syncs live updates
        const canonicalFallback = getInitialFarmDataset();
        const savedGoats = getInitialSaved('goats', fbUser.uid) ?? canonicalFallback.goats;
        const savedBreeding = getInitialSaved('breeding', fbUser.uid) ?? canonicalFallback.breeding;
        const savedHealth = getInitialSaved('health', fbUser.uid) ?? canonicalFallback.health;
        const savedSales = getInitialSaved('sales', fbUser.uid) ?? canonicalFallback.sales;
        const savedExpenses = getInitialSaved('expenses', fbUser.uid) ?? canonicalFallback.expenses;
        const savedWorkers = getInitialSaved('workers', fbUser.uid) ?? canonicalFallback.workers;
        const savedMilk = getInitialSaved('milk', fbUser.uid) ?? canonicalFallback.milk;
        const savedFeeds = getInitialSaved('feeds', fbUser.uid) ?? canonicalFallback.feeds;
        const savedMeds = getInitialSaved('medications', fbUser.uid) ?? canonicalFallback.medications;
        const savedKidGrowth = getInitialSaved('kid_growth', fbUser.uid) ?? canonicalFallback.kid_growth;
        const savedFodder = getInitialSaved('fodder', fbUser.uid) ?? canonicalFallback.fodder;
        const savedMortalities = getInitialSaved('mortalities', fbUser.uid) ?? canonicalFallback.mortalities;

        setGoats(savedGoats || []);
        setBreeding(savedBreeding || []);
        setHealth(savedHealth || []);
        setSales(savedSales || []);
        setExpenses(savedExpenses || []);
        setWorkers(savedWorkers || []);
        setMilk(savedMilk || []);
        setFeeds(savedFeeds || []);
        setMedications(savedMeds || []);
        setKidGrowthRecords(savedKidGrowth ? sanitizeKidRecords(savedKidGrowth) : []);
        setFodder(savedFodder || []);
        setMortalities(savedMortalities || []);

        const hasLocalData = Boolean(
          (savedGoats && savedGoats.length > 0) ||
          (savedBreeding && savedBreeding.length > 0) ||
          (savedHealth && savedHealth.length > 0) ||
          (savedFeeds && savedFeeds.length > 0) ||
          (savedSales && savedSales.length > 0) ||
          (savedExpenses && savedExpenses.length > 0) ||
          (savedMilk && savedMilk.length > 0) ||
          (savedMeds && savedMeds.length > 0) ||
          (savedFodder && savedFodder.length > 0) ||
          (savedMortalities && savedMortalities.length > 0)
        );
        if (hasLocalData) {
          setRecordsLoaded(true);
        }

        // Fetch user profile from RTDB in parallel
        try {
          const [userProfRes, altProfRes] = await Promise.allSettled([
            withTimeout(get(ref(rtdb, `users/${fbUser.uid}/user_profile`)), 2000, null as any),
            withTimeout(get(ref(rtdb, `users/${fbUser.uid}/profile`)), 2000, null as any),
          ]);

          const profileSnap = userProfRes.status === 'fulfilled' ? userProfRes.value : null;
          const altSnap = altProfRes.status === 'fulfilled' ? altProfRes.value : null;
          let val = profileSnap && profileSnap.exists() ? profileSnap.val() : null;
          if (!val && altSnap && altSnap.exists()) {
            val = altSnap.val();
          }

          if (val) {
            const resolvedFarmName = val.farm_name || val.farmName || fbUser.displayName || immediateUser.farm_name || defaultFarmName;
            const currentProfile: FarmUser = {
              ...immediateUser,
              uid: fbUser.uid,
              email: fbUser.email || val.email || immediateUser.email,
              farm_name: resolvedFarmName,
              owner_name: val.owner_name || val.ownerName || immediateUser.owner_name || '',
              location: val.location || val.county || immediateUser.location || '',
              farm_size: val.farm_size || val.farmSize || immediateUser.farm_size || '',
              primary_breed: val.primary_breed || val.primaryBreed || immediateUser.primary_breed || '',
              phone: val.phone || val.phoneNumber || immediateUser.phone || '',
              bio: val.bio || immediateUser.bio || '',
              production_focus: val.production_focus || val.productionFocus || immediateUser.production_focus || '',
              grazing_system: val.grazing_system || val.grazingSystem || immediateUser.grazing_system || '',
              founded_year: val.founded_year || val.foundedYear || val.established_year || immediateUser.founded_year || '',
              established_year: val.established_year || val.establishedYear || val.founded_year || val.foundedYear || immediateUser.established_year || '',
              established_date: val.established_date || val.establishedDate || immediateUser.established_date || '',
              logo_url: val.logo_url || val.logoUrl || immediateUser.logo_url || '',
              created_at: val.created_at || immediateUser.created_at,
            };

            setUser(currentProfile);
            cacheUserProfileLocally(currentProfile, fbUser.uid);
          }
        } catch (err: any) {
          console.warn('Firebase profile fetch notice:', err.message);
        }
      } else {
        // No active Firebase User session: Check if active staff, manager, or owner profile exists locally
        const storedStaff = localStorage.getItem('sgm_active_staff_user');
        const storedUser = localStorage.getItem('sgm_user');
        const storedRole = (localStorage.getItem('sgm_active_role') as UserRole) || 'Owner';

        if (storedStaff || storedUser) {
          if (storedStaff) {
            try {
              const parsedStaff = JSON.parse(storedStaff);
              setActiveStaffUserState(parsedStaff);
              setActiveRoleState(parsedStaff.role || 'Staff');
            } catch {}
          } else {
            setActiveRoleState(storedRole);
          }
          let effectiveUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
          if (storedUser) {
            try {
              const parsedUser = JSON.parse(storedUser);
              setUser(parsedUser);
              if (parsedUser.uid) effectiveUid = parsedUser.uid;
            } catch {}
          }
          const savedGoats = getInitialSaved('goats', effectiveUid);
          const savedBreeding = getInitialSaved('breeding', effectiveUid);
          const savedSales = getInitialSaved('sales', effectiveUid);
          const savedExpenses = getInitialSaved('expenses', effectiveUid);
          const savedWorkers = getInitialSaved('workers', effectiveUid);
          const savedMeds = getInitialSaved('medications', effectiveUid);
          const savedFodder = getInitialSaved('fodder', effectiveUid);
          const savedMortalities = getInitialSaved('mortalities', effectiveUid);

          setGoats(savedGoats || []);
          setBreeding(savedBreeding || []);
          const savedHealth = getInitialSaved('health', effectiveUid);
          setHealth(savedHealth || []);
          setSales(savedSales || []);
          setExpenses(savedExpenses || []);
          setWorkers(savedWorkers || []);
          const savedMilk = getInitialSaved('milk', effectiveUid);
          setMilk(savedMilk || []);
          const savedFeeds = getInitialSaved('feeds', effectiveUid);
          setFeeds(savedFeeds || []);
          setMedications(savedMeds || []);
          const savedKidGrowth = getInitialSaved('kid_growth', effectiveUid);
          setKidGrowthRecords(sanitizeKidRecords(savedKidGrowth || []));
          setFodder(savedFodder || []);
          setMortalities(savedMortalities || []);
          const hasLocalData = (savedGoats && savedGoats.length > 0) || (savedFeeds && savedFeeds.length > 0);
          setSyncStatus('connected');
          if (hasLocalData) {
            setRecordsLoaded(true);
          }

          const ensureAnon = async () => {
            try {
              if (!auth.currentUser) {
                await withTimeout(signInAnonymously(auth), 2000, null as any).catch(() => {});
              }
            } catch (err) {
              console.warn('Initial RTDB auth notice:', err);
            }
          };
          ensureAnon();
        } else {
          setFirebaseUser(null);
          setUser(null);
          setIsDemoMode(false);
          setSyncStatus('local_fallback');
          setRecordsLoaded(true);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Central helper to parse and apply database snapshot to state and local storage
  const applyDatabaseSnapshot = (userData: any, uid: string) => {
    if (!userData || Object.keys(userData).length === 0) {
      // Newly added or empty account in database: set all records to empty arrays
      setGoats([]);
      setBreeding([]);
      setHealth([]);
      setSales([]);
      setExpenses([]);
      setWorkers([]);
      setMilk([]);
      setFeeds([]);
      setMedications([]);
      setKidGrowthRecords([]);
      setFodder([]);
      setMortalities([]);
      persistRecordsLocally(uid, {
        goats: [],
        breeding: [],
        health: [],
        sales: [],
        expenses: [],
        workers: [],
        milk: [],
        feeds: [],
        medications: [],
        kid_growth: [],
        fodder: [],
        mortalities: [],
      });
      return;
    }

    // Sync full profile if present
    let profile = userData.user_profile || userData.profile || userData.farm_profile;
    if (!profile && userData.users && typeof userData.users === 'object') {
      for (const [uId, uVal] of Object.entries(userData.users)) {
        const u = uVal as any;
        if (u?.profile || u?.user_profile) {
          const candidate = u.profile || u.user_profile;
          if (
            uId === uid ||
            candidate.email?.toLowerCase() === 'ochiengblasio@gmail.com' ||
            candidate.email?.toLowerCase() === 'farmlula7@gmail.com' ||
            candidate.owner_name?.toLowerCase().includes('blasio')
          ) {
            profile = candidate;
            break;
          }
          if (!profile) profile = candidate;
        }
      }
    }

    if (profile) {
      const cloudFarmName = profile.farm_name || profile.farmName || 'Lula Farm';
      setUser(prev => {
        const updated: FarmUser = {
          uid: prev?.uid || uid,
          email: profile.email || prev?.email || firebaseUser?.email || '',
          farm_name: cloudFarmName,
          owner_name: profile.owner_name || profile.ownerName || prev?.owner_name || '',
          location: profile.location || profile.county || prev?.location || '',
          farm_size: profile.farm_size || profile.farmSize || prev?.farm_size || '',
          primary_breed: profile.primary_breed || profile.primaryBreed || prev?.primary_breed || '',
          phone: profile.phone || profile.phoneNumber || prev?.phone || '',
          bio: profile.bio || prev?.bio || '',
          production_focus: profile.production_focus || profile.productionFocus || prev?.production_focus || '',
          grazing_system: profile.grazing_system || profile.grazingSystem || prev?.grazing_system || '',
          founded_year: profile.founded_year || profile.foundedYear || profile.established_year || prev?.founded_year || '',
          established_year: profile.established_year || profile.establishedYear || profile.founded_year || profile.foundedYear || prev?.established_year || '',
          established_date: profile.established_date || profile.establishedDate || prev?.established_date || '',
          logo_url: profile.logo_url || profile.logoUrl || prev?.logo_url || '',
          created_at: profile.created_at || prev?.created_at || new Date().toISOString(),
        };
        cacheUserProfileLocally(updated, uid);
        return updated;
      });
    }

    // Consolidated entity extractor for ONE FARM:
    // Merges data found at root (/goats, /feeds), inside records (/records/goats), inside farm (/farm/records/goats), or user paths
    const mergeRawEntity = (key: string, aliasKeys: string[] = []): any => {
      const merged: Record<string, any> = {};
      let foundAny = false;

      const collect = (source: any, isAuthoritative: boolean = false) => {
        if (!source || typeof source !== 'object') return;
        foundAny = true;
        const entries: [string, any][] = Array.isArray(source)
          ? source.map((item, idx) => [(item as any)?.id || `item_${idx}`, item])
          : Object.entries(source);

        entries.forEach(([k, item]) => {
          if (!item) return;
          if (typeof item === 'object') {
            const itemId = (item as any).id || k;
            const existing = merged[k] || merged[itemId];

            if (existing) {
              const existingQty = existing.quantity !== undefined ? Number(existing.quantity) : undefined;
              const incomingQty = (item as any).quantity !== undefined ? Number((item as any).quantity) : undefined;

              const existingRestock = String(existing.last_restocked || existing.updated_at || existing.date || '');
              const incomingRestock = String((item as any).last_restocked || (item as any).updated_at || (item as any).date || '');

              let resolvedQty = existing.quantity;

              if (incomingQty !== undefined && existingQty !== undefined) {
                if (isAuthoritative) {
                  // Authoritative farm-wide update (root, owner node, canonical records):
                  // If incoming has a positive balance or newer restock date, take incoming
                  if (incomingQty > 0 || incomingRestock >= existingRestock) {
                    resolvedQty = incomingQty;
                  } else if (existingQty > 0 && incomingQty === 0 && (!incomingRestock || existingRestock > incomingRestock)) {
                    // Prevent a stale 0 from wiping out a recent restock
                    resolvedQty = existingQty;
                  } else {
                    resolvedQty = incomingQty;
                  }
                } else {
                  // Non-authoritative (per-user node):
                  // Never let a per-user 0 overwrite an existing positive restocked stock!
                  if (existingQty > 0 && incomingQty === 0) {
                    resolvedQty = existingQty;
                  } else if (incomingQty > 0 && incomingRestock > existingRestock) {
                    resolvedQty = incomingQty;
                  }
                }
              } else if (incomingQty !== undefined) {
                resolvedQty = incomingQty;
              }

              merged[k] = {
                ...existing,
                ...item,
                id: itemId,
                quantity: resolvedQty,
              };
              if (itemId !== k) {
                merged[itemId] = merged[k];
              }
            } else {
              merged[k] = { ...item, id: itemId };
              if (itemId !== k) {
                merged[itemId] = merged[k];
              }
            }
          } else if (item != null) {
            merged[k] = item;
          }
        });
      };

      // 1. Scoped to the authenticated farm user node FIRST (baseline/fallback):
      if (userData.users && typeof userData.users === 'object') {
        const targetUser = userData.users[uid];
        if (targetUser && typeof targetUser === 'object') {
          if (targetUser.records) {
            collect(targetUser.records[key], false);
            aliasKeys.forEach(a => collect(targetUser.records[a], false));
          }
          collect(targetUser[key], false);
          aliasKeys.forEach(a => collect(targetUser[a], false));
        }
      }

      // 2. Direct root node (Authoritative farm data)
      collect(userData[key], true);
      aliasKeys.forEach(a => collect(userData[a], true));

      // 3. userData.records container (Authoritative farm records)
      if (userData.records) {
        collect(userData.records[key], true);
        aliasKeys.forEach(a => collect(userData.records[a], true));
      }

      // 4. userData.farm?.records (Authoritative farm container)
      if (userData.farm?.records) {
        collect(userData.farm.records[key], true);
        aliasKeys.forEach(a => collect(userData.farm.records[a], true));
      }

      // 5. Canonical Owner records node (Authoritative fallback if owner restocked)
      const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
      if (userData.users && userData.users[canonicalOwnerUid]) {
        const ownerNode = userData.users[canonicalOwnerUid];
        if (ownerNode && typeof ownerNode === 'object') {
          if (ownerNode.records) {
            collect(ownerNode.records[key], true);
            aliasKeys.forEach(a => collect(ownerNode.records[a], true));
          }
          collect(ownerNode[key], true);
          aliasKeys.forEach(a => collect(ownerNode[a], true));
        }
      }

      // 6. Common shared farm records node (users/one_farm/records)
      if (userData.users && userData.users['one_farm']) {
        const oneFarmNode = userData.users['one_farm'];
        if (oneFarmNode && typeof oneFarmNode === 'object') {
          if (oneFarmNode.records) {
            collect(oneFarmNode.records[key], true);
            aliasKeys.forEach(a => collect(oneFarmNode.records[a], true));
          }
          collect(oneFarmNode[key], true);
          aliasKeys.forEach(a => collect(oneFarmNode[a], true));
        }
      }

      return foundAny && Object.keys(merged).length > 0 ? merged : null;
    };

    // Collect deleted records tombstones from RTDB and local storage
    const rawDeletedRecords = mergeRawEntity('deleted_records', ['deleted_items']);
    const deletedRecordsSet = new Set<string>();
    try {
      const localDel = JSON.parse(localStorage.getItem('sgm_deleted_record_ids') || '[]');
      if (Array.isArray(localDel)) {
        localDel.forEach(d => {
          if (d) deletedRecordsSet.add(String(d).toLowerCase());
        });
      }
      const localDelInv = JSON.parse(localStorage.getItem('sgm_deleted_inventory') || '[]');
      if (Array.isArray(localDelInv)) {
        localDelInv.forEach(d => {
          if (d) deletedRecordsSet.add(String(d).toLowerCase());
        });
      }
    } catch {}

    const addDeletedId = (val: any) => {
      if (!val) return;
      const str = String(val).toLowerCase().trim();
      if (
        str &&
        str !== 'sales' &&
        str !== 'expenses' &&
        str !== 'health' &&
        str !== 'mortalities' &&
        str !== 'goats' &&
        str !== 'breeding' &&
        str !== 'workers' &&
        str !== 'feeds' &&
        str !== 'medications' &&
        str !== 'machinery' &&
        str !== 'farm_inputs' &&
        str !== 'stock_movements' &&
        str !== 'fodder' &&
        str !== 'kid_growth' &&
        str !== 'activities' &&
        str !== 'recent_activities' &&
        str !== 'audit_log'
      ) {
        deletedRecordsSet.add(str);
        if (str.startsWith('activities:')) {
          const actId = str.replace(/^activities:/, '');
          deletedRecordsSet.add(actId);
          deletedRecordsSet.add(actId.replace(/^act-/, ''));
          deletedRecordsSet.add(`act-${actId.replace(/^act-/, '')}`);
        } else if (str.startsWith('act-')) {
          deletedRecordsSet.add(str.replace(/^act-/, ''));
        }
      }
    };

    const extractDeletedIdsRecursive = (node: any) => {
      if (!node || typeof node !== 'object') return;
      if (node.id) {
        addDeletedId(node.id);
        if (node.entity) {
          addDeletedId(`${node.entity}:${node.id}`);
        }
      }
      Object.entries(node).forEach(([k, child]) => {
        if (child && typeof child === 'object') {
          extractDeletedIdsRecursive(child);
        } else if (k) {
          addDeletedId(k);
        }
      });
    };

    if (rawDeletedRecords && typeof rawDeletedRecords === 'object') {
      extractDeletedIdsRecursive(rawDeletedRecords);
    }

    const isRecordDeleted = (entityName: string, id: string): boolean => {
      const cleanId = String(id || '').toLowerCase().trim();
      if (!cleanId) return false;
      const strippedAct = cleanId.replace(/^act-/, '');
      return (
        deletedRecordsSet.has(cleanId) ||
        deletedRecordsSet.has(`${entityName}:${cleanId}`.toLowerCase()) ||
        (entityName === 'activities' && (
          deletedRecordsSet.has(strippedAct) ||
          deletedRecordsSet.has(`activities:${strippedAct}`) ||
          deletedRecordsSet.has(`act-${strippedAct}`) ||
          deletedRecordsSet.has(`activities:act-${strippedAct}`) ||
          deletedRecordsSet.has(`act-${cleanId}`) ||
          deletedRecordsSet.has(`activities:act-${cleanId}`)
        ))
      );
    };

    // Recovery map for original ear tag numbers from quarantine/tasks if stripped by partial node updates
    const recoveredTagMap = new Map<string, string>();
    const rawTasksForTags = mergeRawEntity('farm_tasks', ['tasks', 'chores']);
    if (rawTasksForTags && typeof rawTasksForTags === 'object') {
      const taskList = Array.isArray(rawTasksForTags) ? rawTasksForTags : Object.values(rawTasksForTags);
      taskList.forEach((t: any) => {
        if (t && t.goat_id && !String(t.goat_id).startsWith('gt-')) {
          const cleanTag = String(t.goat_id).trim().replace(/^#/, '');
          const idMatch = String(t.id || '').match(/tsk-q-(gt-[a-z0-9_-]+)-(q-.*)$/);
          if (idMatch && idMatch[1]) {
            recoveredTagMap.set(idMatch[1], cleanTag);
          }
        }
      });
    }

    const rawQuarForTags = mergeRawEntity('quarantine', ['isolation']);
    if (rawQuarForTags && typeof rawQuarForTags === 'object') {
      const qList = Array.isArray(rawQuarForTags) ? rawQuarForTags : Object.values(rawQuarForTags);
      qList.forEach((q: any) => {
        if (q && q.goat_id && !String(q.goat_id).startsWith('gt-')) {
          const cleanTag = String(q.goat_id).trim().replace(/^#/, '');
          if (q.id) recoveredTagMap.set(q.id, cleanTag);
        }
      });
    }

    // Goats
    const rawGoats = mergeRawEntity('goats', ['herd', 'animals']);
    let parsedGoats: GoatRecord[] = [];
    if (rawGoats) {
      const seenGoatIds = new Set<string>();
      parsedGoats = Object.entries(rawGoats)
        .filter(([key, val]: [string, any]) => {
          const id = val?.id || key;
          return !isRecordDeleted('goats', id);
        })
        .map(([key, val]: [string, any]) => {
          const id = val.id || key;
          const rawGroup = val.group || val.herd_group || val.herdGroup || val.group_name || val.groupName;
          const groupClean: 'A' | 'B' | 'C' | 'D' | undefined = (rawGroup && ['A', 'B', 'C', 'D'].includes(String(rawGroup).toUpperCase()))
            ? (String(rawGroup).toUpperCase() as 'A' | 'B' | 'C' | 'D')
            : (rawGroup ? String(rawGroup) as any : undefined);

          const rawPurchasePrice = val.purchase_price != null 
            ? val.purchase_price 
            : (val.purchasePrice != null 
              ? val.purchasePrice 
              : (val.buying_price != null 
                ? val.buying_price 
                : (val.buyingPrice != null 
                  ? val.buyingPrice 
                  : (val.cost != null 
                    ? val.cost 
                    : (val.price != null && (val.status === 'Quarantine' || val.seller_name) ? val.price : undefined)))));

          let cleanTag = val.tag_number || val.tagNumber || val.tag || val.tag_no;
          if (!cleanTag || String(cleanTag).startsWith('gt-')) {
            cleanTag = recoveredTagMap.get(id) || cleanTag || key;
          }
          cleanTag = String(cleanTag).trim().replace(/^#/, '');

          const rawWeight =
            val.weight_kg != null && val.weight_kg !== ''
              ? Number(val.weight_kg)
              : val.weight != null && val.weight !== ''
              ? Number(val.weight)
              : undefined;

          return {
            id,
            tag_number: cleanTag,
            name: val.name || '',
            breed: val.breed || '',
            gender: (val.gender || val.sex || '') as any,
            dob: val.dob || val.date_of_birth || '',
            created_at: val.created_at || val.createdAt || new Date().toISOString(),
            weight_kg: rawWeight !== undefined && !isNaN(rawWeight) && rawWeight > 0 ? rawWeight : undefined,
            weight_logs: val.weight_logs ? ensureArray<GoatWeightLog>(val.weight_logs) : undefined,
            status: val.status || 'Active',
            group: groupClean,
            seller_name: val.seller_name || val.seller || val.vendor || undefined,
            purchase_price: rawPurchasePrice != null && !isNaN(Number(rawPurchasePrice)) ? Number(rawPurchasePrice) : undefined,
            quarantine_days: val.quarantine_days != null ? Number(val.quarantine_days) : undefined,
            quarantine_start_date: val.quarantine_start_date || (val.status === 'Quarantine' ? (val.created_at || new Date().toISOString()) : undefined),
            quarantine_end_date: val.quarantine_end_date || undefined,
            quarantine_reason: val.quarantine_reason || undefined,
            quarantine_routines: val.quarantine_routines ? ensureArray<QuarantineRoutineItem>(val.quarantine_routines) : undefined,
            dam_tag: val.dam_tag || undefined,
            sire_tag: val.sire_tag || undefined,
            photo_url: val.photo_url || val.photoUrl || undefined,
            death_date: val.death_date || val.deathDate || undefined,
            death_cause: val.death_cause || val.deathCause || undefined,
            death_notes: val.death_notes || val.deathNotes || undefined,
            death_examiner: val.death_examiner || val.deathExaminer || undefined,
            death_age: val.death_age || val.deathAge || undefined,
            death_weight_kg: val.death_weight_kg != null ? Number(val.death_weight_kg) : (val.deathWeight != null ? Number(val.deathWeight) : undefined),
          };
        })
        .filter(g => {
          if (!g.id || seenGoatIds.has(g.id)) return false;
          const strId = String(g.id).toLowerCase();
          const strTag = String(g.tag_number || '').toLowerCase();
          if (strId.startsWith('mock-') || strId.startsWith('sample-') || strId.startsWith('demo-')) return false;
          if (strTag.startsWith('mock-') || strTag.startsWith('sample-')) return false;
          if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(strTag)) return false;
          seenGoatIds.add(g.id);
          return true;
        });
      goatsRef.current = parsedGoats;
      setGoats(parsedGoats);
    } else {
      goatsRef.current = [];
      setGoats([]);
    }

    // Breeding
    const rawBreeding = mergeRawEntity('breeding', ['gestation', 'kidding']);
    let parsedBreeding: BreedingRecord[] = [];
    if (rawBreeding) {
      parsedBreeding = Object.entries(rawBreeding)
        .filter(([key]) => !isRecordDeleted('breeding', key))
        .map(([key, val]: [string, any]) => ({
        id: key,
        female_id: val.female_id || val.femaleId || val.dam || '',
        male_id: val.male_id || val.maleId || val.sire || '',
        mating_date: val.mating_date || val.matingDate || val.date || '',
        expected_birth: val.expected_birth || val.expectedBirth || val.kidding_date || '',
        gestation_days: Number(val.gestation_days || val.gestationDays || 150),
        status: val.status || 'Active',
        conception_status: (val.conception_status || val.conceptionStatus || (val.pregnancy_status === 'Confirmed' ? 'Confirmed' : undefined)) || 'Pending',
        confirmation_date: val.confirmation_date || val.confirmationDate || undefined,
        mating_method: val.mating_method || val.matingMethod || undefined,
        breed: val.breed || undefined,
        notes: val.notes || '',
        actual_birth_date: val.actual_birth_date || val.actualBirthDate || undefined,
        kids_born: val.kids_born != null ? Number(val.kids_born) : undefined,
        sire_group: val.sire_group || val.sireGroup || undefined,
        dam_group: val.dam_group || val.damGroup || undefined,
        kid_tags: Array.isArray(val.kid_tags)
          ? val.kid_tags
          : (val.kid_tags && typeof val.kid_tags === 'object' ? Object.values(val.kid_tags) : undefined),
        registered_kids: Array.isArray(val.registered_kids)
          ? val.registered_kids
          : (val.registered_kids && typeof val.registered_kids === 'object' ? Object.values(val.registered_kids) : undefined),
      }));
      setBreeding(parsedBreeding);
    } else {
      const localSaved = getInitialSaved('breeding', uid);
      if (localSaved && localSaved.length > 0) {
        parsedBreeding = localSaved.filter(r => !isRecordDeleted('breeding', r.id));
        setBreeding(parsedBreeding);
        parsedBreeding.forEach(r => {
          syncWriteToRtdb('breeding', r.id, cleanRTDB(r));
        });
      } else {
        setBreeding([]);
      }
    }

    // Health
    const rawHealth = mergeRawEntity('health', ['treatments', 'vet']);
    let parsedHealth: HealthRecord[] = [];
    if (rawHealth) {
      parsedHealth = Object.entries(rawHealth)
        .filter(([key]) => !isRecordDeleted('health', key))
        .map(([key, val]: [string, any]) => ({
        id: key,
        goat_id: val.goat_id || val.goatId || '',
        condition: val.condition || val.diagnosis || '',
        treatment: val.treatment || val.medication || '',
        checkup_date: val.checkup_date || val.checkupDate || val.date || '',
        checkup_type: val.checkup_type || val.checkupType || 'Routine',
        is_pregnant: Boolean(val.is_pregnant || val.pregnant),
        fetal_age_days: val.fetal_age_days != null ? Number(val.fetal_age_days) : undefined,
        custom_gestation_days: val.custom_gestation_days != null ? Number(val.custom_gestation_days) : undefined,
        vet_name: val.vet_name || val.vetName || '',
        status: val.status || 'Healthy',
        notes: val.notes || undefined,
        mortality_cause: val.mortality_cause || val.mortalityCause || undefined,
        mortality_examiner: val.mortality_examiner || val.mortalityExaminer || undefined,
        mortality_weight_kg: val.mortality_weight_kg != null ? Number(val.mortality_weight_kg) : undefined,
      }));
      setHealth(parsedHealth);
    } else {
      setHealth([]);
    }

    // Sales
    const rawSales = mergeRawEntity('sales', ['transactions']);
    let parsedSales: SaleRecord[] = [];
    if (rawSales) {
      parsedSales = Object.entries(rawSales)
        .filter(([key]) => !isRecordDeleted('sales', key))
        .map(([key, val]: [string, any]) => {
          const sGoatId = (val.goat_id || val.goatId || '').trim();
          const matchedGoat = parsedGoats.find(g => 
            (g.tag_number && g.tag_number.toUpperCase() === sGoatId.toUpperCase()) || 
            g.id === sGoatId || 
            (g.name && g.name.trim().toUpperCase() === sGoatId.toUpperCase())
          );

          const rawPurchasePrice = val.purchase_price != null 
            ? Number(val.purchase_price) 
            : (val.buying_price != null 
              ? Number(val.buying_price) 
              : (matchedGoat?.purchase_price != null ? Number(matchedGoat.purchase_price) : undefined));

          const salePrice = Number(val.price) || 0;
          const profitLoss = val.profit_loss != null 
            ? Number(val.profit_loss) 
            : (rawPurchasePrice != null ? salePrice - rawPurchasePrice : undefined);

          return {
            id: key,
            goat_id: sGoatId,
            buyer_name: val.buyer_name || val.buyer || '',
            price: salePrice,
            sale_date: val.sale_date || val.date || '',
            purchase_price: rawPurchasePrice,
            profit_loss: profitLoss,
            seller_name: val.seller_name || val.seller || matchedGoat?.seller_name || undefined,
            group: val.group || matchedGoat?.group || undefined,
          };
        });
      setSales(parsedSales);
    } else {
      setSales([]);
    }

    // Expenses
    const rawExpenses = mergeRawEntity('expenses', ['expenditures']);
    let parsedExpenses: ExpenseRecord[] = [];
    if (rawExpenses) {
      parsedExpenses = Object.entries(rawExpenses)
        .filter(([key]) => !isRecordDeleted('expenses', key))
        .map(([key, val]: [string, any]) => ({
        id: key,
        category: val.category || 'Other',
        title: val.title || val.description || 'Expense',
        amount: Number(val.amount) || 0,
        date: val.date || new Date().toISOString().split('T')[0],
        notes: val.notes || '',
        receipt_number: val.receipt_number || val.receiptNumber || '',
      }));
      setExpenses(parsedExpenses);
    } else {
      setExpenses([]);
    }

    // Deleted Staff blacklist from RTDB and local storage - strictly match unique worker record IDs
    const rawDeletedStaff = mergeRawEntity('deleted_staff');
    const deletedStaffIdsSet = new Set<string>();
    try {
      const localDeleted: string[] = JSON.parse(localStorage.getItem('sgm_deleted_staff_ids') || '[]');
      localDeleted.forEach(d => {
        if (d) deletedStaffIdsSet.add(String(d).toLowerCase());
      });
    } catch {
      // ignore
    }
    if (rawDeletedStaff && typeof rawDeletedStaff === 'object') {
      Object.entries(rawDeletedStaff).forEach(([k, v]: [string, any]) => {
        if (k) deletedStaffIdsSet.add(k.toLowerCase());
        if (v && typeof v === 'object' && v.id) {
          deletedStaffIdsSet.add(String(v.id).toLowerCase());
        }
      });
    }

    // Workers
    const rawWorkers = mergeRawEntity('workers', ['farm_workers', 'staff']);
    let parsedWorkers: WorkerRecord[] = [];
    if (rawWorkers) {
      const seenStaffKeys = new Set<string>();
      parsedWorkers = Object.entries(rawWorkers)
        .filter(([key, val]: [string, any]) => {
          if (!val || val.deleted) return false;
          const wId = String(val.id || key || '').toLowerCase();
          const wUser = String(val.username || '').toLowerCase();
          const wEmail = String(val.email || '').toLowerCase();
          if (deletedStaffIdsSet.has(wId) || (wUser && deletedStaffIdsSet.has(wUser)) || (wEmail && deletedStaffIdsSet.has(wEmail))) {
            return false;
          }
          const dedupeKey = wId;
          if (seenStaffKeys.has(dedupeKey)) return false;
          if (dedupeKey) seenStaffKeys.add(dedupeKey);
          return true;
        })
        .map(([key, val]: [string, any]) => ({
          id: val.id || key,
          full_name: val.full_name || val.name || '',
          username: val.username || (val.email ? val.email.split('@')[0] : ''),
          phone: val.phone || val.phoneNumber || '',
          location: val.location || val.address || '',
          role: (['Owner', 'Vet', 'Staff'].includes(val.role) ? val.role : val.role === 'Manager' ? 'Vet' : 'Staff') as UserRole,
          email: val.email || '',
          password: val.password || '',
          permissions: Array.isArray(val.permissions) ? val.permissions : (val.role === 'Owner' ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings'] : val.role === 'Vet' ? ['tasks', 'records', 'health', 'breeding'] : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances']),
          notes: val.notes || '',
          created_at: val.created_at || undefined,
        }));

      // In case there are accounts created strictly in staff_accounts that are not yet in workers node, add them
      const rawStaffAccounts = (userData as any)?.staff_accounts;
      if (rawStaffAccounts && typeof rawStaffAccounts === 'object') {
        const existingIds = new Set(parsedWorkers.map(w => w.id.toLowerCase()));
        const existingEmails = new Set(parsedWorkers.map(w => (w.email || '').toLowerCase()).filter(Boolean));
        const existingUsers = new Set(parsedWorkers.map(w => (w.username || '').toLowerCase()).filter(Boolean));

        Object.entries(rawStaffAccounts).forEach(([saKey, saVal]: [string, any]) => {
          if (!saVal || saVal.deleted) return;
          const saId = String(saVal.id || saKey).toLowerCase();
          const saEmail = String(saVal.email || '').toLowerCase();
          const saUser = String(saVal.username || saKey).toLowerCase();
          if (deletedStaffIdsSet.has(saId) || (saEmail && deletedStaffIdsSet.has(saEmail)) || (saUser && deletedStaffIdsSet.has(saUser))) return;
          if (existingIds.has(saId) || (saEmail && existingEmails.has(saEmail)) || (saUser && existingUsers.has(saUser))) return;

          parsedWorkers.push({
            id: saVal.id || saKey,
            full_name: saVal.full_name || saVal.name || saKey,
            username: saVal.username || saKey,
            phone: saVal.phone || '',
            location: saVal.location || '',
            role: (['Owner', 'Vet', 'Staff'].includes(saVal.role) ? saVal.role : 'Staff') as UserRole,
            email: saVal.email || '',
            password: saVal.password || '',
            permissions: Array.isArray(saVal.permissions) ? saVal.permissions : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
            notes: saVal.notes || '',
            created_at: saVal.created_at || undefined,
          });
          existingIds.add(saId);
        });
      }

      setWorkers(prev => {
        // Retain any pending added worker that has not yet synced to snapshot
        const parsedIds = new Set(parsedWorkers.map(w => w.id.toLowerCase()));
        const parsedEmails = new Set(parsedWorkers.map(w => (w.email || '').toLowerCase()).filter(Boolean));
        const parsedUsers = new Set(parsedWorkers.map(w => (w.username || '').toLowerCase()).filter(Boolean));
        const pendingAdded = prev.filter(p => {
          const pId = p.id.toLowerCase();
          const pEmail = (p.email || '').toLowerCase();
          const pUser = (p.username || '').toLowerCase();
          if (deletedStaffIdsSet.has(pId) || (pEmail && deletedStaffIdsSet.has(pEmail)) || (pUser && deletedStaffIdsSet.has(pUser))) {
            return false;
          }
          return !parsedIds.has(pId) && (!pEmail || !parsedEmails.has(pEmail)) && (!pUser || !parsedUsers.has(pUser));
        });
        const finalWorkers = [...pendingAdded, ...parsedWorkers];
        try {
          localStorage.setItem('sgm_farm_workers', JSON.stringify(stripWorkersPasswords(finalWorkers)));
        } catch {
          // ignore
        }
        return finalWorkers;
      });
    } else {
      setWorkers(prev => (prev.length > 0 ? prev : []));
    }


    // If currently active staff user was deleted, immediately revoke session
    if (activeStaffUser) {
      const currentId = activeStaffUser.id.toLowerCase();
      const currentEmail = (activeStaffUser.email || '').toLowerCase();
      if (deletedStaffIdsSet.has(currentId)) {
        setActiveStaffUser(null);
        setActiveRole('Owner');
        safeRemoveItem('sgm_active_staff_user');
        safeSetItem('sgm_active_role', 'Owner');
      }
    }

    // Milk
    const rawMilk = mergeRawEntity('milk', ['dairy', 'milk_yield']);
    let parsedMilk: MilkRecord[] = [];
    if (rawMilk) {
      parsedMilk = Object.entries(rawMilk).map(([key, val]: [string, any]) => ({
        id: key,
        goat_id: val.goat_id || val.goatId || '',
        date: val.date || '',
        morning_liters: Number(val.morning_liters || val.morning) || 0,
        evening_liters: Number(val.evening_liters || val.evening) || 0,
        total_liters: Number(val.total_liters) || (Number(val.morning_liters || 0) + Number(val.evening_liters || 0)),
      }));
      setMilk(parsedMilk);
    } else {
      setMilk([]);
    }

    // Deleted Inventory blacklist from RTDB and localStorage
    const rawDeletedInv = mergeRawEntity('deleted_inventory', ['deleted_items']);
    const deletedInvSet = new Set<string>();
    try {
      const localDel = JSON.parse(localStorage.getItem('sgm_deleted_inventory') || '[]');
      if (Array.isArray(localDel)) {
        localDel.forEach(id => deletedInvSet.add(String(id)));
      }
    } catch {}
    if (rawDeletedInv) {
      Object.keys(rawDeletedInv).forEach(k => deletedInvSet.add(k));
    }

    // Existing cached items lookup maps to preserve user-entered names and details
    const cachedInputsMap = new Map<string, FarmInputRecord>();
    try {
      const local = safeGetItem('sgm_farm_inputs');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) parsed.forEach(i => cachedInputsMap.set(String(i.id).toLowerCase(), i));
      }
    } catch {}

    const cachedFeedsMap = new Map<string, FeedRecord>();
    try {
      const local = safeGetItem('sgm_feeds');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) parsed.forEach(i => cachedFeedsMap.set(String(i.id).toLowerCase(), i));
      }
    } catch {}

    const cachedMedsMap = new Map<string, MedicationRecord>();
    try {
      const local = safeGetItem('sgm_medications');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) parsed.forEach(i => cachedMedsMap.set(String(i.id).toLowerCase(), i));
      }
    } catch {}

    const cachedFodderMap = new Map<string, FodderRecord>();
    try {
      const local = safeGetItem('sgm_fodder');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) parsed.forEach(i => cachedFodderMap.set(String(i.id).toLowerCase(), i));
      }
    } catch {}

    const cachedMachineryMap = new Map<string, MachineryRecord>();
    try {
      const local = safeGetItem('sgm_machinery');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) parsed.forEach(i => cachedMachineryMap.set(String(i.id).toLowerCase(), i));
      }
    } catch {}

    // Feeds
    const rawFeeds = mergeRawEntity('feeds', ['feed_inventory']);
    let parsedFeeds: FeedRecord[] = [];
    if (rawFeeds) {
      parsedFeeds = Object.entries(rawFeeds)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => {
          const cached = cachedFeedsMap.get(key.toLowerCase());
          const isGeneric = !val.name || val.name === 'Feed Stock Item';
          const resolvedName = !isGeneric ? val.name : (cached?.name || val.name || (key.startsWith('feed-') ? 'High-Yield Dairy Concentrate' : 'Feed Stock Item'));
          let resolvedQty = val.quantity !== undefined ? Number(val.quantity) : (cached?.quantity || 0);
          if (resolvedQty === 0 && cached && Number(cached.quantity) > 0) {
            const cachedRestock = String(cached.last_restocked || '');
            const valRestock = String(val.last_restocked || '');
            if (cachedRestock && (!valRestock || cachedRestock >= valRestock)) {
              resolvedQty = Number(cached.quantity);
            }
          }
          return {
            id: key,
            name: resolvedName,
            category: val.category || cached?.category || 'Concentrate',
            quantity: resolvedQty,
            unit: val.unit || cached?.unit || 'kg',
            min_threshold: Number(val.min_threshold ?? cached?.min_threshold ?? 0),
            batch_number: val.batch_number || cached?.batch_number || '',
            cost_per_unit: val.cost_per_unit !== undefined ? Number(val.cost_per_unit) : cached?.cost_per_unit,
            supplier: val.supplier || cached?.supplier || '',
            storage_location: val.storage_location || cached?.storage_location || '',
            last_restocked: val.last_restocked || cached?.last_restocked || '',
            expiry_date: val.expiry_date || cached?.expiry_date || '',
            photo_url: val.photo_url || val.photoUrl || val.image_url || val.imageUrl || cached?.photo_url || cached?.image_url || '',
            image_url: val.image_url || val.imageUrl || val.photo_url || val.photoUrl || cached?.image_url || cached?.photo_url || '',
            notes: val.notes || cached?.notes || '',
          };
        });
      setFeeds(parsedFeeds);
      safeSetItem('sgm_feeds', JSON.stringify(parsedFeeds));
    } else {
      setFeeds([]);
      safeSetItem('sgm_feeds', JSON.stringify([]));
    }

    // Medications
    const rawMeds = mergeRawEntity('medications', ['drugs', 'veterinary_supplies']);
    let parsedMeds: MedicationRecord[] = [];
    if (rawMeds) {
      parsedMeds = Object.entries(rawMeds)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => {
          const cached = cachedMedsMap.get(key.toLowerCase());
          const isGeneric = !val.name || val.name === 'Veterinary Supply';
          const resolvedName = !isGeneric ? val.name : (cached?.name || val.name || 'Veterinary Supply');
          let resolvedQty = val.quantity !== undefined ? Number(val.quantity) : (cached?.quantity || 0);
          if (resolvedQty === 0 && cached && Number(cached.quantity) > 0) {
            const cachedRestock = String(cached.last_restocked || '');
            const valRestock = String(val.last_restocked || '');
            if (cachedRestock && (!valRestock || cachedRestock >= valRestock)) {
              resolvedQty = Number(cached.quantity);
            }
          }
          return {
            id: key,
            name: resolvedName,
            category: val.category || cached?.category || 'Antibiotic',
            quantity: resolvedQty,
            unit: val.unit || cached?.unit || 'vials',
            min_threshold: Number(val.min_threshold ?? cached?.min_threshold ?? 0),
            batch_number: val.batch_number || cached?.batch_number || '',
            expiry_date: val.expiry_date || cached?.expiry_date || '',
            target_diseases: val.target_diseases || cached?.target_diseases || '',
            withdrawal_period_days: val.withdrawal_period_days !== undefined ? Number(val.withdrawal_period_days) : cached?.withdrawal_period_days,
            storage_requirements: val.storage_requirements || cached?.storage_requirements || '',
            supplier: val.supplier || cached?.supplier || '',
            cost_per_unit: val.cost_per_unit !== undefined ? Number(val.cost_per_unit) : cached?.cost_per_unit,
            last_restocked: val.last_restocked || cached?.last_restocked || '',
            photo_url: val.photo_url || val.photoUrl || val.image_url || val.imageUrl || cached?.photo_url || cached?.image_url || '',
            image_url: val.image_url || val.imageUrl || val.photo_url || val.photoUrl || cached?.image_url || cached?.photo_url || '',
            notes: val.notes || cached?.notes || '',
          };
        });
      setMedications(parsedMeds);
      safeSetItem('sgm_medications', JSON.stringify(parsedMeds));
    } else {
      setMedications([]);
      safeSetItem('sgm_medications', JSON.stringify([]));
    }

    // Kid Growth
    const rawKids = mergeRawEntity('kid_growth', ['kids', 'nursery']);
    let parsedKids: KidGrowthRecord[] = [];
    if (rawKids) {
      const rawList = Array.isArray(rawKids)
        ? rawKids
        : Object.entries(rawKids).map(([id, val]) =>
            typeof val === 'object' && val !== null ? { ...val, id: (val as any).id || id } : null
          );

      parsedKids = sanitizeKidRecords(rawList);
      setKidGrowthRecords(parsedKids);
    } else {
      setKidGrowthRecords([]);
    }

    // Fodder
    const rawFodder = mergeRawEntity('fodder', ['forage', 'pasture']);
    let parsedFodder: FodderRecord[] = [];
    if (rawFodder) {
      parsedFodder = Object.entries(rawFodder)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => {
          const cached = cachedFodderMap.get(key.toLowerCase());
          const isGeneric = !val.name || val.name === 'Napier Grass Reserve';
          const resolvedName = !isGeneric ? val.name : (cached?.name || val.name || 'Napier Grass Reserve');
          let resolvedQty = val.quantity !== undefined ? Number(val.quantity) : (cached?.quantity || 0);
          if (resolvedQty === 0 && cached && Number(cached.quantity) > 0) {
            resolvedQty = Number(cached.quantity);
          }
          return {
            id: key,
            name: resolvedName,
            fodder_type: val.fodder_type || cached?.fodder_type || 'Napier',
            growth_stage: val.growth_stage || cached?.growth_stage || 'Harvested & Stored',
            plot_source: val.plot_source || val.field_source || cached?.plot_source || '',
            plot_acres: val.plot_acres != null ? Number(val.plot_acres) : cached?.plot_acres,
            total_produced: val.total_produced != null ? Number(val.total_produced) : (val.quantity != null ? Number(val.quantity) : (cached?.total_produced || 0)),
            total_used: val.total_used != null ? Number(val.total_used) : (cached?.total_used || 0),
            quantity: resolvedQty,
            unit: val.unit || cached?.unit || 'kg',
            min_threshold: Number(val.min_threshold ?? cached?.min_threshold ?? 0),
            storage_location: val.storage_location || cached?.storage_location || 'Storage Shed',
            source: val.source || cached?.source || 'Harvested on Farm',
            harvest_date: val.harvest_date || cached?.harvest_date || '',
            field_source: val.field_source || cached?.field_source || '',
            dry_matter_percentage: val.dry_matter_percentage != null ? Number(val.dry_matter_percentage) : cached?.dry_matter_percentage,
            cost_per_unit: val.cost_per_unit != null ? Number(val.cost_per_unit) : cached?.cost_per_unit,
            notes: val.notes || cached?.notes || '',
            last_used_date: val.last_used_date || cached?.last_used_date || undefined,
            last_harvested_date: val.last_harvested_date || cached?.last_harvested_date || undefined,
            photo_url: val.photo_url || val.photoUrl || val.image_url || val.imageUrl || cached?.photo_url || cached?.image_url || '',
            image_url: val.image_url || val.imageUrl || val.photo_url || val.photoUrl || cached?.image_url || cached?.photo_url || '',
            created_at: val.created_at || cached?.created_at,
          };
        });
      setFodder(parsedFodder);
      safeSetItem('sgm_fodder', JSON.stringify(parsedFodder));
    } else {
      setFodder([]);
      safeSetItem('sgm_fodder', JSON.stringify([]));
    }

    // Machinery & Equipment
    const rawMach = mergeRawEntity('machinery', ['equipment', 'tools', 'farm_machinery']);
    let parsedMach: MachineryRecord[] = [];
    if (rawMach) {
      parsedMach = Object.entries(rawMach)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => {
          const cached = cachedMachineryMap.get(key.toLowerCase());
          const isGeneric = !val.name || val.name === 'Farm Equipment';
          const resolvedName = !isGeneric ? val.name : (cached?.name || val.name || 'Farm Equipment');
          return {
            id: key,
            name: resolvedName,
            category: val.category || cached?.category || 'Other Equipment',
            model_or_serial: val.model_or_serial || cached?.model_or_serial || '',
            quantity: val.quantity !== undefined ? Number(val.quantity) : (cached?.quantity || 1),
            status: val.status || cached?.status || 'Operational',
            storage_location: val.storage_location || cached?.storage_location || 'Machinery Bay',
            purchase_date: val.purchase_date || cached?.purchase_date || '',
            purchase_cost: val.purchase_cost != null ? Number(val.purchase_cost) : cached?.purchase_cost,
            last_service_date: val.last_service_date || cached?.last_service_date || '',
            next_service_due: val.next_service_due || cached?.next_service_due || '',
            assigned_to: val.assigned_to || cached?.assigned_to || '',
            batch_number: val.batch_number || cached?.batch_number || '',
            photo_url: val.photo_url || val.photoUrl || val.image_url || val.imageUrl || cached?.photo_url || cached?.image_url || '',
            image_url: val.image_url || val.imageUrl || val.photo_url || val.photoUrl || cached?.image_url || cached?.photo_url || '',
            notes: val.notes || cached?.notes || '',
            created_at: val.created_at || cached?.created_at,
          };
        });
      setMachinery(parsedMach);
      safeSetItem('sgm_machinery', JSON.stringify(parsedMach));
    } else {
      setMachinery([]);
      safeSetItem('sgm_machinery', JSON.stringify([]));
    }

    // Farm Inputs
    const rawInputs = mergeRawEntity('farm_inputs', ['inputs', 'fertilizers', 'seeds']);
    let parsedInputs: FarmInputRecord[] = [];
    if (rawInputs) {
      parsedInputs = Object.entries(rawInputs)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => {
          const cached = cachedInputsMap.get(key.toLowerCase());
          const isGeneric = !val.name || val.name === 'Farm Input Supply';
          const resolvedName = !isGeneric ? val.name : (cached?.name || val.name || 'Farm Input Supply');
          let resolvedQty = val.quantity !== undefined ? Number(val.quantity) : (cached?.quantity || 0);
          if (resolvedQty === 0 && cached && Number(cached.quantity) > 0) {
            const cachedRestock = String(cached.last_restocked || '');
            const valRestock = String(val.last_restocked || '');
            if (cachedRestock && (!valRestock || cachedRestock >= valRestock)) {
              resolvedQty = Number(cached.quantity);
            }
          }
          return {
            id: key,
            name: resolvedName,
            category: val.category || cached?.category || 'Fertilizer',
            quantity: resolvedQty,
            unit: val.unit || cached?.unit || 'bags',
            min_threshold: Number(val.min_threshold ?? cached?.min_threshold ?? 0),
            batch_number: val.batch_number || cached?.batch_number || '',
            expiry_date: val.expiry_date || cached?.expiry_date || '',
            active_ingredient: val.active_ingredient || cached?.active_ingredient || '',
            target_crop_or_plot: val.target_crop_or_plot || cached?.target_crop_or_plot || '',
            supplier: val.supplier || cached?.supplier || '',
            cost_per_unit: val.cost_per_unit != null ? Number(val.cost_per_unit) : cached?.cost_per_unit,
            storage_location: val.storage_location || cached?.storage_location || '',
            photo_url: val.photo_url || val.photoUrl || val.image_url || val.imageUrl || cached?.photo_url || cached?.image_url || '',
            image_url: val.image_url || val.imageUrl || val.photo_url || val.photoUrl || cached?.image_url || cached?.photo_url || '',
            notes: val.notes || cached?.notes || '',
            created_at: val.created_at || cached?.created_at,
          };
        });
      setFarmInputs(parsedInputs);
      safeSetItem('sgm_farm_inputs', JSON.stringify(parsedInputs));
    } else {
      setFarmInputs([]);
      safeSetItem('sgm_farm_inputs', JSON.stringify([]));
    }

    // Stock Movements
    const rawMovements = mergeRawEntity('stock_movements', ['movements', 'inventory_movements']);
    let parsedMovements: StockMovementRecord[] = [];
    if (rawMovements) {
      parsedMovements = Object.entries(rawMovements)
        .filter(([key]) => !deletedInvSet.has(key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          item_id: val.item_id || '',
          item_name: val.item_name || 'Inventory Item',
          inventory_category: val.inventory_category || 'Feeds & Supplements',
          movement_type: val.movement_type || 'Stock Received',
          quantity: Number(val.quantity) || 0,
          unit: val.unit || 'units',
          date: val.date || new Date().toISOString().split('T')[0],
          batch_number: val.batch_number || '',
          reference_no: val.reference_no || '',
          from_location: val.from_location || '',
          to_location: val.to_location || '',
          handled_by: val.handled_by || '',
          notes: val.notes || '',
          created_at: val.created_at || undefined,
        }))
        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
      setStockMovements(parsedMovements);
      safeSetItem('sgm_stock_movements', JSON.stringify(parsedMovements));
    } else {
      setStockMovements([]);
      safeSetItem('sgm_stock_movements', JSON.stringify([]));
    }

    // Mortalities
    const rawMort = mergeRawEntity('mortalities', ['deaths', 'deceased']);
    let parsedMortalities: MortalityRecord[] = [];
    if (rawMort) {
      parsedMortalities = Object.entries(rawMort)
        .filter(([key]) => !isRecordDeleted('mortalities', key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          goat_id: val.goat_id || val.goatId || val.tag_number || '',
          goat_name: val.goat_name || val.goatName || val.name || '',
          breed: val.breed || '',
          gender: val.gender || '',
          death_date: val.death_date || val.deathDate || '',
          death_cause: val.death_cause || val.deathCause || val.cause || 'Unknown',
          custom_cause: val.custom_cause || undefined,
          death_age: val.death_age || val.deathAge || undefined,
          death_weight_kg: val.death_weight_kg != null ? Number(val.death_weight_kg) : undefined,
          death_examiner: val.death_examiner || val.deathExaminer || val.examiner || undefined,
          death_notes: val.death_notes || val.deathNotes || val.notes || undefined,
          purchase_price: val.purchase_price != null ? Number(val.purchase_price) : (val.buying_price != null ? Number(val.buying_price) : undefined),
          financial_loss: val.financial_loss != null ? Number(val.financial_loss) : (val.purchase_price != null ? Number(val.purchase_price) : (val.buying_price != null ? Number(val.buying_price) : undefined)),
          seller_name: val.seller_name || val.seller || undefined,
          group: val.group || undefined,
          created_at: val.created_at || new Date().toISOString(),
        }));
      setMortalities(parsedMortalities);
      safeSetItem('sgm_mortalities', JSON.stringify(parsedMortalities));
    } else {
      parsedMortalities = parsedGoats
        .filter(g => g.status === 'Dead' && !isRecordDeleted('mortalities', g.id) && !isRecordDeleted('mortalities', `mort-${g.id}`))
        .map(g => ({
          id: `mort-${g.id}`,
          goat_id: g.tag_number || g.id,
          goat_name: g.name,
          breed: g.breed,
          gender: g.gender,
          death_date: g.death_date || new Date().toISOString().split('T')[0],
          death_cause: g.death_cause || 'Unknown',
          death_age: g.death_age,
          death_weight_kg: g.death_weight_kg,
          death_examiner: g.death_examiner,
          death_notes: g.death_notes,
          purchase_price: g.purchase_price,
          financial_loss: g.purchase_price,
          seller_name: g.seller_name,
          group: g.group,
          created_at: g.created_at || new Date().toISOString(),
        }));
      setMortalities(parsedMortalities);
      safeSetItem('sgm_mortalities', JSON.stringify(parsedMortalities));
    }

    // Pre-Breeding Doe Flushing Records
    const rawDoeFlushing = mergeRawEntity('doe_flushing', [
      'doe_flushing_records',
      'flushing',
      'flushing_records',
      'pre_breeding_does'
    ]);
    let parsedDoeFlushing: DoeFlushingRecord[] = [];
    if (rawDoeFlushing) {
      parsedDoeFlushing = Object.entries(rawDoeFlushing)
        .filter(([key]) => !isRecordDeleted('doe_flushing', key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          doe_tag: val.doe_tag || val.tag_number || val.doeTag || '',
          start_date: val.start_date || val.startDate || new Date().toISOString().split('T')[0],
          end_date: val.end_date || val.endDate || '',
          feeding_program: val.feeding_program || val.feedingProgram || 'High-energy concentrate',
          body_condition: val.body_condition || val.bodyCondition || 'Moderate',
          status: val.status || 'Ongoing',
          notes: val.notes || '',
          created_at: val.created_at || undefined,
        }));
      setDoeFlushingRecords(parsedDoeFlushing);
      safeSetItem('sgm_doe_flushing_records', JSON.stringify(parsedDoeFlushing));
    } else {
      // If remote is not yet populated, check and migrate any cached local records to database
      try {
        const localSaved = localStorage.getItem('sgm_doe_flushing_records');
        if (localSaved) {
          const localParsed: DoeFlushingRecord[] = JSON.parse(localSaved);
          if (Array.isArray(localParsed) && localParsed.length > 0) {
            parsedDoeFlushing = localParsed.filter(r => !isRecordDeleted('doe_flushing', r.id));
            setDoeFlushingRecords(parsedDoeFlushing);
            parsedDoeFlushing.forEach(r => {
              syncWriteToRtdb('doe_flushing', r.id, cleanRTDB(r));
            });
          }
        }
      } catch {}
    }

    // Herd Vaccination Schedule & Immunization Events (Connected to RTDB, strictly empty by default)
    const rawVaccinations = mergeRawEntity('vaccination_events', [
      'vaccinations',
      'vaccination_schedule',
      'vaccine_events'
    ]);
    let parsedVaccinations: VaccinationEvent[] = [];
    if (rawVaccinations) {
      parsedVaccinations = Object.entries(rawVaccinations)
        .filter(([key]) => !isRecordDeleted('vaccination_events', key) && !key.startsWith('vac-evt-00'))
        .map(([key, val]: [string, any]) => {
          const rawIds = Array.isArray(val.goat_ids)
            ? val.goat_ids
            : (val.goat_ids && typeof val.goat_ids === 'object' ? Object.values(val.goat_ids) : []);
          const indStatuses = val.individual_statuses || {};
          const statusKeys = Object.keys(indStatuses);
          const rawCount = Number(val.animal_count) || 0;
          const resolvedCount = rawCount > 0 ? rawCount : (rawIds.length > 0 ? rawIds.length : (statusKeys.length > 0 ? statusKeys.length : 0));
          return {
            id: key,
            date: val.date || val.scheduled_date || new Date().toISOString().split('T')[0],
            vaccine_name: val.vaccine_name || val.name || 'Vaccination Protocol',
            protocol: val.protocol || '',
            scope: val.scope || 'all',
            target_label: val.target_label || (val.scope === 'all' ? 'All Herds' : (val.target_group ? `Group ${val.target_group}` : 'Group')),
            target_group: val.target_group || undefined,
            animal_count: resolvedCount,
            goat_ids: rawIds,
            status: (val.status === 'Completed' || val.status === 'Overdue' || val.status === 'Scheduled') ? val.status : 'Scheduled',
            notes: val.notes || undefined,
            manufacturer: val.manufacturer || undefined,
            batch_number: val.batch_number || undefined,
            expiry_date: val.expiry_date || undefined,
            dose: val.dose || '2 ml SQ',
            route: val.route || 'Subcutaneous (SQ)',
            administrator: val.administrator || 'Farm Veterinarian',
            administration_date: val.administration_date || undefined,
            created_at: val.created_at || new Date().toISOString(),
            individual_statuses: indStatuses,
          };
        })
        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
      setVaccinationEvents(parsedVaccinations);
      safeSetItem('sgm_vaccination_events_v2', JSON.stringify(parsedVaccinations));
    } else {
      try {
        const localSaved = safeGetItem('sgm_vaccination_events_v2');
        if (localSaved) {
          const parsed = JSON.parse(localSaved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setVaccinationEvents(parsed);
          } else {
            setVaccinationEvents([]);
          }
        } else {
          setVaccinationEvents([]);
        }
      } catch {
        setVaccinationEvents([]);
      }
    }

    // Registered Suppliers Directory
    const rawSuppliers = mergeRawEntity('suppliers', ['farm_suppliers', 'vendors']);
    let parsedSuppliers: SupplierRecord[] = [];
    if (rawSuppliers) {
      parsedSuppliers = Object.entries(rawSuppliers)
        .filter(([key]) => !isRecordDeleted('suppliers', key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          name: val.name || 'Agrovet Supplier',
          contact_person: val.contact_person || '',
          phone: val.phone || '',
          email: val.email || '',
          location: val.location || '',
          category: val.category || 'Feeds & Nutrition',
          payment_terms: val.payment_terms || 'M-Pesa / Cash',
          tax_pin: val.tax_pin || '',
          rating: Number(val.rating) || 5,
          status: val.status || 'Active',
          notes: val.notes || '',
          created_at: val.created_at || new Date().toISOString(),
        }));
      setSuppliers(parsedSuppliers);
      safeSetItem('sgm_farm_suppliers', JSON.stringify(parsedSuppliers));
    } else {
      try {
        const localSaved = localStorage.getItem('sgm_farm_suppliers');
        if (localSaved) {
          const localParsed: SupplierRecord[] = JSON.parse(localSaved);
          if (Array.isArray(localParsed)) {
            parsedSuppliers = localParsed.filter(s => !['sup-unga-01', 'sup-kseed-02', 'sup-bimeda-03', 'sup-baraka-04'].includes(s.id));
          }
        }
      } catch {}
      setSuppliers(parsedSuppliers);
      safeSetItem('sgm_farm_suppliers', JSON.stringify(parsedSuppliers));
    }

    // Supply Transactions & Inward Restock Ledger
    const rawSupplyTx = mergeRawEntity('supply_transactions', ['supplies', 'supply_ledger', 'restock_transactions']);
    let parsedSupplyTx: SupplyTransactionRecord[] = [];
    if (rawSupplyTx) {
      parsedSupplyTx = Object.entries(rawSupplyTx)
        .filter(([key]) => !isRecordDeleted('supply_transactions', key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          date: val.date || new Date().toISOString().split('T')[0],
          supplier_id: val.supplier_id || '',
          supplier_name: val.supplier_name || 'Agrovet Supplier',
          supply_type: (val.supply_type === 'farm_input' ? 'farm_input' : 'feed') as SupplyItemType,
          item_id: val.item_id || '',
          item_name: val.item_name || 'Supply Item',
          is_new_item: Boolean(val.is_new_item),
          quantity: Number(val.quantity) || 0,
          unit: val.unit || 'units',
          unit_cost: val.unit_cost != null ? Number(val.unit_cost) : undefined,
          total_cost: val.total_cost != null ? Number(val.total_cost) : undefined,
          invoice_number: val.invoice_number || '',
          delivery_note: val.delivery_note || '',
          batch_number: val.batch_number || '',
          expiry_date: val.expiry_date || '',
          payment_status: val.payment_status || 'Paid',
          storage_location: val.storage_location || '',
          received_by: val.received_by || '',
          notes: val.notes || '',
          created_at: val.created_at || new Date().toISOString(),
        }))
        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
      setSupplyTransactions(parsedSupplyTx);
      safeSetItem('sgm_supply_transactions', JSON.stringify(parsedSupplyTx));
    } else {
      try {
        const localSaved = localStorage.getItem('sgm_supply_transactions');
        if (localSaved) {
          const localParsed: SupplyTransactionRecord[] = JSON.parse(localSaved);
          if (Array.isArray(localParsed)) {
            parsedSupplyTx = localParsed;
          }
        }
      } catch {}
      setSupplyTransactions(parsedSupplyTx);
      safeSetItem('sgm_supply_transactions', JSON.stringify(parsedSupplyTx));
    }

    // Pre-Breeding Buck Conditioning Records
    const rawBuckConditioning = mergeRawEntity('buck_conditioning', [
      'buck_conditioning_records',
      'conditioning',
      'conditioning_records',
      'pre_breeding_bucks'
    ]);
    let parsedBuckConditioning: BuckConditioningRecord[] = [];
    if (rawBuckConditioning) {
      parsedBuckConditioning = Object.entries(rawBuckConditioning)
        .filter(([key]) => !isRecordDeleted('buck_conditioning', key))
        .map(([key, val]: [string, any]) => ({
          id: key,
          buck_tag: val.buck_tag || val.tag_number || val.buckTag || '',
          start_date: val.start_date || val.startDate || new Date().toISOString().split('T')[0],
          end_date: val.end_date || val.endDate || '',
          body_condition: val.body_condition || val.bodyCondition || 'Good',
          health_status: val.health_status || val.healthStatus || 'Healthy',
          breeding_readiness: val.breeding_readiness || val.breedingReadiness || 'Conditioning',
          notes: val.notes || '',
          created_at: val.created_at || undefined,
        }));
      setBuckConditioningRecords(parsedBuckConditioning);
      safeSetItem('sgm_buck_conditioning_records', JSON.stringify(parsedBuckConditioning));
    } else {
      // If remote is not yet populated, check and migrate any cached local records to database
      try {
        const localSaved = localStorage.getItem('sgm_buck_conditioning_records');
        if (localSaved) {
          const localParsed: BuckConditioningRecord[] = JSON.parse(localSaved);
          if (Array.isArray(localParsed) && localParsed.length > 0) {
            parsedBuckConditioning = localParsed.filter(r => !isRecordDeleted('buck_conditioning', r.id));
            setBuckConditioningRecords(parsedBuckConditioning);
            parsedBuckConditioning.forEach(r => {
              syncWriteToRtdb('buck_conditioning', r.id, cleanRTDB(r));
            });
          }
        }
      } catch {}
    }

    // Activities (strictly deduplicated to prevent multi-path RTDB duplicate rows)
    const rawAct = mergeRawEntity('activities', ['recent_activities', 'audit_log']);
    const seenActIds = new Set<string>();
    const seenActSignatures = new Set<string>();
    const parsedActivities: FarmActivity[] = [];

    if (rawAct) {
      const actEntries: [string, any][] = Array.isArray(rawAct)
        ? rawAct.map((val: any) => [val?.id || '', val])
        : Object.entries(rawAct);

      actEntries
        .filter(([key, val]: [string, any]) => {
          const id = val?.id || key;
          const cleanId = String(id || '').replace(/^act-/, '');
          const keyClean = String(key || '').replace(/^act-/, '');
          if (
            !id ||
            isRecordDeleted('activities', id) ||
            isRecordDeleted('activities', cleanId) ||
            isRecordDeleted('activities', key) ||
            isRecordDeleted('activities', keyClean) ||
            (val?.id && isRecordDeleted('activities', val.id))
          ) {
            return false;
          }
          return true;
        })
        .forEach(([key, val]: [string, any]) => {
          const id = String(val?.id || key || 'act-' + Math.random().toString(36).slice(2, 8));
          const actionText = String(val?.action || '').trim();
          const timestamp = String(val?.timestamp || new Date().toISOString());
          const userName = String(val?.user_name || val?.userName || 'Farm User').trim();
          const actionLower = actionText.toLowerCase();
          const isAuthEvent = actionLower.includes('signed in') || actionLower.includes('login');
          const signature = isAuthEvent
            ? `${actionLower}::${timestamp.slice(0, 19)}::${userName.toLowerCase()}::${id}`
            : `${actionLower}::${timestamp.slice(0, 16)}::${userName.toLowerCase()}`;

          if (seenActIds.has(id) || seenActSignatures.has(signature)) {
            return;
          }
          seenActIds.add(id);
          seenActSignatures.add(signature);

          parsedActivities.push({
            id,
            user_id: val?.user_id || val?.userId || undefined,
            user_name: userName,
            user_role: val?.user_role || val?.userRole || 'Staff',
            user_location: val?.user_location || val?.userLocation || val?.location || undefined,
            action: actionText,
            category: val?.category || 'General',
            action_type: val?.action_type || undefined,
            timestamp,
            details: val?.details || undefined,
          });
        });
    }

    // Merge any locally captured authentication logs (e.g. failed login attempts made while unauthenticated)
    try {
      const pendingRaw = localStorage.getItem('sgm_pending_auth_activities');
      if (pendingRaw) {
        const pendingList: FarmActivity[] = JSON.parse(pendingRaw);
        if (Array.isArray(pendingList) && pendingList.length > 0) {
          const toFlush: FarmActivity[] = [];
          pendingList.forEach(pending => {
            if (pending && pending.id && !seenActIds.has(pending.id) && !isRecordDeleted('activities', pending.id)) {
              seenActIds.add(pending.id);
              parsedActivities.push(pending);
              toFlush.push(pending);
            }
          });
          if (toFlush.length > 0 && auth.currentUser) {
            Promise.allSettled(
              toFlush.map(item => syncWriteToRtdb('activities', item.id, item, true))
            ).then(() => {
              try {
                localStorage.removeItem('sgm_pending_auth_activities');
              } catch {}
            });
          } else if (toFlush.length === 0) {
            localStorage.removeItem('sgm_pending_auth_activities');
          }
        }
      }
    } catch {}

    if (rawAct || parsedActivities.length > 0) {
      parsedActivities.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
      setActivities(parsedActivities);
      try {
        localStorage.setItem('sgm_farm_activities', JSON.stringify(parsedActivities));
      } catch {}
    }

    // Farm tasks
    const rawTasks = mergeRawEntity('farm_tasks', ['tasks', 'chores']);
    if (rawTasks) {
      const todayStr = new Date().toISOString().split('T')[0];
      const parsedTasks: FarmTaskItem[] = (Array.isArray(rawTasks) ? rawTasks : Object.values(rawTasks))
        .filter((val: any) => {
          if (!val) return false;
          const id = String(val.id || '');
          const title = String(val.title || '').toLowerCase();
          const desc = String(val.description || '').toLowerCase();
          const isQuar =
            title.includes('quarantine') ||
            desc.includes('quarantine') ||
            id.includes('quarantine') ||
            id.startsWith('tsk-q-');
          if (isQuar) {
            return String(val.title || '').startsWith('Quarantine activity day ') && String(val.due_date) === todayStr;
          }
          return true;
        })
        .map((val: any) => ({
        id: val.id || 'task-' + Math.random().toString(36).slice(2, 8),
        title: val.title || 'Farm Task',
        category: val.category || 'routine',
        subtitle: val.subtitle || undefined,
        description: val.description || undefined,
        due_date: val.due_date || val.dueDate || new Date().toISOString().split('T')[0],
        days_remaining: val.days_remaining != null ? Number(val.days_remaining) : undefined,
        urgency: val.urgency || undefined,
        priority: val.priority || 'Medium',
        assigned_role: val.assigned_role || 'Staff',
        assigned_to_role: val.assigned_to_role || (val.assigned_role === 'Vet' || val.assigned_role === 'Staff' || val.assigned_role === 'All' ? val.assigned_role : undefined),
        assigned_to_name: val.assigned_to_name || val.assigned_to || undefined,
        is_important: Boolean(val.is_important),
        is_completed: Boolean(val.is_completed ?? val.completed),
        completed_at: val.completed_at || val.completedAt || undefined,
        completed_by: val.completed_by || val.completedBy || undefined,
        created_by: val.created_by || undefined,
        action_tab: val.action_tab || undefined,
        goat_id: val.goat_id || undefined,
        goat_tag: val.goat_tag || undefined,
        tag: val.tag || undefined,
        advisor_finding_key: val.advisor_finding_key || undefined,
        outcome_notes: val.outcome_notes || undefined,
        is_dismissed: Boolean(val.is_dismissed),
        created_at: val.created_at || val.createdAt || new Date().toISOString(),
      }));
      setFarmTasks(parsedTasks);
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(parsedTasks));
      } catch {}
    }

    // Quarantine
    const rawQuar = mergeRawEntity('quarantine', ['isolation']);
    if (rawQuar) {
      const parsedQuar: QuarantineRecord[] = (Array.isArray(rawQuar) ? rawQuar : Object.values(rawQuar)).map((val: any) => ({
        id: val.id || 'quar-' + Math.random().toString(36).slice(2, 8),
        goat_id: val.goat_id || val.goatId || val.goat_tag || '',
        goat_name: val.goat_name || val.goatName || '',
        breed: val.breed || '',
        reason: val.reason || 'Observation',
        pen_location: val.pen_location || val.isolation_pen || val.penLocation || 'Isolation Pen 1',
        start_date: val.start_date || val.startDate || new Date().toISOString().split('T')[0],
        expected_end_date: val.expected_end_date || val.expected_release_date || '',
        logged_by: val.logged_by || val.loggedBy || 'Farm Staff',
        role: (['Owner', 'Vet', 'Staff'].includes(val.role) ? val.role : val.role === 'Manager' ? 'Vet' : 'Staff') as UserRole,
        notes: val.notes || '',
        status: val.status === 'Released' ? 'Released' : 'Active',
        released_date: val.released_date || val.actual_release_date || undefined,
        created_at: val.created_at || val.createdAt || new Date().toISOString(),
        routines: val.routines ? ensureArray<QuarantineRoutineItem>(val.routines) : undefined,
      }));
      quarantineRecordsRef.current = parsedQuar;
      setQuarantineRecords(parsedQuar);
      safeSetItem('sgm_farm_quarantine', JSON.stringify(parsedQuar));
    }

    // Daily Reports
    const rawReports = mergeRawEntity('daily_reports', ['reports', 'daily_report']);
    if (rawReports) {
      const parsedReports: DailyReportRecord[] = Object.entries(rawReports).map(([k, val]: [string, any]) => ({
        id: k,
        date: val.date || new Date().toISOString().split('T')[0],
        role: val.role || 'Staff',
        reporter_name: val.reporter_name || (val.role === 'Vet' ? 'Attending Veterinarian' : 'Farm staff'),
        submitted_at: val.submitted_at || undefined,
        status: val.status === 'submitted' ? 'submitted' : 'not_submitted',
        is_acknowledged: Boolean(val.is_acknowledged),
        acknowledged_at: val.acknowledged_at || undefined,
        acknowledged_by: val.acknowledged_by || undefined,
        notes: val.notes || '',
        incomplete_reasons: val.incomplete_reasons || {},
        reported_issues: Array.isArray(val.reported_issues) ? val.reported_issues : [],
        created_at: val.created_at || new Date().toISOString(),
      }));
      if (parsedReports.length > 0) {
        setDailyReports(parsedReports);
        safeSetItem('sgm_daily_reports', JSON.stringify(parsedReports));
      }
    }

    // Ensure all parsed records from the database snapshot are safely backed up in local cache
    const cacheBackup = {
      goats: parsedGoats,
      breeding: parsedBreeding,
      health: parsedHealth,
      sales: parsedSales,
      expenses: parsedExpenses,
      workers: parsedWorkers,
      milk: parsedMilk,
      feeds: parsedFeeds,
      medications: parsedMeds,
      kid_growth: parsedKids,
      fodder: parsedFodder,
      machinery: parsedMach,
      farm_inputs: parsedInputs,
      stock_movements: parsedMovements,
      mortalities: parsedMortalities,
    };
    persistRecordsLocally(uid, cacheBackup);
  };

  // Sync with Firebase Realtime Database for ONE FARM (Active for both Owner and Staff)
  useEffect(() => {
    // If not authenticated and no staff or user session
    if (!firebaseUser && !activeStaffUser && !user) {
      if (isDemoMode) {
        setSyncStatus('local_fallback');
        setRecordsLoaded(true);
      }
      return;
    }

    const uid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
    setSyncStatus('connecting');
    setSyncError(null);

    // Primary listener on ONE FARM root nodes and user node
    const rootRef = ref(rtdb);
    const userRootRef = ref(rtdb, `users/${uid}`);

    let userUnsub: (() => void) | null = null;
    const safetyTimer = setTimeout(() => {
      setRecordsLoaded(true);
    }, 2500);

    const unsubscribeRoot = onValue(
      rootRef,
      snapshot => {
        clearTimeout(safetyTimer);
        setSyncStatus('connected');
        setIsFirebaseActive(true);
        setSyncError(null);
        setRecordsLoaded(true);

        if (snapshot.exists() && snapshot.val()) {
          const rootVal = snapshot.val();
          applyDatabaseSnapshot(rootVal, uid);
        }
      },
      error => {
        clearTimeout(safetyTimer);
        console.warn('Realtime Database root listener notice:', error.message);
        if (firebaseUser?.uid) {
          userUnsub = onValue(
            userRootRef,
            userSnap => {
              if (userSnap.exists() && userSnap.val()) {
                applyDatabaseSnapshot(userSnap.val(), uid);
              }
            },
            err => console.warn('User node listener notice:', err.message)
          );
        }
        setSyncStatus('error');
        setSyncError(error.message);
        setRecordsLoaded(true);
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      unsubscribeRoot();
      if (userUnsub) userUnsub();
    };
  }, [firebaseUser?.uid, activeStaffUser?.id, user?.uid]);

  // AUTH ACTIONS
  const login = async (email: string, password?: string, farmName?: string): Promise<{ success: boolean; error?: string }> => {
    if (!email || !email.trim() || !password) {
      void recordAuthActivity({
        action: 'Failed login',
        userName: email?.trim() || 'Unknown User',
        userRole: 'Unknown',
        actionType: 'reported',
      }).catch(() => {});
      return {
        success: false,
        error: 'Invalid login details: Email/username and password are required.',
      };
    }

    const cleanInput = email.trim();
    const cleanEmail = cleanInput.toLowerCase();
    const cleanPassword = password.trim();
    const cleanKey = cleanEmail.replace(/[^a-z0-9_-]/g, '_');

    const isAdminIdentifier = (
      cleanEmail === 'ochiengblasio@gmail.com' ||
      cleanEmail === 'farmlula7@gmail.com' ||
      cleanEmail === 'admin@farm.com' ||
      cleanEmail === 'admin' ||
      cleanEmail === 'owner'
    );

    // 1. ADMIN / OWNER AUTHENTICATION VIA FIREBASE AUTH
    if (isAdminIdentifier) {
      const adminAuthEmail = (cleanEmail === 'admin' || cleanEmail === 'owner')
        ? 'ochiengblasio@gmail.com'
        : cleanEmail;

      let cachedOwnerProfile: Partial<FarmUser> = {};
      try {
        const cached =
          localStorage.getItem(`sgm_profile_email_${adminAuthEmail}`) ||
          localStorage.getItem('sgm_user');
        if (cached) {
          cachedOwnerProfile = JSON.parse(cached);
        }
      } catch {}

      try {
        const userCredential = await withTimeout(
          signInWithEmailAndPassword(auth, adminAuthEmail, cleanPassword),
          8000,
          null as any
        );

        if (!userCredential || !userCredential.user) {
          throw new Error('Authentication failed in Firebase Auth');
        }

        const fbUser = userCredential.user;
        const effectiveOwnerUid = fbUser.uid || 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
        safeSetItem('sgm_primary_farm_uid', effectiveOwnerUid);

        const canonicalFallback = getInitialFarmDataset();
        const localGoats = getInitialSaved('goats', effectiveOwnerUid) ?? canonicalFallback.goats;
        const localBreeding = getInitialSaved('breeding', effectiveOwnerUid) ?? canonicalFallback.breeding;
        const localHealth = getInitialSaved('health', effectiveOwnerUid) ?? canonicalFallback.health;
        const localMilk = getInitialSaved('milk', effectiveOwnerUid) ?? canonicalFallback.milk;
        const localSales = getInitialSaved('sales', effectiveOwnerUid) ?? canonicalFallback.sales;
        const localExpenses = getInitialSaved('expenses', effectiveOwnerUid) ?? canonicalFallback.expenses;
        const localFeeds = getInitialSaved('feeds', effectiveOwnerUid) ?? canonicalFallback.feeds;
        const localMeds = getInitialSaved('medications', effectiveOwnerUid) ?? canonicalFallback.medications;
        const localFodder = getInitialSaved('fodder', effectiveOwnerUid) ?? canonicalFallback.fodder;
        const localMortalities = getInitialSaved('mortalities', effectiveOwnerUid) ?? canonicalFallback.mortalities;
        const localWorkers = getInitialSaved('workers', effectiveOwnerUid) ?? canonicalFallback.workers;
        const localKids = getInitialSaved('kid_growth', effectiveOwnerUid) ?? canonicalFallback.kid_growth;

        setGoats(localGoats || []);
        setBreeding(localBreeding || []);
        setHealth(localHealth || []);
        setMilk(localMilk || []);
        setSales(localSales || []);
        setExpenses(localExpenses || []);
        setFeeds(localFeeds || []);
        setMedications(localMeds || []);
        setFodder(localFodder || []);
        setMortalities(localMortalities || []);
        setWorkers(localWorkers || []);
        setKidGrowthRecords(localKids ? sanitizeKidRecords(localKids) : []);

        const hasLocalData = Boolean(
          (localGoats && localGoats.length > 0) ||
          (localBreeding && localBreeding.length > 0) ||
          (localHealth && localHealth.length > 0) ||
          (localFeeds && localFeeds.length > 0) ||
          (localSales && localSales.length > 0) ||
          (localExpenses && localExpenses.length > 0) ||
          (localMilk && localMilk.length > 0) ||
          (localMeds && localMeds.length > 0) ||
          (localFodder && localFodder.length > 0) ||
          (localMortalities && localMortalities.length > 0)
        );
        setRecordsLoaded(hasLocalData);

        let cachedProfile: Partial<FarmUser> = cachedOwnerProfile;
        try {
          const cached =
            localStorage.getItem(`sgm_profile_${effectiveOwnerUid}`) ||
            localStorage.getItem(`sgm_profile_email_${adminAuthEmail}`) ||
            localStorage.getItem('sgm_user');
          if (cached) {
            cachedProfile = JSON.parse(cached);
          }
        } catch {}

        const adminProfile: FarmUser = {
          uid: effectiveOwnerUid,
          email: fbUser.email || adminAuthEmail,
          farm_name: cachedProfile.farm_name || 'Lula Farm',
          owner_name: cachedProfile.owner_name || 'Blasio Odhiambo',
          manager_name: cachedProfile.manager_name || 'Adenyo',
          location: cachedProfile.location || 'Siaya, Kenya',
          county: cachedProfile.county || 'Siaya',
          country: cachedProfile.country || 'Kenya',
          farm_size: cachedProfile.farm_size || '80 Acres',
          size: cachedProfile.size || '80 Acres',
          primary_breed: cachedProfile.primary_breed || 'Boer & Dairy Galla',
          phone: cachedProfile.phone || '+254 712 345 678',
          bio: cachedProfile.bio || 'Dedicated to high-yield caprine genetics and dairy management.',
          production_focus: cachedProfile.production_focus || 'Dairy & Breeding Stock',
          grazing_system: cachedProfile.grazing_system || 'Zero-Grazing / Intensive',
          founded_year: cachedProfile.founded_year || '2021',
          established_year: cachedProfile.established_year || cachedProfile.founded_year || '2021',
          established_date: cachedProfile.established_date || '',
          created_at: cachedProfile.created_at || new Date().toISOString(),
        };

        setFirebaseUser(fbUser);
        setActiveRole('Owner');
        setActiveStaffUser(null);
        setIsDemoMode(false);
        safeSetItem('sgm_is_demo', 'false');
        safeSetItem('sgm_active_role', 'Owner');
        safeRemoveItem('sgm_active_staff_user');
        safeSetItem('sgm_owner_last_login', new Date().toISOString());
        setUser(adminProfile);
        cacheUserProfileLocally(adminProfile, effectiveOwnerUid);
        setAuthLoading(false);

        void recordAuthActivity({
          action: 'Successful login',
          userId: effectiveOwnerUid,
          userName: adminProfile.owner_name || 'Blasio Odhiambo',
          userRole: 'Owner',
          userLocation: adminProfile.location,
          actionType: 'completed',
        }).catch(() => {});

        return { success: true };
      } catch (authErr: any) {
        setAuthLoading(false);
        console.warn('Firebase Auth admin verification failed:', authErr);
        const code = authErr?.code || '';
        void recordAuthActivity({
          action: 'Failed login',
          userId: 'owner',
          userName: cachedOwnerProfile.owner_name || adminAuthEmail,
          userRole: 'Owner',
          userLocation: cachedOwnerProfile.location,
          actionType: 'reported',
        }).catch(() => {});

        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          return {
            success: false,
            error: 'Invalid password. Admin email and password must match Firebase Authentication.',
          };
        }
        if (code === 'auth/user-not-found') {
          return {
            success: false,
            error: 'Admin account not found in Firebase Authentication.',
          };
        }
        if (code === 'auth/too-many-requests') {
          return {
            success: false,
            error: 'Too many failed login attempts. Please wait a few moments before trying again.',
          };
        }
        return {
          success: false,
          error: authErr?.message || 'Invalid administrator login credentials in Firebase Auth.',
        };
      }
    }

    // 2. STAFF & VET AUTHENTICATION VIA REALTIME DATABASE (PARALLEL LOOKUP)
    let localDeletedList: string[] = [];
    try {
      localDeletedList = JSON.parse(localStorage.getItem('sgm_deleted_staff_ids') || '[]');
    } catch {}

    let matchedWorker: WorkerRecord | null = null;
    const candidateEmails = cleanEmail.includes('@')
      ? [cleanEmail]
      : [cleanEmail, `${cleanEmail}@farm.com`];

    const findWorkerInSnapshot = (snap: any): WorkerRecord | null => {
      if (!snap || !snap.exists() || !snap.val()) return null;
      const rawVal = snap.val();
      const remoteWorkers: WorkerRecord[] = Array.isArray(rawVal) ? rawVal : Object.values(rawVal);
      return (
        remoteWorkers.find((w: any) => {
          if (!w || w.deleted) return false;
          const wEmail = (w.email || '').trim().toLowerCase();
          const wUsername = (w.username || (w.email ? w.email.split('@')[0] : '')).trim().toLowerCase();
          const wId = (w.id || '').trim().toLowerCase();
          return candidateEmails.some(cand => wUsername === cand || wEmail === cand || wId === cand);
        }) || null
      );
    };

    try {
      const [staffAccRes, farmWorkersRes, workersRes, recWorkersRes] = await Promise.allSettled([
        withTimeout(get(ref(rtdb, `staff_accounts/${cleanKey}`)), 2500, null as any),
        withTimeout(get(ref(rtdb, 'farm_workers')), 2500, null as any),
        withTimeout(get(ref(rtdb, 'workers')), 2500, null as any),
        withTimeout(get(ref(rtdb, 'records/workers')), 2500, null as any),
      ]);

      const staffAccountSnap = staffAccRes.status === 'fulfilled' ? staffAccRes.value : null;
      if (staffAccountSnap && staffAccountSnap.exists() && staffAccountSnap.val()) {
        const val = staffAccountSnap.val();
        if (!val.deleted) {
          matchedWorker = val;
        }
      }

      if (!matchedWorker && farmWorkersRes.status === 'fulfilled') {
        matchedWorker = findWorkerInSnapshot(farmWorkersRes.value);
      }
      if (!matchedWorker && workersRes.status === 'fulfilled') {
        matchedWorker = findWorkerInSnapshot(workersRes.value);
      }
      if (!matchedWorker && recWorkersRes.status === 'fulfilled') {
        matchedWorker = findWorkerInSnapshot(recWorkersRes.value);
      }
    } catch (err) {
      console.warn('Realtime database worker lookup notice:', err);
    }

    if (!matchedWorker && workers && workers.length > 0) {
      const foundInState = workers.find((w: WorkerRecord) => {
        if (!w || (w as any).deleted) return false;
        const wEmail = (w.email || '').trim().toLowerCase();
        const wUsername = (w.username || (w.email ? w.email.split('@')[0] : '')).trim().toLowerCase();
        const wId = (w.id || '').trim().toLowerCase();
        return candidateEmails.some(cand => wUsername === cand || wEmail === cand || wId === cand);
      });
      if (foundInState && !localDeletedList.includes(foundInState.id.toLowerCase())) {
        matchedWorker = foundInState;
      }
    }

    if (!matchedWorker) {
      void recordAuthActivity({
        action: 'Failed login',
        userName: cleanInput,
        userRole: 'Unknown',
        actionType: 'reported',
      }).catch(() => {});
      return {
        success: false,
        error: 'Invalid login details: Account not found. Only registered users added by the administrator in database can log in.',
      };
    }

    const matchedRole: UserRole = (matchedWorker.role as string) === 'Manager' ? 'Vet' : (matchedWorker.role || 'Staff');
    const matchedName = matchedWorker.full_name || matchedWorker.username || cleanInput;

    const mId = (matchedWorker.id || '').toLowerCase();
    if (mId && localDeletedList.includes(mId)) {
      void recordAuthActivity({
        action: 'Failed login',
        userId: matchedWorker.id,
        userName: matchedName,
        userRole: matchedRole,
        userLocation: matchedWorker.location,
        actionType: 'reported',
      }).catch(() => {});
      return {
        success: false,
        error: 'This account has been deleted by the farm administrator. You can no longer log in.',
      };
    }

    const assignedPassword = (matchedWorker.password || '').trim();
    if (!assignedPassword) {
      void recordAuthActivity({
        action: 'Failed login',
        userId: matchedWorker.id,
        userName: matchedName,
        userRole: matchedRole,
        userLocation: matchedWorker.location,
        actionType: 'reported',
      }).catch(() => {});
      return {
        success: false,
        error: 'This account has no password configured. Please contact the farm administrator.',
      };
    }
    const isPasswordMatch = await verifyStaffPassword(cleanPassword, assignedPassword);
    if (!isPasswordMatch) {
      void recordAuthActivity({
        action: 'Failed login',
        userId: matchedWorker.id,
        userName: matchedName,
        userRole: matchedRole,
        userLocation: matchedWorker.location,
        actionType: 'reported',
      }).catch(() => {});
      return {
        success: false,
        error: 'Invalid password provided for this account.',
      };
    }

    try {
      const idDelSnap = await withTimeout(get(ref(rtdb, `deleted_staff/${matchedWorker.id}`)), 1500, null as any);
      if (idDelSnap && idDelSnap.exists()) {
        void recordAuthActivity({
          action: 'Failed login',
          userId: matchedWorker.id,
          userName: matchedName,
          userRole: matchedRole,
          userLocation: matchedWorker.location,
          actionType: 'reported',
        }).catch(() => {});
        return {
          success: false,
          error: 'This account has been deleted by the farm administrator. You can no longer log in.',
        };
      }
    } catch {}

    if (!auth.currentUser) {
      try {
        await withTimeout(signInAnonymously(auth), 2000, null as any);
      } catch (anonErr) {
        console.warn('Anonymous staff auth notice:', anonErr);
      }
    }

    const effectiveWorkerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
    safeSetItem('sgm_primary_farm_uid', effectiveWorkerUid);

    const canonicalFallback = getInitialFarmDataset();
    const localGoats = getInitialSaved('goats', effectiveWorkerUid) ?? canonicalFallback.goats;
    const localBreeding = getInitialSaved('breeding', effectiveWorkerUid) ?? canonicalFallback.breeding;
    const localHealth = getInitialSaved('health', effectiveWorkerUid) ?? canonicalFallback.health;
    const localMilk = getInitialSaved('milk', effectiveWorkerUid) ?? canonicalFallback.milk;
    const localSales = getInitialSaved('sales', effectiveWorkerUid) ?? canonicalFallback.sales;
    const localExpenses = getInitialSaved('expenses', effectiveWorkerUid) ?? canonicalFallback.expenses;
    const localFeeds = getInitialSaved('feeds', effectiveWorkerUid) ?? canonicalFallback.feeds;
    const localMeds = getInitialSaved('medications', effectiveWorkerUid) ?? canonicalFallback.medications;
    const localFodder = getInitialSaved('fodder', effectiveWorkerUid) ?? canonicalFallback.fodder;
    const localMortalities = getInitialSaved('mortalities', effectiveWorkerUid) ?? canonicalFallback.mortalities;
    const localWorkers = getInitialSaved('workers', effectiveWorkerUid) ?? canonicalFallback.workers;
    const localKids = getInitialSaved('kid_growth', effectiveWorkerUid) ?? canonicalFallback.kid_growth;

    setGoats(localGoats || []);
    setBreeding(localBreeding || []);
    setHealth(localHealth || []);
    setMilk(localMilk || []);
    setSales(localSales || []);
    setExpenses(localExpenses || []);
    setFeeds(localFeeds || []);
    setMedications(localMeds || []);
    setFodder(localFodder || []);
    setMortalities(localMortalities || []);
    setWorkers(localWorkers || []);
    setKidGrowthRecords(localKids ? sanitizeKidRecords(localKids) : []);

    const hasLocalData = Boolean(
      (localGoats && localGoats.length > 0) ||
      (localBreeding && localBreeding.length > 0) ||
      (localHealth && localHealth.length > 0) ||
      (localFeeds && localFeeds.length > 0) ||
      (localSales && localSales.length > 0) ||
      (localExpenses && localExpenses.length > 0) ||
      (localMilk && localMilk.length > 0) ||
      (localMeds && localMeds.length > 0) ||
      (localFodder && localFodder.length > 0) ||
      (localMortalities && localMortalities.length > 0)
    );
    setRecordsLoaded(hasLocalData);

    const assignedRole: UserRole = matchedRole;
    setActiveRole(assignedRole);
    setActiveStaffUser(assignedRole === 'Owner' ? null : matchedWorker);
    setIsDemoMode(false);
    safeSetItem('sgm_is_demo', 'false');
    safeSetItem('sgm_active_role', assignedRole);
    if (assignedRole !== 'Owner') {
      safeSetItem('sgm_active_staff_user', JSON.stringify(stripWorkerPassword(matchedWorker)));
    } else {
      safeRemoveItem('sgm_active_staff_user');
    }

    const loginTimestamp = new Date().toISOString();
    matchedWorker.last_login = loginTimestamp;
    matchedWorker.is_online = true;
    try {
      update(ref(rtdb, `workers/${matchedWorker.id}`), { last_login: loginTimestamp, is_online: true }).catch(() => {});
      update(ref(rtdb, `farm_workers/${matchedWorker.id}`), { last_login: loginTimestamp, is_online: true }).catch(() => {});
      if (cleanKey) {
        update(ref(rtdb, `staff_accounts/${cleanKey}`), { last_login: loginTimestamp, is_online: true }).catch(() => {});
      }
    } catch {}

    const authenticatedFarmUser: FarmUser = {
      uid: matchedWorker.id,
      email: matchedWorker.email || cleanEmail,
      farm_name: 'Lula Farm',
      owner_name: matchedWorker.full_name,
      location: matchedWorker.location || 'Main Farm Headquarters',
      farm_size: assignedRole === 'Owner' ? '80 Acres' : '15 Acres',
      primary_breed: assignedRole === 'Owner' ? 'Boer & Dairy Galla' : 'Boer & Galla Cross',
      phone: matchedWorker.phone || '+254 712 345 678',
      bio: `Farm ${assignedRole} - ${matchedWorker.full_name}`,
      production_focus: assignedRole === 'Owner' ? 'Dairy & Breeding Stock' : 'Meat & Stud Breeding Stock',
      grazing_system: assignedRole === 'Owner' ? 'Zero-Grazing / Intensive' : 'Semi-Intensive Paddocks',
      founded_year: '2021',
      created_at: matchedWorker.created_at || new Date().toISOString(),
    };
    setUser(authenticatedFarmUser);
    cacheUserProfileLocally(authenticatedFarmUser, matchedWorker.id);
    setAuthLoading(false);

    void recordAuthActivity({
      action: 'Successful login',
      userId: matchedWorker.id,
      userName: matchedName,
      userRole: assignedRole,
      userLocation: matchedWorker.location,
      actionType: 'completed',
    }).catch(() => {});

    return { success: true };
  };

  const signup = async (
    email: string,
    password: string,
    farmName: string,
    profileDetails?: {
      owner_name?: string;
      location?: string;
      farm_size?: string;
      primary_breed?: string;
      phone?: string;
      bio?: string;
      production_focus?: string;
      grazing_system?: string;
      founded_year?: string;
      established_year?: string;
      established_date?: string;
    }
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      setIsDemoMode(false);
      localStorage.removeItem('sgm_is_demo');

      const cleanedFarmName = farmName.trim() || 'Smart Goat Farm';

      // 1. Create account in Firebase Auth
      const userCredential = await withTimeout(
        createUserWithEmailAndPassword(auth, email.trim(), password),
        10000,
        null as any
      );

      if (!userCredential || !userCredential.user) {
        throw new Error('Registration timed out. Please check your network connection.');
      }

      const fbUser = userCredential.user;

      // 2. Set Firebase Auth displayName to the user's farm name
      try {
        await updateProfile(fbUser, { displayName: cleanedFarmName });
      } catch (err) {
        console.warn('Could not update Firebase displayName:', err);
      }

      const newProfile: FarmUser = {
        uid: fbUser.uid,
        email: fbUser.email || email,
        farm_name: cleanedFarmName,
        owner_name: profileDetails?.owner_name?.trim() || '',
        location: profileDetails?.location?.trim() || '',
        farm_size: profileDetails?.farm_size?.trim() || '',
        primary_breed: profileDetails?.primary_breed?.trim() || '',
        phone: profileDetails?.phone?.trim() || '',
        bio: profileDetails?.bio?.trim() || '',
        production_focus: profileDetails?.production_focus?.trim() || '',
        grazing_system: profileDetails?.grazing_system?.trim() || '',
        founded_year: profileDetails?.founded_year?.trim() || '',
        established_year: profileDetails?.established_year?.trim() || profileDetails?.founded_year?.trim() || '',
        established_date: profileDetails?.established_date?.trim() || '',
        created_at: new Date().toISOString(),
      };

      // 3. Reset records to empty for new farm account
      setGoats([]);
      setBreeding([]);
      setHealth([]);
      setSales([]);
      setExpenses([]);
      setWorkers([]);
      setMilk([]);
      setRecordsLoaded(true);

      // 4. Directly activate and log in the user immediately
      setFirebaseUser(fbUser);
      setIsFirebaseActive(true);
      setUser(newProfile);
      setAuthLoading(false);
      cacheUserProfileLocally(newProfile, fbUser.uid);

      // 5. Store user_profile in Firebase Realtime Database in background
      withTimeout(
        set(ref(rtdb, `users/${fbUser.uid}/user_profile`), {
          ...newProfile,
          email_verified: true,
          is_activated: true,
          updated_at: new Date().toISOString(),
        }),
        2500,
        null
      ).catch(e => console.warn('Could not auto-write profile to RTDB:', e));

      return { success: true };
    } catch (err: any) {
      console.warn('Signup error:', err);
      let userFriendlyMessage = err.message || 'Failed to create account';
      if (err.code === 'auth/email-already-in-use') {
        userFriendlyMessage = 'An account with this email address already exists. Please sign in or reset your password.';
      } else if (err.code === 'auth/weak-password') {
        userFriendlyMessage = 'Password must meet security policies: 6+ chars, uppercase, lowercase, number, and special character.';
      } else if (err.code === 'auth/invalid-email') {
        userFriendlyMessage = 'Please enter a valid email address.';
      }
      return { success: false, error: userFriendlyMessage };
    }
  };

  const checkActivationStatus = async (targetEmail?: string): Promise<{ activated: boolean; emailVerified: boolean }> => {
    try {
      const email = (targetEmail || auth.currentUser?.email || '').trim().toLowerCase();
      if (!email && !auth.currentUser) return { activated: false, emailVerified: false };

      if (auth.currentUser) {
        await auth.currentUser.reload().catch(() => {});
      }

      const fbUser = auth.currentUser;
      const isEmailVerified = Boolean(fbUser?.emailVerified);
      const isLocalActivated = localStorage.getItem('sgm_activated_' + email) === 'true';
      const urlParams = new URLSearchParams(window.location.search);
      const isUrlActivated = urlParams.get('activated') === 'true' && (!urlParams.get('email') || urlParams.get('email')?.trim().toLowerCase() === email);

      let isRtdbVerified = false;
      if (fbUser) {
        try {
          const snap = await get(ref(rtdb, `users/${fbUser.uid}/user_profile`));
          if (snap.exists() && (snap.val().email_verified === true || snap.val().is_activated === true)) {
            isRtdbVerified = true;
          }
        } catch {
          // ignore
        }
      }

      const activated = isEmailVerified || isLocalActivated || isUrlActivated || isRtdbVerified;
      if (activated && email) {
        safeSetItem('sgm_activated_' + email, 'true');
      }

      return { activated, emailVerified: isEmailVerified };
    } catch {
      return { activated: false, emailVerified: false };
    }
  };

  const confirmActivation = async (targetEmail?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const email = (targetEmail || auth.currentUser?.email || '').trim().toLowerCase();
      if (!email && !auth.currentUser) {
        return { success: false, error: 'No account email available to activate.' };
      }

      if (email) {
        safeSetItem('sgm_activated_' + email, 'true');
      }

      if (auth.currentUser) {
        await auth.currentUser.reload().catch(() => {});
      }

      const fbUser = auth.currentUser;
      if (fbUser) {
        setFirebaseUser(fbUser);
        setIsFirebaseActive(true);

        let profileName = fbUser.displayName || '';
        const profileRef = ref(rtdb, `users/${fbUser.uid}/user_profile`);
        const profileSnap = await get(profileRef).catch(() => null);

        if (profileSnap && profileSnap.exists()) {
          const val = profileSnap.val();
          profileName = val.farm_name || val.farmName || profileName;
          await set(ref(rtdb, `users/${fbUser.uid}/user_profile/email_verified`), true).catch(() => {});
          await set(ref(rtdb, `users/${fbUser.uid}/user_profile/is_activated`), true).catch(() => {});
        }

        if (!profileName) {
          const prefix = (fbUser.email || email).split('@')[0];
          profileName = prefix.charAt(0).toUpperCase() + prefix.slice(1) + ' Goat Farm';
        }

        const activeProfile: FarmUser = {
          uid: fbUser.uid,
          email: fbUser.email || email,
          farm_name: profileName,
          created_at: profileSnap && profileSnap.exists() && profileSnap.val().created_at
            ? profileSnap.val().created_at
            : new Date().toISOString(),
        };

        setUser(activeProfile);
        cacheUserProfileLocally(activeProfile);
        setRecordsLoaded(true);
      }

      return { success: true };
    } catch (err: any) {
      console.warn('confirmActivation error:', err);
      return { success: false, error: err.message || 'Activation failed.' };
    }
  };

  const resendVerificationEmail = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        return { success: true };
      }
      return { success: false, error: 'No active session found to resend verification link.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to resend verification email.' };
    }
  };

  const updateFarmProfile = async (updates: Partial<FarmUser>): Promise<{ success: boolean; error?: string }> => {
    if (activeRole !== 'Owner') {
      return {
        success: false,
        error: 'Unauthorized: Managers and staff are not permitted to edit farm details. Only the Farm Administrator can modify farm information.',
      };
    }

    try {
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
      const current = user || initialFarmUser;
      const merged: FarmUser = {
        ...current,
        ...updates,
        farm_name: updates.farm_name ? updates.farm_name.trim() : current.farm_name,
      };

      setUser(merged);
      cacheUserProfileLocally(merged, activeUid);

      if (activeUid) {
        const payload = {
          farm_name: merged.farm_name,
          email: merged.email || firebaseUser?.email || '',
          owner_name: merged.owner_name || '',
          location: merged.location || '',
          country: merged.country || '',
          county: merged.county || '',
          farm_size: merged.farm_size || '',
          primary_breed: merged.primary_breed || '',
          phone: merged.phone || '',
          bio: merged.bio || '',
          production_focus: merged.production_focus || '',
          grazing_system: merged.grazing_system || '',
          founded_year: merged.founded_year || '',
          established_year: merged.established_year || merged.founded_year || '',
          established_date: merged.established_date || '',
          logo_url: merged.logo_url || '',
          updated_at: new Date().toISOString(),
          created_at: merged.created_at || new Date().toISOString(),
          is_activated: true,
          email_verified: true,
        };

        const effectiveOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
        safeSetItem('sgm_farm_name', merged.farm_name);
        safeSetItem('sgm_farm_profile', JSON.stringify(merged));
        safeSetItem('sgm_farm_canonical_profile', JSON.stringify(merged));
        safeSetItem(`sgm_profile_${activeUid}`, JSON.stringify(merged));
        safeSetItem(`sgm_profile_${effectiveOwnerUid}`, JSON.stringify(merged));
        if (merged.email) {
          safeSetItem(`sgm_profile_email_${merged.email.toLowerCase()}`, JSON.stringify(merged));
        }

        try {
          // Push to Firebase RTDB across all canonical profile locations so every connected device & listener reflects updates
          await withTimeout(
            Promise.all([
              set(ref(rtdb, `users/${activeUid}/user_profile`), payload),
              set(ref(rtdb, `users/${activeUid}/profile`), payload),
              set(ref(rtdb, `users/${effectiveOwnerUid}/user_profile`), payload),
              set(ref(rtdb, `users/${effectiveOwnerUid}/profile`), payload),
              set(ref(rtdb, `users/one_farm/user_profile`), payload),
              set(ref(rtdb, `users/one_farm/profile`), payload),
              set(ref(rtdb, 'user_profile'), payload),
              set(ref(rtdb, 'profile'), payload),
              set(ref(rtdb, 'farm_profile'), payload),
              set(ref(rtdb, 'farm/profile'), payload),
            ]),
            4500,
            null
          );
        } catch (dbErr: any) {
          console.warn('Realtime database write warning (profile is securely cached locally):', dbErr?.message);
        }

        if (firebaseUser && updates.farm_name) {
          try {
            await updateProfile(firebaseUser, { displayName: updates.farm_name.trim() });
          } catch {
            // ignore
          }
        }
      }

      return { success: true };
    } catch (err: any) {
      console.warn('Update profile error:', err);
      return { success: false, error: err.message || 'Failed to update farm profile' };
    }
  };

  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true };
    } catch (err: any) {
      console.error('Firebase password reset error:', err);
      return { success: false, error: err.message || 'Could not send reset email' };
    }
  };

  const enterDemoMode = () => {
    setIsDemoMode(true);
    safeSetItem('sgm_is_demo', 'true');
    setUser(initialFarmUser);
    setGoats(initialGoats);
    setBreeding(initialBreeding);
    setHealth(initialHealth);
    setSales(initialSales);
    setExpenses(initialExpenses);
    setWorkers(initialWorkers);
    setMilk(initialMilk);
    setSyncStatus('local_fallback');
    setRecordsLoaded(true);
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setFirebaseUser(null);
    setUser(null);
    setIsDemoMode(false);
    setActiveStaffUser(null);
    setActiveRole('Owner');
    safeRemoveItem('sgm_user');
    safeRemoveItem('sgm_is_demo');
    safeRemoveItem('sgm_active_staff_user');
    safeRemoveItem('sgm_active_role');
    setGoats([]);
    setBreeding([]);
    setHealth([]);
    setSales([]);
    setExpenses([]);
    setWorkers([]);
    setMilk([]);
    setFeeds([]);
    setMedications([]);
    setKidGrowthRecords([]);
    setFodder([]);
    setMortalities([]);
    setSyncStatus('local_fallback');
    setRecordsLoaded(true);
  };

  const refreshFromFirebase = async (): Promise<{ success: boolean; message: string }> => {
    try {
      setSyncStatus('connecting');
      const effectiveUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

      // 1. Fetch canonical root snapshot for ONE FARM database
      const rootSnap = await withTimeout(get(ref(rtdb)), 7000, null);
      if (rootSnap && rootSnap.exists() && rootSnap.val()) {
        const rootVal = rootSnap.val();
        applyDatabaseSnapshot(rootVal, effectiveUid);
        setSyncStatus('connected');
        setIsFirebaseActive(true);
        setSyncError(null);
        setRecordsLoaded(true);
        setLastSyncedAt(new Date());
        return {
          success: true,
          message: 'Farm database details successfully fetched & refreshed in real time!',
        };
      }

      // 2. Fallback to user-specific node if root was restricted
      if (effectiveUid && effectiveUid !== 'one_farm') {
        const userSnap = await withTimeout(get(ref(rtdb, `users/${effectiveUid}`)), 5000, null);
        if (userSnap && userSnap.exists() && userSnap.val()) {
          applyDatabaseSnapshot(userSnap.val(), effectiveUid);
          setSyncStatus('connected');
          setIsFirebaseActive(true);
          setSyncError(null);
          setRecordsLoaded(true);
          setLastSyncedAt(new Date());
          return {
            success: true,
            message: 'Farm records successfully fetched from your account!',
          };
        }
      }

      // 3. Fallback to checking farm/records node
      const farmSnap = await withTimeout(get(ref(rtdb, 'farm')), 4000, null);
      if (farmSnap && farmSnap.exists() && farmSnap.val()) {
        applyDatabaseSnapshot(farmSnap.val(), effectiveUid);
        setSyncStatus('connected');
        setIsFirebaseActive(true);
        setSyncError(null);
        setRecordsLoaded(true);
        setLastSyncedAt(new Date());
        return {
          success: true,
          message: 'Farm records fetched from farm storage node!',
        };
      }

      // If remote returned empty, keep local cache intact and confirm connection
      setSyncStatus('connected');
      setIsFirebaseActive(true);
      setSyncError(null);
      setRecordsLoaded(true);
      setLastSyncedAt(new Date());
      return {
        success: true,
        message: 'Connected to farm database. Live sync is active.',
      };
    } catch (e: any) {
      console.warn('refreshFromFirebase warning:', e.message);
      setSyncStatus('error');
      setSyncError(e.message);
      return { success: false, message: e.message || 'Failed to fetch database details' };
    }
  };

  // Helper to persist records in localStorage strictly scoped per user UID
  const persistRecordsLocally = (
    uid: string | null | undefined,
    overrides?: {
      goats?: GoatRecord[];
      breeding?: BreedingRecord[];
      health?: HealthRecord[];
      sales?: SaleRecord[];
      expenses?: ExpenseRecord[];
      workers?: WorkerRecord[];
      milk?: MilkRecord[];
      feeds?: FeedRecord[];
      medications?: MedicationRecord[];
      kid_growth?: KidGrowthRecord[];
      fodder?: FodderRecord[];
      mortalities?: MortalityRecord[];
      machinery?: MachineryRecord[];
      farm_inputs?: FarmInputRecord[];
      stock_movements?: StockMovementRecord[];
      doe_flushing?: DoeFlushingRecord[];
      buck_conditioning?: BuckConditioningRecord[];
      vaccination_events?: VaccinationEvent[];
      suppliers?: SupplierRecord[];
      supply_transactions?: SupplyTransactionRecord[];
    }
  ) => {
    try {
      const effectiveUid = uid || activeUidRef.current;
      if (!effectiveUid) return;

      const key = `sgm_records_${effectiveUid}`;
      let existing: any = {};
      try {
        const raw = safeGetItem(key);
        if (raw) existing = JSON.parse(raw);
      } catch {
        existing = {};
      }

      const payload = {
        goats: overrides?.goats !== undefined ? overrides.goats : (existing.goats || goats || []),
        breeding: overrides?.breeding !== undefined ? overrides.breeding : (existing.breeding || breeding || []),
        health: overrides?.health !== undefined ? overrides.health : (existing.health || health || []),
        sales: overrides?.sales !== undefined ? overrides.sales : (existing.sales || sales || []),
        expenses: overrides?.expenses !== undefined ? overrides.expenses : (existing.expenses || expenses || []),
        workers: overrides?.workers !== undefined ? overrides.workers : (existing.workers || workers || []),
        milk: overrides?.milk !== undefined ? overrides.milk : (existing.milk || milk || []),
        feeds: overrides?.feeds !== undefined ? overrides.feeds : (existing.feeds || feeds || []),
        medications: overrides?.medications !== undefined ? overrides.medications : (existing.medications || medications || []),
        kid_growth: overrides?.kid_growth !== undefined ? overrides.kid_growth : (existing.kid_growth || kidGrowthRecords || []),
        fodder: overrides?.fodder !== undefined ? overrides.fodder : (existing.fodder || fodder || []),
        mortalities: overrides?.mortalities !== undefined ? overrides.mortalities : (existing.mortalities || mortalities || []),
        machinery: overrides?.machinery !== undefined ? overrides.machinery : (existing.machinery || machinery || []),
        farm_inputs: overrides?.farm_inputs !== undefined ? overrides.farm_inputs : (existing.farm_inputs || farmInputs || []),
        stock_movements: overrides?.stock_movements !== undefined ? overrides.stock_movements : (existing.stock_movements || stockMovements || []),
        doe_flushing: overrides?.doe_flushing !== undefined ? overrides.doe_flushing : (existing.doe_flushing || doeFlushingRecords || []),
        buck_conditioning: overrides?.buck_conditioning !== undefined ? overrides.buck_conditioning : (existing.buck_conditioning || buckConditioningRecords || []),
        vaccination_events: overrides?.vaccination_events !== undefined ? overrides.vaccination_events : (existing.vaccination_events || vaccinationEvents || []),
        suppliers: overrides?.suppliers !== undefined ? overrides.suppliers : (existing.suppliers || suppliers || []),
        supply_transactions: overrides?.supply_transactions !== undefined ? overrides.supply_transactions : (existing.supply_transactions || supplyTransactions || []),
        saved_at: new Date().toISOString(),
      };
      const sanitized = sanitizeRecordsForLocalCache(payload);
      const jsonStr = JSON.stringify(sanitized);
      safeSetItem('sgm_farm_canonical_records', jsonStr);
      safeSetItem(key, jsonStr);
      safeSetItem('sgm_records_one_farm', jsonStr);
      safeSetItem('sgm_records_tqKas7ZbvKTnE0FEiGAV0IXXxv63', jsonStr);

      // Propagate inventory changes to all cached worker records so switching profiles or devices preserves restocked balance
      try {
        const rawW = safeGetItem('sgm_workers') || safeGetItem('sgm_farm_canonical_records');
        if (rawW) {
          const parsed = JSON.parse(rawW);
          const wList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.workers) ? parsed.workers : []);
          wList.forEach((w: any) => {
            if (w?.id && w.id !== effectiveUid) {
              const wKey = `sgm_records_${w.id}`;
              const wRaw = safeGetItem(wKey);
              if (wRaw) {
                try {
                  const wParsed = JSON.parse(wRaw);
                  const mergedW = { ...wParsed, ...overrides, saved_at: new Date().toISOString() };
                  safeSetItem(wKey, JSON.stringify(mergedW));
                } catch {}
              } else {
                safeSetItem(wKey, jsonStr);
              }
            }
          });
        }
      } catch {}
    } catch (e) {
      console.warn('LocalStorage backup notice:', e);
    }
  };

  // Sanitize payload to strip all undefined properties so Firebase RTDB never errors
  const cleanRTDB = (val: any): any => {
    if (!val || typeof val !== 'object') return val;
    if (Array.isArray(val)) {
      return val.map(item => cleanRTDB(item));
    }
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        clean[k] = v && typeof v === 'object' ? cleanRTDB(v) : v;
      }
    }
    return clean;
  };

  // High-performance direct sync helper: writes to database via atomic parallel item updates
  const syncWriteToRtdb = async (
    entity: string,
    id: string,
    payload: any,
    suppressErrorState = false
  ): Promise<boolean> => {
    try {
      const sanitized = cleanRTDB(payload);
      const uid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id;
      const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';

      const targetPaths = [
        `${entity}/${id}`,
        `records/${entity}/${id}`,
        `farm/records/${entity}/${id}`,
      ];

      if (uid) {
        targetPaths.push(`users/${uid}/records/${entity}/${id}`);
      }
      targetPaths.push(`users/${canonicalOwnerUid}/records/${entity}/${id}`);
      targetPaths.push(`users/one_farm/records/${entity}/${id}`);

      // Crucial: for inventory entities and shared farm modules, also propagate directly to all worker nodes in RTDB
      // so staff accounts immediately reflect restocks and never get stuck on 0
      if (['feeds', 'medications', 'farm_inputs', 'fodder', 'machinery', 'stock_movements'].includes(entity)) {
        const knownWorkerIds = new Set<string>();
        if (Array.isArray(workers)) {
          workers.forEach(w => {
            if (w?.id) knownWorkerIds.add(w.id);
          });
        }
        try {
          const rawW = safeGetItem('sgm_farm_canonical_records');
          if (rawW) {
            const p = JSON.parse(rawW);
            if (Array.isArray(p.workers)) p.workers.forEach((w: any) => w?.id && knownWorkerIds.add(w.id));
          }
        } catch {}
        knownWorkerIds.forEach(wId => {
          if (wId && wId !== uid && wId !== canonicalOwnerUid) {
            targetPaths.push(`users/${wId}/records/${entity}/${id}`);
          }
        });
      }

      const multiUpdate: Record<string, any> = {};
      targetPaths.forEach(p => {
        if (sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
          for (const [k, v] of Object.entries(sanitized)) {
            multiUpdate[`${p}/${k}`] = v;
          }
        } else {
          multiUpdate[p] = sanitized;
        }
      });

      // Perform atomic single-roundtrip write across all paths for maximum speed and instant responsiveness
      let writeSucceeded = true;
      await update(ref(rtdb), multiUpdate).catch(async () => {
        // Fallback if atomic root multi-update has permission constraint
        const results = await Promise.allSettled(
          targetPaths.map(p => update(ref(rtdb, p), sanitized))
        );
        writeSucceeded = results.some(r => r.status === 'fulfilled');
      });

      if (!suppressErrorState) {
        setSyncStatus('connected');
        setSyncError(null);
      }
      return writeSucceeded;
    } catch (err: any) {
      console.warn(`RTDB write to ${entity}/${id} notice:`, err.message);
      if (!suppressErrorState && (err.message?.includes('PERMISSION_DENIED') || err.message?.includes('permission_denied'))) {
        setSyncStatus('error');
        setSyncError('Firebase Realtime Database rules currently restrict writes. Please publish { ".read": true, ".write": true } in your Firebase Console at https://console.firebase.google.com/project/lula-farm/database/lula-farm-default-rtdb/rules');
      }
      return false;
    }
  };

  // High-performance deletion helper: deletes across database branches via a single fast atomic update
  const syncRemoveFromRtdb = async (entity: string, id?: string) => {
    try {
      const uid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id;
      const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';

      const multiDelete: Record<string, any> = {};

      if (id) {
        multiDelete[`${entity}/${id}`] = null;
        multiDelete[`records/${entity}/${id}`] = null;
        multiDelete[`farm/records/${entity}/${id}`] = null;
        if (uid) {
          multiDelete[`users/${uid}/records/${entity}/${id}`] = null;
          multiDelete[`users/${uid}/${entity}/${id}`] = null;
        }
        multiDelete[`users/${canonicalOwnerUid}/records/${entity}/${id}`] = null;
        multiDelete[`users/one_farm/records/${entity}/${id}`] = null;
        multiDelete[`deleted_records/${entity}/${id}`] = {
          id,
          entity,
          deleted_at: new Date().toISOString(),
        };

        // Update local deleted tombstones
        try {
          const localDelKey = 'sgm_deleted_record_ids';
          const localDel: string[] = JSON.parse(localStorage.getItem(localDelKey) || '[]');
          const itemKey = `${entity}:${id}`;
          if (!localDel.includes(itemKey)) localDel.push(itemKey);
          if (!localDel.includes(id)) localDel.push(id);
          localStorage.setItem(localDelKey, JSON.stringify(localDel));
        } catch {}

        if (['feeds', 'fodder', 'medications', 'machinery', 'farm_inputs', 'stock_movements'].includes(entity)) {
          multiDelete[`deleted_inventory/${id}`] = {
            id,
            entity,
            deleted_at: new Date().toISOString(),
          };
          try {
            const localDel = JSON.parse(localStorage.getItem('sgm_deleted_inventory') || '[]');
            if (!localDel.includes(id)) {
              localDel.push(id);
              localStorage.setItem('sgm_deleted_inventory', JSON.stringify(localDel));
            }
          } catch {}
        }
      } else {
        multiDelete[entity] = null;
        multiDelete[`records/${entity}`] = null;
        multiDelete[`farm/records/${entity}`] = null;
        if (uid) {
          multiDelete[`users/${uid}/records/${entity}`] = null;
        }
        multiDelete[`users/${canonicalOwnerUid}/records/${entity}`] = null;
        multiDelete[`users/one_farm/records/${entity}`] = null;
      }

      // Fast atomic update to delete keys in one operation
      await update(ref(rtdb), multiDelete).catch(async () => {
        if (id) {
          await remove(ref(rtdb, `${entity}/${id}`)).catch(() => {});
        } else {
          await remove(ref(rtdb, entity)).catch(() => {});
        }
      });

      setSyncStatus('connected');
      setSyncError(null);
    } catch (err: any) {
      console.warn(`RTDB remove from ${entity} notice:`, err.message);
    }
  };

  const recordAuthActivity = async (params: {
    action: string;
    details?: string;
    userId?: string;
    userName: string;
    userRole: UserRole | 'Unknown';
    userLocation?: string;
    actionType: 'completed' | 'reported';
  }) => {
    const newActivity: FarmActivity = {
      id: 'act-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      user_id: params.userId,
      user_name: params.userName,
      user_role: params.userRole,
      user_location: params.userLocation,
      action: params.action,
      details: params.details,
      category: 'General',
      action_type: params.actionType,
      timestamp: new Date().toISOString(),
    };

    setActivities(prev => {
      // Guard only against accidental sub-600ms double-firing of the exact same event
      const isRapidDuplicate = prev.slice(0, 3).some(
        a =>
          a.action === newActivity.action &&
          a.user_name === newActivity.user_name &&
          a.details === newActivity.details &&
          Math.abs(new Date(a.timestamp).getTime() - new Date(newActivity.timestamp).getTime()) < 600
      );
      if (isRapidDuplicate) return prev;
      const updated = [newActivity, ...prev].slice(0, 200);
      try {
        localStorage.setItem('sgm_farm_activities', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    const isUnauthenticated = !auth.currentUser;
    try {
      const rawPending = localStorage.getItem('sgm_pending_auth_activities');
      const pending: FarmActivity[] = rawPending ? JSON.parse(rawPending) : [];
      pending.unshift(newActivity);
      localStorage.setItem('sgm_pending_auth_activities', JSON.stringify(pending.slice(0, 50)));
    } catch {}

    await syncWriteToRtdb('activities', newActivity.id, newActivity, isUnauthenticated);
  };

  const logActivity = async (
    action: string,
    category: FarmActivity['category'],
    details?: string,
    actorOverride?: { name?: string; role?: UserRole; actionType?: 'completed' | 'reported' }
  ) => {
    // Tailor activity strictly to the specific active user (Staff, Manager, or Admin)
    let currentUserName = actorOverride?.name;
    let currentUserId: string | undefined = undefined;
    let currentUserRole: UserRole = actorOverride?.role || activeRole;
    let currentUserLocation: string | undefined = undefined;

    if (!currentUserName) {
      if (activeStaffUser) {
        currentUserName = activeStaffUser.full_name || activeStaffUser.username || 'Staff Member';
        currentUserId = activeStaffUser.id;
        currentUserRole = activeStaffUser.role || activeRole || 'Staff';
        currentUserLocation = activeStaffUser.location || 'Assigned Station';
      } else if (activeRole === 'Owner') {
        currentUserName = user?.owner_name || 'Farm Administrator';
        currentUserId = user?.uid || 'owner';
        currentUserRole = 'Owner';
        currentUserLocation = user?.location || 'Farm Executive Headquarters';
      } else if (activeRole === 'Vet') {
        currentUserName = 'Veterinary Officer';
        currentUserId = 'vet';
        currentUserRole = 'Vet';
        currentUserLocation = 'Farm Clinic & Biosecurity Station';
      } else {
        currentUserName = 'Farm Staff';
        currentUserRole = 'Staff';
        currentUserLocation = 'Field Operations';
      }
    }

    // Determine whether this action is a 'completed' action or a 'reported' action
    const actionLower = action.toLowerCase();
    const detailsLower = (details || '').toLowerCase();
    const actionType: 'completed' | 'reported' =
      actorOverride?.actionType ||
      (category === 'Task' ||
       actionLower.startsWith('completed') ||
       actionLower.startsWith('finished') ||
       actionLower.startsWith('marked done') ||
       detailsLower.includes('completed the task')
        ? 'completed'
        : 'reported');

    const newActivity: FarmActivity = {
      id: 'act-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      user_id: currentUserId,
      user_name: currentUserName,
      user_role: currentUserRole,
      user_location: currentUserLocation,
      action,
      details,
      category,
      action_type: actionType,
      timestamp: new Date().toISOString(),
    };

    setActivities(prev => {
      // Guard against double submission or duplicate logging of identical action within 5 seconds
      const isDuplicate = prev.slice(0, 5).some(
        a => a.action === action && Math.abs(new Date(a.timestamp).getTime() - new Date(newActivity.timestamp).getTime()) < 5000
      );
      if (isDuplicate) return prev;
      const updated = [newActivity, ...prev].slice(0, 200);
      try {
        localStorage.setItem('sgm_farm_activities', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    await syncWriteToRtdb('activities', newActivity.id, newActivity);
  };

  const deleteActivity = async (id: string) => {
    // Only Admin / Owner dashboard has delete capability for auditing integrity
    const isAdmin =
      (activeRole === 'Owner' || (activeRole as string) === 'Admin') &&
      (!activeStaffUser || activeStaffUser.role === 'Owner' || (activeStaffUser.role as any) === 'Admin');

    if (!isAdmin) {
      throw new Error(
        'Permission denied: Staff and Managers are not permitted to delete activity records. Only the Farm Administrator can delete activities to ensure auditing integrity.'
      );
    }

    const rawId = id.trim();
    const cleanId = rawId.replace(/^act-/, '');
    const prefixedId = rawId.startsWith('act-') ? rawId : `act-${rawId}`;

    // Identify matching activity (matching raw ID, act- prefixed ID, or stripped ID)
    const target = activities.find(
      a =>
        a.id === rawId ||
        a.id === cleanId ||
        a.id === prefixedId ||
        a.id === `act-${cleanId}` ||
        `act-${a.id}` === rawId ||
        a.id.replace(/^act-/, '') === cleanId
    );
    const targetId = target ? target.id : rawId;
    const targetCleanId = targetId.replace(/^act-/, '');
    const targetPrefixedId = targetId.startsWith('act-') ? targetId : `act-${targetId}`;
    const creatorUserId = target?.user_id;

    // 1. Remove from state immediately
    setActivities(prev => {
      const updated = prev.filter(
        a =>
          a.id !== targetId &&
          a.id !== rawId &&
          a.id !== cleanId &&
          a.id !== prefixedId &&
          a.id !== targetCleanId &&
          a.id !== targetPrefixedId &&
          a.id.replace(/^act-/, '') !== cleanId &&
          a.id.replace(/^act-/, '') !== targetCleanId
      );
      try {
        localStorage.setItem('sgm_farm_activities', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 2. Record tombstones locally so sync never resurrects it
    try {
      const localDelKey = 'sgm_deleted_record_ids';
      const localDel: string[] = JSON.parse(localStorage.getItem(localDelKey) || '[]');
      const keysToAdd = [
        targetId,
        rawId,
        cleanId,
        prefixedId,
        targetCleanId,
        targetPrefixedId,
        `act-${cleanId}`,
        `activities:${targetId}`,
        `activities:${rawId}`,
        `activities:${cleanId}`,
        `activities:${prefixedId}`,
        `activities:${targetCleanId}`,
        `activities:${targetPrefixedId}`,
        `activities:act-${cleanId}`,
        `activities:act-${targetCleanId}`,
      ];
      keysToAdd.forEach(k => {
        if (!localDel.includes(k)) localDel.push(k);
      });
      localStorage.setItem(localDelKey, JSON.stringify(localDel));
    } catch {}

    // 3. Synchronize deletion in RTDB across all locations and team member branches
    try {
      const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
      const currentUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id;

      const tombstone = {
        id: targetId,
        cleanId: targetCleanId,
        entity: 'activities',
        deleted_at: new Date().toISOString(),
        deleted_by: 'Admin',
      };

      // Guaranteed tombstone persistence to RTDB (enables all clients to filter out deleted activity)
      await set(ref(rtdb, `deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      await set(ref(rtdb, `deleted_records/activities/${targetCleanId}`), tombstone).catch(() => {});
      await set(ref(rtdb, `records/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      await set(ref(rtdb, `farm/records/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      await set(ref(rtdb, `users/${canonicalOwnerUid}/records/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      await set(ref(rtdb, `users/one_farm/records/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      if (currentUid) {
        await set(ref(rtdb, `users/${currentUid}/records/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
        await set(ref(rtdb, `users/${currentUid}/deleted_records/activities/${targetId}`), tombstone).catch(() => {});
      }

      // Removal from shared activities locations
      const pathsToRemove = [
        `activities/${targetId}`,
        `activities/${targetCleanId}`,
        `activities/${targetPrefixedId}`,
        `records/activities/${targetId}`,
        `records/activities/${targetCleanId}`,
        `records/activities/${targetPrefixedId}`,
        `farm/records/activities/${targetId}`,
        `farm/records/activities/${targetCleanId}`,
        `farm/records/activities/${targetPrefixedId}`,
        `users/${canonicalOwnerUid}/records/activities/${targetId}`,
        `users/${canonicalOwnerUid}/records/activities/${targetCleanId}`,
        `users/${canonicalOwnerUid}/activities/${targetId}`,
        `users/one_farm/records/activities/${targetId}`,
        `users/one_farm/records/activities/${targetCleanId}`,
        `users/one_farm/activities/${targetId}`,
      ];

      if (currentUid) {
        pathsToRemove.push(
          `users/${currentUid}/records/activities/${targetId}`,
          `users/${currentUid}/records/activities/${targetCleanId}`,
          `users/${currentUid}/activities/${targetId}`,
          `users/${currentUid}/activities/${targetCleanId}`
        );
      }

      // Execute removal for all primary paths
      for (const p of pathsToRemove) {
        await remove(ref(rtdb, p)).catch(() => {});
      }

      // If created by another team member, safely attempt removal from their personal branch
      if (creatorUserId && creatorUserId !== currentUid) {
        await remove(ref(rtdb, `users/${creatorUserId}/records/activities/${targetId}`)).catch(() => {});
        await remove(ref(rtdb, `users/${creatorUserId}/records/activities/${targetCleanId}`)).catch(() => {});
        await remove(ref(rtdb, `users/${creatorUserId}/activities/${targetId}`)).catch(() => {});
        await remove(ref(rtdb, `users/${creatorUserId}/activities/${targetCleanId}`)).catch(() => {});
      }

      // Also clean up across workers
      for (const w of workers) {
        if (w.id && w.id !== currentUid) {
          await remove(ref(rtdb, `users/${w.id}/records/activities/${targetId}`)).catch(() => {});
          await remove(ref(rtdb, `users/${w.id}/activities/${targetId}`)).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('Firebase deleteActivity error:', err);
    }
  };

  const isolateGoatToQuarantine = async (
    goatIdOrTag: string,
    reason: string,
    penLocation: string,
    durationDays: number,
    notes?: string
  ) => {
    const targetGoat = goats.find(g => g.id === goatIdOrTag || (g.tag_number || '').toLowerCase() === goatIdOrTag.toLowerCase());
    const goatTag = targetGoat?.tag_number || goatIdOrTag;
    const goatName = targetGoat?.name || '';
    const goatGroup = targetGoat?.group || 'A';
    const now = new Date();
    const startDateStr = now.toISOString().split('T')[0];
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const expectedEndStr = endDate.toISOString().split('T')[0];
    const currentUserName = user?.owner_name || activeStaffUser?.full_name || (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');

    const initialRoutines = createInitialQuarantineRoutines(startDateStr);

    const qRecord: QuarantineRecord = {
      id: 'qr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      goat_id: goatTag,
      goat_name: goatName,
      breed: targetGoat?.breed || '',
      group: goatGroup,
      reason,
      pen_location: penLocation || 'Isolation Pen 1',
      start_date: startDateStr,
      expected_end_date: expectedEndStr,
      logged_by: currentUserName,
      role: activeRole,
      notes: notes || '',
      status: 'Active',
      created_at: now.toISOString(),
      routines: initialRoutines,
    };

    // 1. Update goat status to Quarantine with 30-day routines (strictly maintaining registered group)
    if (targetGoat) {
      await updateGoat(targetGoat.id, {
        status: 'Quarantine',
        group: goatGroup,
        quarantine_start_date: now.toISOString(),
        quarantine_routines: initialRoutines,
      });
    }

    // 2. Add quarantine record to state and sync
    setQuarantineRecords(prev => {
      const updated = [qRecord, ...prev];
      try {
        localStorage.setItem('sgm_farm_quarantine', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    await syncWriteToRtdb('quarantine', qRecord.id, qRecord);

    // 3. Daily quarantine activity is automatically populated for staff each morning via getDailyFarmOperationTasks.
    // Future milestone tasks (Day 7, Day 14) are not pre-scheduled into the daily task list ahead of time.

    // 4. Log activity
    await logActivity(
      `Isolated Goat #${goatTag} (${goatName || targetGoat?.breed || 'Livestock'}) to Quarantine`,
      'Quarantine',
      `Pen: ${penLocation} • Reason: ${reason} • Duration: ${durationDays} days`
    );
  };

  const releaseGoatFromQuarantine = async (quarantineId: string, goatTag: string, targetGroup?: string) => {
    const cleanTarget = (goatTag || '').trim().toUpperCase().replace(/^#+/, '');
    const matched = goatsRef.current.find(
      g =>
        (g.tag_number || '').trim().toUpperCase().replace(/^#+/, '') === cleanTarget ||
        g.id === goatTag
    );
    await bulkReleaseFromQuarantine([
      {
        quarantineId,
        goatId: matched?.id || goatTag,
        goatTag: matched?.tag_number || goatTag,
        targetGroup: targetGroup || matched?.group || 'A',
      },
    ]);
  };

  const bulkReleaseFromQuarantine = async (
    items: {
      quarantineId?: string;
      goatId: string;
      goatTag: string;
      targetGroup?: string;
      examiner?: string;
      targetPen?: string;
      notes?: string;
    }[]
  ) => {
    if (!items || items.length === 0) return;
    const now = new Date().toISOString();
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';

    const targetIdSet = new Set(items.map(i => i.goatId).filter(Boolean));
    const targetTagSet = new Set(
      items.map(i => (i.goatTag || '').trim().toUpperCase().replace(/^#+/, '')).filter(Boolean)
    );
    const targetQuarIdSet = new Set(
      items.map(i => i.quarantineId).filter((id): id is string => Boolean(id && !id.startsWith('temp-')))
    );

    const groupByGoatId = new Map<string, string>();
    items.forEach(item => {
      if (item.goatId && item.targetGroup) {
        groupByGoatId.set(item.goatId, item.targetGroup);
      }
    });

    const qIdsToRelease: string[] = [];
    const nextQuarRecords = quarantineRecordsRef.current.map(q => {
      const qClean = (q.goat_id || '').trim().toUpperCase().replace(/^#+/, '');
      const matchesQ =
        targetQuarIdSet.has(q.id) ||
        (q.status === 'Active' && (targetTagSet.has(qClean) || targetIdSet.has(q.goat_id)));
      if (matchesQ) {
        qIdsToRelease.push(q.id);
        return { ...q, status: 'Released' as const, released_date: now };
      }
      return q;
    });
    quarantineRecordsRef.current = nextQuarRecords;
    setQuarantineRecords(nextQuarRecords);
    try {
      localStorage.setItem('sgm_farm_quarantine', JSON.stringify(nextQuarRecords));
    } catch {}

    const goatsToRelease: GoatRecord[] = [];
    const nextGoats = goatsRef.current.map(g => {
      const gClean = (g.tag_number || '').trim().toUpperCase().replace(/^#+/, '');
      if (targetIdSet.has(g.id) || targetTagSet.has(gClean)) {
        const resolvedGroup = groupByGoatId.get(g.id) || g.group || 'A';
        const updatedGoat: GoatRecord = {
          ...g,
          status: 'Active',
          quarantine_start_date: undefined,
          group: resolvedGroup,
        };
        goatsToRelease.push(updatedGoat);
        return updatedGoat;
      }
      return g;
    });
    goatsRef.current = nextGoats;
    setGoats(nextGoats);
    persistRecordsLocally(activeUid, { goats: nextGoats });

    // Persist atomically across all canonical RTDB paths
    const multiUpdate: Record<string, any> = {};
    const goatPaths = (id: string) => [
      `goats/${id}`,
      `records/goats/${id}`,
      `farm/records/goats/${id}`,
      ...(activeUid ? [`users/${activeUid}/records/goats/${id}`] : []),
      `users/${canonicalOwnerUid}/records/goats/${id}`,
      `users/one_farm/records/goats/${id}`,
    ];
    const quarPaths = (qId: string) => [
      `quarantine/${qId}`,
      `records/quarantine/${qId}`,
      `farm/records/quarantine/${qId}`,
      ...(activeUid ? [`users/${activeUid}/records/quarantine/${qId}`] : []),
      `users/${canonicalOwnerUid}/records/quarantine/${qId}`,
      `users/one_farm/records/quarantine/${qId}`,
    ];

    goatsToRelease.forEach(g => {
      goatPaths(g.id).forEach(p => {
        multiUpdate[`${p}/status`] = 'Active';
        multiUpdate[`${p}/quarantine_start_date`] = null;
        multiUpdate[`${p}/group`] = g.group || 'A';
      });
    });

    qIdsToRelease.forEach(qId => {
      if (!qId.startsWith('temp-')) {
        quarPaths(qId).forEach(p => {
          multiUpdate[`${p}/status`] = 'Released';
          multiUpdate[`${p}/released_date`] = now;
        });
      }
    });

    if (Object.keys(multiUpdate).length > 0) {
      await update(ref(rtdb), multiUpdate).catch(async () => {
        await Promise.allSettled([
          ...goatsToRelease.map(g =>
            syncWriteToRtdb('goats', g.id, {
              status: 'Active',
              quarantine_start_date: null,
              group: g.group || 'A',
            })
          ),
          ...qIdsToRelease
            .filter(qId => !qId.startsWith('temp-'))
            .map(qId => syncWriteToRtdb('quarantine', qId, { status: 'Released', released_date: now })),
        ]);
      });
    }

    const firstTag = items[0].goatTag.replace(/^#+/, '');
    if (items.length === 1) {
      const targetGroup = items[0].targetGroup || goatsToRelease[0]?.group || 'A';
      await logActivity(
        `Released Goat #${firstTag} from Quarantine to main herd (Group ${targetGroup})`,
        'Quarantine',
        `Completed all biosecurity routines & clinical clearance; assigned to general herd`
      );
    } else {
      const tagsPreview = items.slice(0, 5).map(i => `#${i.goatTag.replace(/^#+/, '')}`).join(', ');
      const suffix = items.length > 5 ? ` +${items.length - 5} more` : '';
      await logActivity(
        `Bulk Released ${items.length} animals from Quarantine to main herd (${tagsPreview}${suffix})`,
        'Quarantine',
        `Completed 30-day biosecurity protocol & clinical clearance`
      );
    }
  };

  const bulkUpdateQuarantineRoutines = async (
    goatTagsOrIds: string[],
    routineIds: string[],
    completed: boolean,
    administeredBy?: string,
    notes?: string
  ) => {
    if (!goatTagsOrIds || goatTagsOrIds.length === 0 || !routineIds || routineIds.length === 0) return;

    const cleanTargetInputs = goatTagsOrIds.map(v => (v || '').trim()).filter(Boolean);
    const cleanTargetSet = new Set(cleanTargetInputs.map(v => v.toUpperCase().replace(/^#+/, '')));
    const rawTargetSet = new Set(cleanTargetInputs.map(v => v.toUpperCase()));
    const routineIdSet = new Set(routineIds);

    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];
    const currentUserName =
      administeredBy ||
      user?.owner_name ||
      activeStaffUser?.full_name ||
      (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';

    const currentGoats = goatsRef.current;
    const currentQuarRecords = quarantineRecordsRef.current;

    const updatedGoatsMap = new Map<string, { goat: GoatRecord; routines: QuarantineRoutineItem[]; changedNames: { name: string; category: string }[] }>();
    const updatedQuarMap = new Map<string, { qId: string; routines: QuarantineRoutineItem[] }>();
    const matchedTagCleanSet = new Set<string>();
    const matchedGoatIdSet = new Set<string>();

    // 1. Synchronously compute updated goats from live ref (zero React 18 deferred closure bugs)
    const nextGoats = currentGoats.map(g => {
      const gTagClean = (g.tag_number || '').trim().toUpperCase().replace(/^#+/, '');
      const gIdUpper = (g.id || '').trim().toUpperCase();
      const isMatch =
        cleanTargetSet.has(gTagClean) ||
        rawTargetSet.has(gIdUpper) ||
        cleanTargetInputs.includes(g.id);

      if (!isMatch) return g;

      matchedGoatIdSet.add(g.id);
      if (gTagClean) matchedTagCleanSet.add(gTagClean);

      // Pull fallback routines from matching active quarantine record if goat lacks routines
      const matchingQ = currentQuarRecords.find(q => {
        if (q.status !== 'Active') return false;
        const qClean = (q.goat_id || '').trim().toUpperCase().replace(/^#+/, '');
        return qClean === gTagClean || q.goat_id === g.id || qClean === gIdUpper;
      });

      const currentGoatR = ensureArray<QuarantineRoutineItem>(g.quarantine_routines);
      const currentQuarR = ensureArray<QuarantineRoutineItem>(matchingQ?.routines);
      const baseRoutines =
        currentGoatR.length > 0
          ? currentGoatR
          : currentQuarR.length > 0
          ? currentQuarR
          : createInitialQuarantineRoutines(g.quarantine_start_date?.split('T')[0] || matchingQ?.start_date || todayStr);

      const changedNames: { name: string; category: string }[] = [];
      const updatedRoutines = baseRoutines.map(r => {
        if (routineIdSet.has(r.id)) {
          changedNames.push({ name: r.name, category: r.category });
          return cleanRTDB({
            ...r,
            completed,
            completed_date: completed ? todayStr : undefined,
            administered_by: completed ? currentUserName : undefined,
            notes: notes !== undefined ? notes : r.notes,
          });
        }
        return cleanRTDB(r);
      });

      const updatedGoat: GoatRecord = {
        ...g,
        status: 'Quarantine' as const,
        quarantine_start_date: g.quarantine_start_date || nowIso,
        quarantine_routines: updatedRoutines,
      };
      updatedGoatsMap.set(g.id, { goat: updatedGoat, routines: updatedRoutines, changedNames });
      return updatedGoat;
    });

    // 2. Synchronously compute updated quarantineRecords
    const nextQuarRecords = currentQuarRecords.map(q => {
      if (q.status !== 'Active') return q;
      const qGoatClean = (q.goat_id || '').trim().toUpperCase().replace(/^#+/, '');
      const qGoatUpper = (q.goat_id || '').trim().toUpperCase();
      const isMatch =
        cleanTargetSet.has(qGoatClean) ||
        matchedTagCleanSet.has(qGoatClean) ||
        matchedGoatIdSet.has(q.goat_id) ||
        rawTargetSet.has(qGoatUpper);

      if (!isMatch) return q;

      // Prefer the authoritative goat routines if this goat was matched above
      const matchedGoatEntry = Array.from(updatedGoatsMap.values()).find(
        entry =>
          (entry.goat.tag_number || '').trim().toUpperCase().replace(/^#+/, '') === qGoatClean ||
          entry.goat.id === q.goat_id
      );

      let updatedR: QuarantineRoutineItem[];
      if (matchedGoatEntry) {
        updatedR = matchedGoatEntry.routines;
      } else {
        const currentR = ensureArray<QuarantineRoutineItem>(q.routines);
        const baseR =
          currentR.length > 0
            ? currentR
            : createInitialQuarantineRoutines(q.start_date || todayStr);
        updatedR = baseR.map(r => {
          if (routineIdSet.has(r.id)) {
            return cleanRTDB({
              ...r,
              completed,
              completed_date: completed ? todayStr : undefined,
              administered_by: completed ? currentUserName : undefined,
              notes: notes !== undefined ? notes : r.notes,
            });
          }
          return cleanRTDB(r);
        });
      }

      updatedQuarMap.set(q.id, { qId: q.id, routines: updatedR });
      return { ...q, routines: updatedR };
    });

    // 3. Apply immediate optimistic state & localStorage updates synchronously
    goatsRef.current = nextGoats;
    quarantineRecordsRef.current = nextQuarRecords;
    setGoats(nextGoats);
    setQuarantineRecords(nextQuarRecords);
    persistRecordsLocally(activeUid, { goats: nextGoats });
    safeSetItem('sgm_farm_quarantine', JSON.stringify(nextQuarRecords));

    // 4. Prepare atomic Firebase RTDB multi-path update across ALL canonical paths
    // (must run across all canonical paths BEFORE any health/task writes trigger onValue snapshots!)
    const multiUpdate: Record<string, any> = {};
    const buildEntityPaths = (entity: string, id: string) => [
      `${entity}/${id}`,
      `records/${entity}/${id}`,
      `farm/records/${entity}/${id}`,
      ...(activeUid ? [`users/${activeUid}/records/${entity}/${id}`] : []),
      `users/${canonicalOwnerUid}/records/${entity}/${id}`,
      `users/one_farm/records/${entity}/${id}`,
    ];

    updatedGoatsMap.forEach(({ goat, routines }) => {
      const sanitizedRoutines = cleanRTDB(routines);
      const startIso = goat.quarantine_start_date || nowIso;
      buildEntityPaths('goats', goat.id).forEach(p => {
        multiUpdate[`${p}/status`] = 'Quarantine';
        multiUpdate[`${p}/quarantine_start_date`] = startIso;
        multiUpdate[`${p}/quarantine_routines`] = sanitizedRoutines;
      });
    });

    updatedQuarMap.forEach(({ qId, routines }) => {
      const sanitizedRoutines = cleanRTDB(routines);
      buildEntityPaths('quarantine', qId).forEach(p => {
        multiUpdate[`${p}/routines`] = sanitizedRoutines;
      });
    });

    // 5. Batch health records & task completions when marked complete
    const newHealthRecords: HealthRecord[] = [];
    const tasksToComplete: FarmTaskItem[] = [];

    if (completed) {
      let idx = 0;
      updatedGoatsMap.forEach(({ goat, changedNames }) => {
        if (changedNames.length === 0) return;
        const cleanTag = (goat.tag_number || '').trim().toUpperCase().replace(/^#+/, '');

        if (changedNames.length === 1) {
          const item = changedNames[0];
          const checkupType =
            item.category === 'deworming' ? 'Deworming' : item.category === 'vaccine' ? 'Vaccination' : 'Routine';
          newHealthRecords.push({
            id: `hlt-${Date.now().toString(36)}-${idx++}-${Math.random().toString(36).slice(2, 6)}`,
            goat_id: cleanTag,
            condition: `Quarantine: ${item.name}`,
            treatment: `Administered ${item.name} under quarantine SOP protocol. ${notes || ''}`.trim(),
            checkup_date: todayStr,
            checkup_type: checkupType,
            status: 'Healthy',
            vet_name: currentUserName,
          });
        } else {
          newHealthRecords.push({
            id: `hlt-${Date.now().toString(36)}-${idx++}-${Math.random().toString(36).slice(2, 6)}`,
            goat_id: cleanTag,
            condition: `Quarantine Bulk Protocol (${changedNames.length} routines)`,
            treatment: `Completed: ${changedNames.map(c => c.name).join('; ')}. ${notes || ''}`.trim(),
            checkup_date: todayStr,
            checkup_type: 'Routine',
            status: 'Healthy',
            vet_name: currentUserName,
          });
        }

        routineIds.forEach(rId => {
          const taskMatch = farmTasks.find(
            t =>
              (t.goat_id || '').trim().toUpperCase().replace(/^#+/, '') === cleanTag &&
              t.title.includes(rId) &&
              !t.is_completed
          );
          if (taskMatch && !tasksToComplete.some(existing => existing.id === taskMatch.id)) {
            tasksToComplete.push(taskMatch);
          }
        });
      });

      if (newHealthRecords.length > 0) {
        setHealth(prev => {
          const updated = [...newHealthRecords, ...prev];
          persistRecordsLocally(activeUid, { health: updated });
          return updated;
        });

        newHealthRecords.forEach(rec => {
          const sanitizedRec = cleanRTDB(rec);
          buildEntityPaths('health', rec.id).forEach(p => {
            if (sanitizedRec && typeof sanitizedRec === 'object') {
              for (const [k, v] of Object.entries(sanitizedRec)) {
                multiUpdate[`${p}/${k}`] = v;
              }
            }
          });
        });
      }

      if (tasksToComplete.length > 0) {
        const taskIdSet = new Set(tasksToComplete.map(t => t.id));
        setFarmTasks(prev => {
          const updated = prev.map(t =>
            taskIdSet.has(t.id)
              ? { ...t, is_completed: true, completed_at: nowIso, completed_by: currentUserName }
              : t
          );
          try {
            localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
          } catch {}
          return updated;
        });

        tasksToComplete.forEach(t => {
          buildEntityPaths('farm_tasks', t.id).forEach(p => {
            multiUpdate[`${p}/is_completed`] = true;
            multiUpdate[`${p}/completed_at`] = nowIso;
            multiUpdate[`${p}/completed_by`] = currentUserName;
          });
        });
      }
    }

    // 6. Execute single atomic multi-path RTDB write (with fallback)
    if (Object.keys(multiUpdate).length > 0) {
      await update(ref(rtdb), multiUpdate).catch(async () => {
        await Promise.allSettled([
          ...Array.from(updatedGoatsMap.values()).map(({ goat, routines }) =>
            syncWriteToRtdb('goats', goat.id, {
              status: 'Quarantine',
              quarantine_start_date: goat.quarantine_start_date || nowIso,
              quarantine_routines: cleanRTDB(routines),
            })
          ),
          ...Array.from(updatedQuarMap.values()).map(({ qId, routines }) =>
            syncWriteToRtdb('quarantine', qId, { routines: cleanRTDB(routines) })
          ),
          ...newHealthRecords.map(rec => syncWriteToRtdb('health', rec.id, rec)),
        ]);
      });
      setSyncStatus('connected');
      setSyncError(null);
    }

    // 7. Log activity cleanly
    if (completed) {
      const entries = Array.from(updatedGoatsMap.values());
      if (entries.length === 1 && entries[0].changedNames.length === 1) {
        const cleanTag = (entries[0].goat.tag_number || '').trim().toUpperCase().replace(/^#+/, '');
        await logActivity(
          `Completed Quarantine Routine for #${cleanTag}: ${entries[0].changedNames[0].name}`,
          'Quarantine',
          `Administered by ${currentUserName} • Date: ${todayStr}`
        );
      } else if (entries.length > 0) {
        const tagPreview = entries
          .slice(0, 5)
          .map(e => `#${(e.goat.tag_number || '').trim().toUpperCase().replace(/^#+/, '')}`)
          .join(', ');
        const suffix = entries.length > 5 ? ` +${entries.length - 5} more` : '';
        await logActivity(
          `Bulk Completed ${routineIds.length} Quarantine ${routineIds.length === 1 ? 'Routine' : 'Routines'} for ${entries.length} ${entries.length === 1 ? 'animal' : 'animals'} (${tagPreview}${suffix})`,
          'Quarantine',
          `Administered by ${currentUserName} • Date: ${todayStr}`
        );
      }
    }
  };

  const updateQuarantineRoutine = async (
    goatTagOrId: string,
    routineId: string,
    completed: boolean,
    administeredBy?: string,
    notes?: string
  ) => {
    await bulkUpdateQuarantineRoutines([goatTagOrId], [routineId], completed, administeredBy, notes);
  };

  // FARM TASK ACTIONS: Owner, Manager, and Staff can schedule and manage farm tasks
  const addFarmTask = async (taskData: Omit<FarmTaskItem, 'id' | 'created_at'>) => {
    const currentUserName = user?.owner_name || activeStaffUser?.full_name || (activeRole === 'Owner' ? 'Farm Owner' : (activeRole as string) === 'Manager' ? 'Farm Manager' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');
    const id = 'tsk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const newTask: FarmTaskItem = {
      ...taskData,
      id,
      created_by: currentUserName,
      created_at: new Date().toISOString(),
      is_completed: false,
    };

    setFarmTasks(prev => {
      const normSig = `${taskData.title.trim().toLowerCase()}::${taskData.due_date}::${(taskData.goat_id || '').trim().toLowerCase()}`;
      const filtered = prev.filter(t => {
        if (t.id === id) return false;
        const sig = `${(t.title || '').trim().toLowerCase()}::${t.due_date}::${(t.goat_id || '').trim().toLowerCase()}`;
        return sig !== normSig;
      });
      const updated = [newTask, ...filtered];
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    await syncWriteToRtdb('farm_tasks', id, newTask);
    await logActivity(`Scheduled farm task: "${newTask.title}"`, 'Task', `Due: ${newTask.due_date} • Category: ${newTask.category}`);
  };

  const toggleTaskDone = async (taskId: string, isDone: boolean, title?: string, actorName?: string) => {
    let currentUserName = actorName;
    if (!currentUserName) {
      if (activeStaffUser) {
        currentUserName = activeStaffUser.full_name || activeStaffUser.username || '';
      }
      if (!currentUserName) {
        try {
          const cachedStaff = localStorage.getItem('sgm_active_staff_user');
          if (cachedStaff) {
            const parsed = JSON.parse(cachedStaff);
            currentUserName = parsed.full_name || parsed.username || '';
          }
        } catch {}
      }
      if (!currentUserName) {
        if (activeRole === 'Owner') {
          currentUserName = user?.owner_name || 'Farm Owner';
        } else if (activeRole === 'Vet') {
          currentUserName = 'Veterinary Officer';
        } else {
          currentUserName = 'Farm Staff';
        }
      }
    }
    const nowIso = new Date().toISOString();

    let targetTaskTitle = title || '';
    setFarmTasks(prev => {
      const updated = prev.map(t => {
        if (t.id === taskId) {
          targetTaskTitle = t.title;
          return {
            ...t,
            is_completed: isDone,
            completed_at: isDone ? nowIso : undefined,
            completed_by: isDone ? currentUserName : undefined,
          };
        }
        return t;
      });
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    const payload = {
      is_completed: isDone,
      completed_at: isDone ? nowIso : null,
      completed_by: isDone ? currentUserName : null,
    };
    await syncWriteToRtdb('farm_tasks', taskId, payload);

    await logActivity(
      isDone ? `Completed task: "${targetTaskTitle || taskId}"` : `Reopened task: "${targetTaskTitle || taskId}"`,
      'Task',
      isDone ? `${currentUserName} completed the task` : `Reopened by ${currentUserName}`,
      { name: currentUserName, role: activeStaffUser?.role || activeRole, actionType: isDone ? 'completed' : 'reported' }
    );
  };

  const deleteFarmTask = async (taskId: string) => {
    if (activeRole === 'Staff') {
      throw new Error('Permission denied: Only Farm Managers and Owners can delete farm tasks.');
    }
    setFarmTasks(prev => {
      const updated = prev.filter(t => t.id !== taskId);
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    await syncRemoveFromRtdb('farm_tasks', taskId);
  };

  const submitDailyReport = async (reportData: Omit<DailyReportRecord, 'id' | 'created_at'>) => {
    const id = `rep-${reportData.role.toLowerCase()}-${reportData.date}`;
    const newReport: DailyReportRecord = {
      ...reportData,
      id,
      created_at: new Date().toISOString(),
      submitted_at: reportData.submitted_at || new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      status: 'submitted',
    };

    setDailyReports(prev => {
      const filtered = prev.filter(r => r.id !== id);
      const updated = [newReport, ...filtered];
      safeSetItem('sgm_daily_reports', JSON.stringify(updated));
      return updated;
    });

    await syncWriteToRtdb('daily_reports', id, newReport);
    await logActivity(
      `Reported daily ${reportData.role.toLowerCase()} report by ${reportData.reporter_name}`,
      'General',
      `Submitted at ${newReport.submitted_at}. Notes: ${reportData.notes || 'None'}`
    );
  };

  const acknowledgeDailyReport = async (reportId: string) => {
    const currentUserName = user?.owner_name || 'Farm Owner';
    const nowIso = new Date().toISOString();
    let targetRole = 'Staff';

    setDailyReports(prev => {
      const updated = prev.map(r => {
        if (r.id === reportId) {
          targetRole = r.role;
          return {
            ...r,
            is_acknowledged: true,
            acknowledged_at: nowIso,
            acknowledged_by: currentUserName,
          };
        }
        return r;
      });
      safeSetItem('sgm_daily_reports', JSON.stringify(updated));
      return updated;
    });

    await syncWriteToRtdb('daily_reports', reportId, {
      is_acknowledged: true,
      acknowledged_at: nowIso,
      acknowledged_by: currentUserName,
    });

    await logActivity(
      `Owner acknowledged ${targetRole} daily report`,
      'General',
      `Acknowledged by ${currentUserName}`
    );
  };

  const carryOverTask = async (taskId: string, reason?: string) => {
    const target = farmTasks.find(t => t.id === taskId);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    setFarmTasks(prev => {
      const updated = prev.map(t => {
        if (t.id === taskId) {
          return {
            ...t,
            due_date: tomorrowStr,
            urgency: 'routine' as const,
            description: `${t.description || ''} (Carried over: ${reason || 'Not completed'})`.trim(),
          };
        }
        return t;
      });
      safeSetItem('sgm_farm_tasks_list', JSON.stringify(updated));
      return updated;
    });

    await syncWriteToRtdb('farm_tasks', taskId, {
      due_date: tomorrowStr,
      urgency: 'routine',
      description: `${target?.description || ''} (Carried over: ${reason || 'Not completed'})`.trim(),
    });

    await logActivity(
      `Carried over task: "${target?.title || taskId}" to tomorrow`,
      'Task',
      `Rescheduled to ${tomorrowStr}. Reason: ${reason || 'Not completed'}`
    );
  };

  const remindReporter = async (role: 'Staff' | 'Vet') => {
    const roleLabel = role === 'Staff' ? 'Farm Staff' : 'Veterinarian';
    await logActivity(
      `Sent reminder to ${roleLabel} for daily report submission`,
      'General',
      `Pending evening report submission reminder`
    );
  };

  // PRE-BREEDING DOE FLUSHING & BUCK CONDITIONING ACTIONS (Fully stored and synced in Realtime Database)
  const addDoeFlushingRecord = async (data: Omit<DoeFlushingRecord, 'id' | 'created_at'>) => {
    const id = 'flsh-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const createdAt = new Date().toISOString();
    const newRecord: DoeFlushingRecord = {
      ...data,
      id,
      created_at: createdAt,
    };

    setDoeFlushingRecords(prev => {
      const updated = [newRecord, ...prev.filter(r => r.id !== id && r.doe_tag.toUpperCase() !== newRecord.doe_tag.toUpperCase())];
      safeSetItem('sgm_doe_flushing_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
      persistRecordsLocally(activeUid, { doe_flushing: updated });
      return updated;
    });

    await syncWriteToRtdb('doe_flushing', id, cleanRTDB(newRecord));
    await logActivity(`Enrolled Doe #${newRecord.doe_tag} in Pre-Breeding Flushing`, 'Breeding', `Feeding: ${newRecord.feeding_program}`);
  };

  const updateDoeFlushingRecord = async (id: string, updates: Partial<DoeFlushingRecord>) => {
    let targetTag = '';
    setDoeFlushingRecords(prev => {
      const updated = prev.map(r => {
        if (r.id === id) {
          targetTag = r.doe_tag;
          return { ...r, ...updates };
        }
        return r;
      });
      safeSetItem('sgm_doe_flushing_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
      persistRecordsLocally(activeUid, { doe_flushing: updated });
      return updated;
    });

    await syncWriteToRtdb('doe_flushing', id, cleanRTDB(updates));
    if (targetTag) {
      await logActivity(`Updated Pre-Breeding Flushing for Doe #${targetTag}`, 'Breeding');
    }
  };

  const deleteDoeFlushingRecord = async (id: string) => {
    let targetTag = '';
    setDoeFlushingRecords(prev => {
      const target = prev.find(r => r.id === id);
      if (target) targetTag = target.doe_tag;
      const updated = prev.filter(r => r.id !== id);
      safeSetItem('sgm_doe_flushing_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
      persistRecordsLocally(activeUid, { doe_flushing: updated });
      return updated;
    });

    await syncRemoveFromRtdb('doe_flushing', id);
    if (targetTag) {
      await logActivity(`Removed Doe #${targetTag} from Pre-Breeding Preparation`, 'Breeding');
    }
  };

  const addBuckConditioningRecord = async (data: Omit<BuckConditioningRecord, 'id' | 'created_at'>) => {
    const id = 'cond-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const createdAt = new Date().toISOString();
    const newRecord: BuckConditioningRecord = {
      ...data,
      id,
      created_at: createdAt,
    };

    setBuckConditioningRecords(prev => {
      const updated = [newRecord, ...prev.filter(r => r.id !== id && r.buck_tag.toUpperCase() !== newRecord.buck_tag.toUpperCase())];
      safeSetItem('sgm_buck_conditioning_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
      persistRecordsLocally(activeUid, { buck_conditioning: updated });
      return updated;
    });

    await syncWriteToRtdb('buck_conditioning', id, cleanRTDB(newRecord));
    await logActivity(`Enrolled Buck #${newRecord.buck_tag} in Pre-Breeding Conditioning`, 'Breeding', `Readiness: ${newRecord.breeding_readiness}`);
  };

  const updateBuckConditioningRecord = async (id: string, updates: Partial<BuckConditioningRecord>) => {
    let targetTag = '';
    setBuckConditioningRecords(prev => {
      const updated = prev.map(r => {
        if (r.id === id) {
          targetTag = r.buck_tag;
          return { ...r, ...updates };
        }
        return r;
      });
      safeSetItem('sgm_buck_conditioning_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
      persistRecordsLocally(activeUid, { buck_conditioning: updated });
      return updated;
    });

    await syncWriteToRtdb('buck_conditioning', id, cleanRTDB(updates));
    if (targetTag) {
      await logActivity(`Updated Pre-Breeding Conditioning for Buck #${targetTag}`, 'Breeding');
    }
  };

  const deleteBuckConditioningRecord = async (id: string) => {
    let targetTag = '';
    setBuckConditioningRecords(prev => {
      const target = prev.find(r => r.id === id);
      if (target) targetTag = target.buck_tag;
      const updated = prev.filter(r => r.id !== id);
      safeSetItem('sgm_buck_conditioning_records', JSON.stringify(updated));
      const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
      persistRecordsLocally(activeUid, { buck_conditioning: updated });
      return updated;
    });

    await syncRemoveFromRtdb('buck_conditioning', id);
    if (targetTag) {
      await logActivity(`Removed Buck #${targetTag} from Pre-Breeding Preparation`, 'Breeding');
    }
  };

  // MUTATION ACTIONS (Directly synced to Firebase Realtime Database with instant optimistic local persistence)
  const addGoat = async (data: Omit<GoatRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();
    let id = 'gt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const assignedGroup = data.group || 'A';
    const assignedStatus = data.status || 'Active';
    const startDateStr = createdAt.split('T')[0];
    const isQuarantine = assignedStatus === 'Quarantine';
    const quarantineDays = data.quarantine_days || 30;
    const qEndDate = new Date(new Date(createdAt).getTime() + quarantineDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const initialRoutines = isQuarantine
      ? (data.quarantine_routines || createInitialQuarantineRoutines(startDateStr))
      : undefined;

    const cleanTag = String(data.tag_number || '').trim().replace(/^#+/, '');
    const newGoat: GoatRecord = {
      ...data,
      tag_number: cleanTag,
      name: data.name || '',
      id,
      created_at: createdAt,
      group: assignedGroup,
      seller_name: data.seller_name || '',
      purchase_price: data.purchase_price != null ? Number(data.purchase_price) : undefined,
      status: assignedStatus,
      quarantine_start_date: isQuarantine ? (data.quarantine_start_date || createdAt) : undefined,
      quarantine_end_date: isQuarantine ? (data.quarantine_end_date || qEndDate) : undefined,
      quarantine_days: isQuarantine ? quarantineDays : undefined,
      quarantine_reason: isQuarantine ? (data.quarantine_reason || 'New Herd Introduction & Intake Protocol (30-day Quarantine)') : undefined,
      quarantine_routines: initialRoutines,
    };

    // Immediate optimistic update
    setGoats(prev => {
      const updated = [newGoat, ...prev.filter(g => g.id !== id && g.tag_number.toUpperCase() !== cleanTag.toUpperCase())];
      persistRecordsLocally(activeUid, { goats: updated });
      return updated;
    });

    // If quarantine, synchronize with Biosecurity Quarantine Hub
    if (isQuarantine) {
      const currentUserName = user?.owner_name || activeStaffUser?.full_name || 'Farm Staff';
      const qRecord: QuarantineRecord = {
        id: 'qr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        goat_id: newGoat.tag_number,
        goat_name: newGoat.name || '',
        breed: newGoat.breed,
        group: assignedGroup,
        seller_name: newGoat.seller_name,
        purchase_price: newGoat.purchase_price,
        reason: newGoat.quarantine_reason || 'New Herd Introduction & Intake Protocol (30-day Quarantine)',
        pen_location: 'Biosecurity Intake Isolation Bay',
        start_date: startDateStr,
        expected_end_date: qEndDate,
        quarantine_days: quarantineDays,
        routines: initialRoutines,
        logged_by: currentUserName,
        role: activeRole,
        notes: `Intake from ${newGoat.seller_name || 'Vendor'}. Price: $${newGoat.purchase_price || 0}. Group: ${assignedGroup}.`,
        status: 'Active',
        created_at: createdAt,
      };

      setQuarantineRecords(prev => {
        const updated = [qRecord, ...prev.filter(q => q.goat_id.toUpperCase() !== newGoat.tag_number.toUpperCase())];
        safeSetItem('sgm_farm_quarantine', JSON.stringify(updated));
        return updated;
      });
      syncWriteToRtdb('quarantine', qRecord.id, qRecord).catch(() => {});

      // Note: Quarantine activities are unified per day and populated for staff each morning via getDailyFarmOperationTasks.
    }

    const goatPayload: Record<string, any> = {
      id,
      tag_number: newGoat.tag_number,
      name: newGoat.name || '',
      breed: newGoat.breed,
      gender: newGoat.gender,
      dob: newGoat.dob,
      created_at: createdAt,
      status: newGoat.status || 'Active',
      group: assignedGroup,
    };
    if (newGoat.weight_kg !== undefined && newGoat.weight_kg !== null && Number(newGoat.weight_kg) > 0) {
      goatPayload.weight_kg = Number(newGoat.weight_kg);
    }
    if (newGoat.seller_name) goatPayload.seller_name = newGoat.seller_name;
    if (newGoat.purchase_price != null) goatPayload.purchase_price = newGoat.purchase_price;
    if (newGoat.quarantine_start_date) goatPayload.quarantine_start_date = newGoat.quarantine_start_date;
    if (newGoat.quarantine_end_date) goatPayload.quarantine_end_date = newGoat.quarantine_end_date;
    if (newGoat.quarantine_days) goatPayload.quarantine_days = newGoat.quarantine_days;
    if (newGoat.quarantine_reason) goatPayload.quarantine_reason = newGoat.quarantine_reason;
    if (newGoat.quarantine_routines) goatPayload.quarantine_routines = newGoat.quarantine_routines;
    if (newGoat.photo_url) goatPayload.photo_url = newGoat.photo_url;
    if (newGoat.dam_tag) goatPayload.dam_tag = newGoat.dam_tag;
    if (newGoat.sire_tag) goatPayload.sire_tag = newGoat.sire_tag;
    if (newGoat.death_date) goatPayload.death_date = newGoat.death_date;
    if (newGoat.death_cause) goatPayload.death_cause = newGoat.death_cause;
    if (newGoat.death_notes) goatPayload.death_notes = newGoat.death_notes;
    if (newGoat.death_examiner) goatPayload.death_examiner = newGoat.death_examiner;
    if (newGoat.death_age) goatPayload.death_age = newGoat.death_age;
    if (newGoat.death_weight_kg != null) goatPayload.death_weight_kg = newGoat.death_weight_kg;

    await syncWriteToRtdb('goats', id, goatPayload);
    await logActivity(
      `Registered new herd ${newGoat.tag_number} (Group ${assignedGroup} • ${newGoat.breed})`,
      newGoat.status === 'Quarantine' ? 'Quarantine' : 'General',
      `Seller: ${newGoat.seller_name || 'Vendor'} • Price: $${newGoat.purchase_price || 0} • Status: ${newGoat.status}`
    );
    return newGoat;
  };

  const addMultipleGoats = async (goatsData: Omit<GoatRecord, 'id' | 'created_at'>[]): Promise<GoatRecord[]> => {
    if (!goatsData || goatsData.length === 0) return [];
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();

    const createdGoats: GoatRecord[] = [];
    const firebasePayload: Record<string, any> = {};

    for (let i = 0; i < goatsData.length; i++) {
      const data = goatsData[i];
      let id = 'gt-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6);
      if (activeUid) {
        try {
          const goatsRef = ref(rtdb, `users/${activeUid}/records/goats`);
          const newRef = push(goatsRef);
          if (newRef.key) id = newRef.key;
        } catch (err) {
          console.warn('Could not generate goat key:', err);
        }
      }

      const assignedGrp = (data as any).group || 'A';
      const cleanMultipleTag = String(data.tag_number || '').trim().replace(/^#+/, '');
      const isQuar = data.status === 'Quarantine';
      const startIso = isQuar ? (data.quarantine_start_date || createdAt) : undefined;
      const startDateOnly = startIso ? startIso.split('T')[0] : createdAt.split('T')[0];
      const routines = isQuar
        ? (data.quarantine_routines && data.quarantine_routines.length > 0
            ? data.quarantine_routines
            : createInitialQuarantineRoutines(startDateOnly))
        : data.quarantine_routines;
      const newGoat: GoatRecord = {
        ...data,
        tag_number: cleanMultipleTag,
        name: data.name || '',
        id,
        created_at: createdAt,
        group: assignedGrp,
        seller_name: data.seller_name || '',
        purchase_price: data.purchase_price != null ? Number(data.purchase_price) : undefined,
        quarantine_start_date: startIso,
        quarantine_routines: routines,
      };
      createdGoats.push(newGoat);

      const payload: Record<string, any> = {
        id,
        tag_number: cleanMultipleTag,
        name: newGoat.name || '',
        breed: newGoat.breed,
        gender: newGoat.gender,
        dob: newGoat.dob,
        created_at: createdAt,
        status: newGoat.status || 'Active',
        group: assignedGrp,
      };
      if (newGoat.weight_kg !== undefined && newGoat.weight_kg !== null && Number(newGoat.weight_kg) > 0) {
        payload.weight_kg = Number(newGoat.weight_kg);
      }
      if (newGoat.seller_name) payload.seller_name = newGoat.seller_name;
      if (newGoat.purchase_price != null) payload.purchase_price = newGoat.purchase_price;
      if (newGoat.quarantine_start_date) payload.quarantine_start_date = newGoat.quarantine_start_date;
      if (newGoat.quarantine_routines) payload.quarantine_routines = cleanRTDB(newGoat.quarantine_routines);
      if (newGoat.photo_url) payload.photo_url = newGoat.photo_url;
      if (newGoat.dam_tag) payload.dam_tag = newGoat.dam_tag;
      if (newGoat.sire_tag) payload.sire_tag = newGoat.sire_tag;

      const canonicalOwnerUid = 'tqKas7ZbvKTnE0FEiGAV0IXXxv63';
      firebasePayload[`goats/${id}`] = payload;
      firebasePayload[`records/goats/${id}`] = payload;
      firebasePayload[`farm/records/goats/${id}`] = payload;
      if (activeUid) {
        firebasePayload[`users/${activeUid}/records/goats/${id}`] = payload;
      }
      firebasePayload[`users/${canonicalOwnerUid}/records/goats/${id}`] = payload;
      firebasePayload[`users/one_farm/records/goats/${id}`] = payload;
    }

    const newIds = new Set(createdGoats.map(g => g.id));
    const newTags = new Set(createdGoats.map(g => g.tag_number.toUpperCase()));
    const nextGoats = [...createdGoats, ...goatsRef.current.filter(g => !newIds.has(g.id) && !newTags.has(g.tag_number.toUpperCase()))];
    goatsRef.current = nextGoats;
    setGoats(nextGoats);
    persistRecordsLocally(activeUid, { goats: nextGoats });

    if (Object.keys(firebasePayload).length > 0) {
      try {
        await update(ref(rtdb), firebasePayload);
        setSyncStatus('connected');
        setSyncError(null);
      } catch (err: any) {
        console.warn('Firebase addMultipleGoats error:', err);
      }
    }

    return createdGoats;
  };

  const updateGoat = async (id: string, updates: Partial<GoatRecord>) => {
    // Quarantine status, isolation/release, routine animal operational updates (pen, weight, health notes, pregnancy),
    // and veterinary clinical examinations are permitted for Veterinarians, Staff, Managers, and Owners.
    // Master registry record editing (tag number, breed, dob, sex, parentage, purchase info, etc.) and deletions remain Owner-only.
    const isVet = activeRole === 'Vet' || activeStaffUser?.role === 'Vet';
    const isQuarantineOrOperationalUpdate = Object.keys(updates).every(k =>
      k === 'status' ||
      k === 'quarantine_start_date' ||
      k === 'quarantine_end_date' ||
      k === 'quarantine_reason' ||
      k === 'quarantine_routines' ||
      k === 'quarantine_days' ||
      k === 'pen_id' ||
      k === 'pen_name' ||
      k === 'weight_kg' ||
      k === 'weight_logs' ||
      k === 'notes' ||
      k === 'is_pregnant' ||
      k === 'awaiting_vet_confirmation' ||
      k === 'group' ||
      k === 'health_history' ||
      k === 'death_reported_by' ||
      k === 'death_reported_at' ||
      k === 'death_sighting_notes' ||
      k === 'death_sighting_photo' ||
      k === 'death_date' ||
      k === 'death_cause' ||
      k === 'death_notes' ||
      k === 'death_examiner' ||
      k === 'death_age' ||
      k === 'death_weight_kg' ||
      k === 'flushing_status' ||
      k === 'flushing_start_date' ||
      k === 'buck_conditioning_status' ||
      k === 'buck_conditioning_start_date' ||
      k === 'bcs_score' ||
      k === 'scrotal_circumference_cm'
    );

    if (activeRole !== 'Owner' && !isVet && !isQuarantineOrOperationalUpdate) {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const nowIso = new Date().toISOString();
    const todayDateStr = nowIso.split('T')[0];

    // Maintain adult weight logs and compute weight gain mechanism
    let calculatedWeightLogs: GoatWeightLog[] | undefined = updates.weight_logs;
    if (updates.weight_kg !== undefined && !updates.weight_logs) {
      const targetGoat = goats.find(g => g.id === id);
      const newWeight = Number(updates.weight_kg);
      const existingLogs: GoatWeightLog[] = targetGoat?.weight_logs ? [...targetGoat.weight_logs] : [];

      if (existingLogs.length === 0 && targetGoat && targetGoat.weight_kg !== undefined && targetGoat.weight_kg > 0) {
        const prevDate = targetGoat.created_at
          ? targetGoat.created_at.split('T')[0]
          : '2026-10-28';
        existingLogs.push({
          id: 'log-baseline-' + targetGoat.id,
          date: prevDate,
          weight_kg: Number(targetGoat.weight_kg),
          notes: 'Initial recorded weight',
          recorded_by: 'Farm Registry'
        });
      }

      // Always append the new weigh-in so previous records remain on the list as 1, 2, 3...
      existingLogs.push({
        id: 'log-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        date: todayDateStr,
        weight_kg: newWeight,
        notes: 'Weigh-in record',
        recorded_by: activeStaffUser?.full_name || 'Staff'
      });

      existingLogs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      existingLogs.forEach((log, lIdx) => {
        if (lIdx > 0) {
          const prevLog = existingLogs[lIdx - 1];
          const diff = Number((log.weight_kg - prevLog.weight_kg).toFixed(1));
          log.change_kg = diff;
          const days = Math.max(1, Math.round((new Date(log.date).getTime() - new Date(prevLog.date).getTime()) / (1000 * 60 * 60 * 24)));
          log.daily_gain_g = Math.round((diff / days) * 1000);
        } else {
          log.change_kg = undefined;
          log.daily_gain_g = undefined;
        }
      });

      calculatedWeightLogs = existingLogs;
      updates.weight_logs = existingLogs;
    }

    setGoats(prevGoats => {
      const nextGoats = prevGoats.map(g => {
        if (g.id !== id) return g;
        let newStatus = updates.status !== undefined ? updates.status : g.status;
        if (g.status === 'Quarantine' && updates.status && updates.status !== 'Quarantine') {
          if (updates.status !== 'Dead' && updates.status !== 'Sold' && !(updates as any).is_quarantine_release) {
            newStatus = 'Quarantine';
          }
        }

        const next = { ...g, ...updates, status: newStatus };
        if (calculatedWeightLogs) {
          next.weight_logs = calculatedWeightLogs;
        }
        if (newStatus === 'Quarantine') {
          next.quarantine_start_date = g.quarantine_start_date || updates.quarantine_start_date || nowIso;
        } else {
          next.quarantine_start_date = undefined;
        }
        return next;
      });
      goatsRef.current = nextGoats;
      persistRecordsLocally(activeUid, { goats: nextGoats });
      return nextGoats;
    });

    if (activeUid) {
      try {
        const targetGoat = goatsRef.current.find(g => g.id === id);
        let finalStatus = updates.status;
        if (targetGoat?.status === 'Quarantine' && updates.status && updates.status !== 'Quarantine') {
          if (updates.status !== 'Dead' && updates.status !== 'Sold' && !(updates as any).is_quarantine_release) {
            finalStatus = 'Quarantine';
          }
        }

        const sanitizedUpdates: Record<string, any> = {};
        Object.entries(updates).forEach(([k, v]) => {
          if (k === 'status' && finalStatus !== undefined) {
            sanitizedUpdates.status = finalStatus;
          } else if (k === 'is_quarantine_release') {
            // omit internal flag from RTDB
          } else if (v !== undefined) {
            sanitizedUpdates[k] = cleanRTDB(v);
          } else if (k === 'photo_url' || k === 'quarantine_start_date') {
            sanitizedUpdates[k] = null;
          }
        });
        if (calculatedWeightLogs) {
          sanitizedUpdates.weight_logs = cleanRTDB(calculatedWeightLogs);
        }
        if (finalStatus === 'Quarantine') {
          sanitizedUpdates.quarantine_start_date = targetGoat?.quarantine_start_date || updates.quarantine_start_date || nowIso;
        } else if (finalStatus) {
          sanitizedUpdates.quarantine_start_date = null;
        }

        await syncWriteToRtdb('goats', id, sanitizedUpdates);
        setSyncStatus('connected');
        setSyncError(null);
      } catch (err: any) {
        console.warn('Firebase updateGoat error:', err);
      }
    }
  };

  const addGoatWeightRecord = async (goatId: string, weightKg: number, date?: string, notes?: string) => {
    let targetGoat = goats.find(
      g =>
        g.id === goatId ||
        g.tag_number.toLowerCase() === goatId.toLowerCase() ||
        g.tag_number.replace(/^#+/, '').toLowerCase() === goatId.replace(/^#+/, '').toLowerCase()
    );

    if (!targetGoat) {
      const kidRec = (kidGrowthRecords || []).find(
        k =>
          k.id === goatId ||
          (k.kid_tag || '').toLowerCase() === goatId.toLowerCase() ||
          (k.kid_tag || '').replace(/^#+/, '').toLowerCase() === goatId.replace(/^#+/, '').toLowerCase()
      );
      if (kidRec) {
        const kidStatusLower = (kidRec.status || '').trim().toLowerCase();
        if (kidStatusLower === 'sold' || kidStatusLower === 'dead' || kidStatusLower === 'deceased') {
          throw new Error(`Cannot log weight: #${kidRec.kid_tag} is ${kidRec.status}.`);
        }
        const cleanTag = (kidRec.kid_tag || '').replace(/^#+/, '').trim();
        const existingKidWt = kidRec.thirty_day_weight_kg || kidRec.birth_weight_kg;
        targetGoat = await addGoat({
          tag_number: cleanTag,
          name: kidRec.kid_name || `Kid #${cleanTag}`,
          breed: kidRec.breed || '',
          gender: kidRec.gender,
          dob: kidRec.dob,
          weight_kg: existingKidWt && Number(existingKidWt) > 0 ? Number(existingKidWt) : undefined,
          dam_tag: kidRec.dam_tag,
          sire_tag: kidRec.sire_tag,
          status: 'Active',
          group: 'Nursery',
        });
      }
    }

    if (!targetGoat) return;
    const targetStatusLower = (targetGoat.status || 'Active').trim().toLowerCase();
    if (targetStatusLower === 'sold' || targetStatusLower === 'dead' || targetStatusLower === 'deceased' || Boolean(targetGoat.death_date)) {
      throw new Error(`Cannot log weight: #${targetGoat.tag_number} is ${targetGoat.status || 'inactive'}.`);
    }
    const weighDate = date || new Date().toISOString().split('T')[0];
    const existingLogs: GoatWeightLog[] = targetGoat.weight_logs ? [...targetGoat.weight_logs] : [];

    const isKid = Boolean(targetGoat.dob && (Date.now() - new Date(targetGoat.dob).getTime()) < 365 * 24 * 60 * 60 * 1000);
    const addedDate = targetGoat.created_at ? targetGoat.created_at.split('T')[0] : weighDate;

    if (existingLogs.length === 0) {
      const kidRec = (kidGrowthRecords || []).find(
        k => (k.kid_tag || '').replace(/^#+/, '').toUpperCase() === targetGoat!.tag_number.replace(/^#+/, '').toUpperCase()
      );
      const recordedBirthWt = kidRec?.birth_weight_kg && Number(kidRec.birth_weight_kg) > 0
        ? Number(kidRec.birth_weight_kg)
        : (targetGoat as any).birth_weight_kg && Number((targetGoat as any).birth_weight_kg) > 0
        ? Number((targetGoat as any).birth_weight_kg)
        : undefined;

      if (isKid && targetGoat.dob && recordedBirthWt !== undefined) {
        existingLogs.push({
          id: 'log-birth-' + targetGoat.id,
          date: targetGoat.dob,
          weight_kg: recordedBirthWt,
          notes: 'Birth weight',
          recorded_by: 'Farm Registry'
        });
      }

      if (targetGoat.weight_kg !== undefined && targetGoat.weight_kg !== null && Number(targetGoat.weight_kg) > 0) {
        const baselineWt = Number(targetGoat.weight_kg);
        if (recordedBirthWt === undefined || baselineWt !== recordedBirthWt) {
          existingLogs.push({
            id: isKid && recordedBirthWt !== undefined ? 'log-intake-' + targetGoat.id : 'log-baseline-' + targetGoat.id,
            date: addedDate,
            weight_kg: baselineWt,
            notes: isKid && recordedBirthWt !== undefined ? 'Intake weight' : 'Initial recorded weight',
            recorded_by: 'Farm Registry'
          });
        }
      }
    }

    // Always append the new weigh-in as a new record expanding the list
    existingLogs.push({
      id: 'log-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      date: weighDate,
      weight_kg: Number(weightKg),
      notes: notes || 'Routine weigh-in',
      recorded_by: activeStaffUser?.full_name || 'Staff'
    });

    existingLogs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    existingLogs.forEach((log, lIdx) => {
      if (lIdx > 0) {
        const prevLog = existingLogs[lIdx - 1];
        const diff = Number((log.weight_kg - prevLog.weight_kg).toFixed(1));
        log.change_kg = diff;
        const days = Math.max(1, Math.round((new Date(log.date).getTime() - new Date(prevLog.date).getTime()) / (1000 * 60 * 60 * 24)));
        log.daily_gain_g = Math.round((diff / days) * 1000);
      }
    });

    await updateGoat(targetGoat.id, { weight_kg: Number(weightKg), weight_logs: existingLogs });

    // Sync weight back to kid registry if kid
    const matchingKid = (kidGrowthRecords || []).find(
      k => (k.kid_tag || '').replace(/^#+/, '').toLowerCase() === targetGoat!.tag_number.replace(/^#+/, '').toLowerCase()
    );
    if (matchingKid) {
      await updateKidGrowthRecord(matchingKid.id, {
        thirty_day_weight_kg: Number(weightKg),
      });
    }

    await logActivity(
      `Weighed #${targetGoat.tag_number.replace(/^#+/, '')}: ${weightKg} kg`,
      'Task',
      `New weight recorded: ${weightKg} kg (${weighDate})`
    );
  };

  const bulkUpdateGoats = async (ids: string[], updates: Partial<GoatRecord>) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const nowIso = new Date().toISOString();
    const effectiveUpdates: Partial<GoatRecord> = { ...updates };
    if (effectiveUpdates.status === 'Quarantine' && !effectiveUpdates.quarantine_start_date) {
      effectiveUpdates.quarantine_start_date = nowIso;
    } else if (effectiveUpdates.status && effectiveUpdates.status !== 'Quarantine') {
      effectiveUpdates.quarantine_start_date = undefined;
    }

    setIsSyncing(true);
    setGoats(prev => {
      const updated = prev.map(g => (idSet.has(g.id) ? { ...g, ...effectiveUpdates } : g));
      persistRecordsLocally(activeUid, { goats: updated });
      return updated;
    });

    for (const goatId of ids) {
      await syncWriteToRtdb('goats', goatId, effectiveUpdates);
    }
    setIsSyncing(false);
  };

  const bulkDeleteGoats = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setIsSyncing(true);
    setGoats(prev => {
      const updated = prev.filter(g => !idSet.has(g.id));
      persistRecordsLocally(activeUid, { goats: updated });
      return updated;
    });

    for (const goatId of ids) {
      await syncRemoveFromRtdb('goats', goatId);
    }
    setIsSyncing(false);
  };

  const deleteGoat = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setIsSyncing(true);
    setGoats(prev => {
      const updated = prev.filter(g => g.id !== id);
      persistRecordsLocally(activeUid, { goats: updated });
      return updated;
    });

    await syncRemoveFromRtdb('goats', id);
    setIsSyncing(false);
  };

  const sanitizeForRTDB = (data: any): any => {
    if (data === undefined) return null;
    if (data === null || typeof data !== 'object') return data;
    if (Array.isArray(data)) {
      return data.map(item => sanitizeForRTDB(item));
    }
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined) {
        clean[k] = sanitizeForRTDB(v);
      }
    }
    return clean;
  };

  const addBreeding = async (data: Omit<BreedingRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
    let id = 'brd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const breedRef = ref(rtdb, `users/${activeUid}/records/breeding`);
        const newRef = push(breedRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate breed key:', err);
      }
    }

    const newRecord: BreedingRecord = {
      ...data,
      id,
      gestation_days: data.gestation_days || 150,
      status: data.status || 'Active',
      conception_status: data.conception_status || 'Pending',
      confirmation_date: data.confirmation_date || undefined,
      mating_method: data.mating_method || undefined,
      breed: data.breed || undefined,
      sire_group: data.sire_group || undefined,
      dam_group: data.dam_group || undefined,
    };

    const updatedBreeding = [newRecord, ...breeding];
    setBreeding(updatedBreeding);

    // Automatically remove mated female from Pre-Breeding Doe Flushing (males are retained to mate with multiple females)
    const normalizedFemaleTag = (newRecord.female_id || '').replace(/^#+/, '').trim().toUpperCase();
    const shouldAutoRemoveFemaleFlushing =
      Boolean(normalizedFemaleTag) &&
      newRecord.status !== 'Failed' &&
      newRecord.conception_status !== 'Failed';

    let removedFlushingIds: string[] = [];
    let updatedDoeFlushing: DoeFlushingRecord[] | undefined;

    if (shouldAutoRemoveFemaleFlushing) {
      const matched = doeFlushingRecords.filter(
        r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() === normalizedFemaleTag
      );
      if (matched.length > 0) {
        removedFlushingIds = matched.map(r => r.id);
        updatedDoeFlushing = doeFlushingRecords.filter(
          r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() !== normalizedFemaleTag
        );
        setDoeFlushingRecords(prev => {
          const next = prev.filter(
            r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() !== normalizedFemaleTag
          );
          safeSetItem('sgm_doe_flushing_records', JSON.stringify(next));
          return next;
        });
      }
    }

    persistRecordsLocally(activeUid, {
      breeding: updatedBreeding,
      ...(updatedDoeFlushing !== undefined ? { doe_flushing: updatedDoeFlushing } : {}),
    });

    // Explicitly mirror to local canonical storage
    try {
      const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
      const canonical = canonicalRaw ? JSON.parse(canonicalRaw) : {};
      safeSetItem('sgm_farm_canonical_records', JSON.stringify({
        ...canonical,
        breeding: updatedBreeding,
        ...(updatedDoeFlushing !== undefined ? { doe_flushing: updatedDoeFlushing } : {}),
      }));
    } catch {}

    if (removedFlushingIds.length > 0) {
      for (const flushId of removedFlushingIds) {
        syncRemoveFromRtdb('doe_flushing', flushId).catch(() => {});
      }
    }

    // If conception is confirmed, ensure the doe is marked as Pregnant in goats
    if (newRecord.conception_status === 'Confirmed' && newRecord.female_id) {
      const cleanDam = newRecord.female_id.replace(/^#+/, '').trim().toUpperCase();
      const matchedGoat = goats.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanDam || g.id === cleanDam
      );
      if (matchedGoat && matchedGoat.status !== 'Pregnant') {
        updateGoat(matchedGoat.id, { status: 'Pregnant' });
      }
    }

    try {
      const payload: Record<string, any> = {
        female_id: newRecord.female_id,
        male_id: newRecord.male_id,
        mating_date: newRecord.mating_date,
        expected_birth: newRecord.expected_birth,
        gestation_days: newRecord.gestation_days,
        status: newRecord.status,
        conception_status: newRecord.conception_status || 'Pending',
        notes: newRecord.notes || '',
        actual_birth_date: newRecord.actual_birth_date || '',
        kids_born: newRecord.kids_born != null ? newRecord.kids_born : 0,
      };
      if (newRecord.confirmation_date) payload.confirmation_date = newRecord.confirmation_date;
      if (newRecord.mating_method) payload.mating_method = newRecord.mating_method;
      if (newRecord.breed) payload.breed = newRecord.breed;
      if (newRecord.sire_group) payload.sire_group = newRecord.sire_group;
      if (newRecord.dam_group) payload.dam_group = newRecord.dam_group;
      if (newRecord.kid_tags && newRecord.kid_tags.length > 0) {
        payload.kid_tags = newRecord.kid_tags;
      }
      if (newRecord.registered_kids && newRecord.registered_kids.length > 0) {
        payload.registered_kids = newRecord.registered_kids;
      }
      await syncWriteToRtdb('breeding', id, sanitizeForRTDB(payload));
      await logActivity(`Recorded breeding mating: Sire #${newRecord.male_id} x Dam #${newRecord.female_id}`, 'Breeding');
      setSyncStatus('connected');
      setSyncError(null);
    } catch (err: any) {
      console.warn('Firebase addBreeding error:', err);
      setSyncStatus('error');
      setSyncError(err.message || 'Failed to write breeding record to database');
    }
  };

  const updateBreeding = async (id: string, updates: Partial<BreedingRecord>) => {
    // Note: status updates to 'Delivered' via birth recording or conception confirm by managers are allowed if needed,
    // but direct edits/deletes are owner-only.
    if (activeRole !== 'Owner' && activeRole !== 'Vet' && !updates.actual_birth_date && updates.status !== 'Delivered' && updates.conception_status === undefined) {
      throw new Error('Permission denied: Only the Farm Owner can edit or delete breeding records.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
    let fullRecord: BreedingRecord | undefined;

    // Immediately resolve full updated record from current state
    const current = breeding.find(b => b.id === id);
    if (current) {
      fullRecord = { ...current, ...updates };
    } else {
      fullRecord = updates as BreedingRecord;
    }

    const nextBreedingList = breeding.map(b => (b.id === id ? { ...b, ...updates } : b));
    setBreeding(nextBreedingList);
    persistRecordsLocally(activeUid, { breeding: nextBreedingList });

    try {
      const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
      const canonical = canonicalRaw ? JSON.parse(canonicalRaw) : {};
      safeSetItem('sgm_farm_canonical_records', JSON.stringify({
        ...canonical,
        breeding: nextBreedingList,
      }));
    } catch {}

    // If pregnancy is confirmed in update, ensure the doe is marked as Pregnant in goats
    if ((updates.conception_status === 'Confirmed' || fullRecord.conception_status === 'Confirmed') && fullRecord.female_id) {
      if (updates.status !== 'Delivered' && updates.status !== 'Failed' && fullRecord.status !== 'Delivered' && fullRecord.status !== 'Failed') {
        const cleanDam = fullRecord.female_id.trim().toUpperCase();
        const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanDam || g.id === cleanDam);
        if (matchedGoat && matchedGoat.status !== 'Pregnant') {
          updateGoat(matchedGoat.id, { status: 'Pregnant' });
        }
      }
    }

    // If pregnancy delivered or failed, restore doe to Active
    if ((updates.status === 'Delivered' || updates.status === 'Failed' || updates.conception_status === 'Failed') && fullRecord.female_id) {
      const cleanDam = fullRecord.female_id.trim().toUpperCase();
      const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanDam || g.id === cleanDam);
      if (matchedGoat && matchedGoat.status === 'Pregnant') {
        updateGoat(matchedGoat.id, { status: 'Active' });
      }
    }

    try {
      const itemRef = ref(rtdb, `users/${activeUid}/records/breeding/${id}`);
      const snap = await get(itemRef);
      const existingData = snap.exists() ? snap.val() : {};
      const mergedData = { ...existingData, ...fullRecord };
      const cleanPayload = sanitizeForRTDB(mergedData);
      await set(itemRef, cleanPayload);
      await syncWriteToRtdb('breeding', id, cleanPayload);
      if (updates.status === 'Delivered') {
        await logActivity(`Recorded kidding delivery: Dam #${fullRecord.female_id} (${fullRecord.kids_born || 0} kids born)`, 'Breeding');
      } else {
        await logActivity(`Updated breeding record: #${id} (Dam #${fullRecord.female_id})`, 'Breeding');
      }
      setSyncStatus('connected');
      setSyncError(null);
    } catch (err: any) {
      console.warn('Firebase updateBreeding error:', err);
      setSyncStatus('error');
      setSyncError(err.message || 'Failed to update breeding record');
    }
  };

  const deleteBreeding = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    // Handle synthetic records created dynamically for pregnant does in herd
    if (id.startsWith('synth-brd-')) {
      const goatId = id.replace('synth-brd-', '');
      setGoats(prev => {
        const next = prev.map(g => {
          if (g.id === goatId || (g.tag_number || '').trim().toUpperCase() === goatId.trim().toUpperCase()) {
            return { ...g, status: 'Active' as const };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: next });
        return next;
      });
      return;
    }

    let cleanDam = '';
    setBreeding(prevBreeding => {
      const deleted = prevBreeding.find(b => b.id === id);
      const updated = prevBreeding.filter(b => b.id !== id);
      persistRecordsLocally(activeUid, { breeding: updated });

      if (deleted && deleted.female_id) {
        cleanDam = deleted.female_id.trim().toUpperCase();
        const stillPregnant = updated.some(b => 
          (b.female_id || '').trim().toUpperCase() === cleanDam && 
          (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') && 
          b.status !== 'Delivered' && b.status !== 'Failed'
        );
        if (!stillPregnant) {
          setGoats(prevGoats => {
            let changed = false;
            const nextGoats = prevGoats.map(g => {
              const gTag = (g.tag_number || '').trim().toUpperCase();
              const gId = (g.id || '').trim().toUpperCase();
              const gName = (g.name || '').trim().toUpperCase();
              if ((gTag === cleanDam || gId === cleanDam || (cleanDam && gName === cleanDam)) && g.status === 'Pregnant') {
                changed = true;
                return { ...g, status: 'Active' as const };
              }
              return g;
            });
            if (changed) {
              persistRecordsLocally(activeUid, { goats: nextGoats });
              return nextGoats;
            }
            return prevGoats;
          });
        }
      }

      return updated;
    });

    await syncRemoveFromRtdb('breeding', id);
    await logActivity(`Deleted breeding record: #${id}`, 'Breeding');
  };

  const addHealth = async (data: Omit<HealthRecord, 'id'>) => {
    const cleanHealthTarget = (data.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
    const isMortalityEntry = data.checkup_type === 'Mortality' || data.status === 'Deceased';
    if (!isMortalityEntry && cleanHealthTarget) {
      const matchedTargetGoat = goats.find(
        g =>
          (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanHealthTarget ||
          g.id === data.goat_id.trim()
      );
      if (matchedTargetGoat) {
        const st = (matchedTargetGoat.status || '').trim().toLowerCase();
        if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(matchedTargetGoat.death_date)) {
          throw new Error(`Cannot record health activity for #${matchedTargetGoat.tag_number}: animal is ${matchedTargetGoat.status}.`);
        }
      }
    }

    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'hlt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const healthRef = ref(rtdb, `users/${activeUid}/records/health`);
        const newRef = push(healthRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate health key:', err);
      }
    }

    const newRecord: HealthRecord = {
      ...data,
      id,
      checkup_type: data.checkup_type || 'Routine',
      status: data.status || 'Healthy',
    };

    setHealth(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { health: updated });
      return updated;
    });

    // Automatically update goat status based on health record
    // Critical / Under Treatment -> Quarantine
    // Note: NEVER change Dead or Sold goats, and NEVER automatically clear Quarantine goats to Active in health checks!
    // Quarantine clearance requires completing the 30-day protocol and approving herd clearance.
    let matchedHealthGoatId: string | null = null;
    let nextGoatStatus: 'Quarantine' | null = null;

    if (newRecord.checkup_type !== 'Mortality' && newRecord.status !== 'Deceased') {
      if (newRecord.status === 'Under Treatment' || newRecord.status === 'Critical') {
        nextGoatStatus = 'Quarantine';
      }
    }

    if (nextGoatStatus === 'Quarantine') {
      setGoats(prev => {
        const updated = prev.map(g => {
          if (
            g.tag_number.toUpperCase() === newRecord.goat_id.trim().toUpperCase() ||
            g.id === newRecord.goat_id.trim()
          ) {
            // Never overwrite Dead or Sold status
            if (g.status === 'Sold' || g.status === 'Dead') return g;
            matchedHealthGoatId = g.id;
            return { ...g, status: 'Quarantine' as const };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });
    }

    const healthPayload: Record<string, any> = {
      goat_id: newRecord.goat_id,
      condition: newRecord.condition,
      treatment: newRecord.treatment,
      checkup_date: newRecord.checkup_date,
      checkup_type: newRecord.checkup_type,
      status: newRecord.status,
      vet_name: newRecord.vet_name || '',
      is_pregnant: Boolean(newRecord.is_pregnant),
      fetal_age_days: newRecord.fetal_age_days || null,
      custom_gestation_days: newRecord.custom_gestation_days || null,
    };
    if (newRecord.notes) healthPayload.notes = newRecord.notes;
    if (newRecord.mortality_cause) healthPayload.mortality_cause = newRecord.mortality_cause;
    if (newRecord.mortality_examiner) healthPayload.mortality_examiner = newRecord.mortality_examiner;
    if (newRecord.mortality_weight_kg != null) healthPayload.mortality_weight_kg = newRecord.mortality_weight_kg;

    await syncWriteToRtdb('health', id, healthPayload);

    if (matchedHealthGoatId && nextGoatStatus) {
      await syncWriteToRtdb('goats', matchedHealthGoatId, { status: nextGoatStatus });
    }

    await logActivity(
      `Logged ${newRecord.checkup_type || 'health observation'} for #${newRecord.goat_id}`,
      'Health',
      `Condition: ${newRecord.condition} • Treatment: ${newRecord.treatment || 'None'} • Status: ${newRecord.status}`
    );
  };

  const updateHealth = async (id: string, updates: Partial<HealthRecord>) => {
    // Clinical examinations, diagnosis, and treatment logging are core operations permitted for Veterinarians, Staff, and Owners
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setHealth(prev => {
      const updated = prev.map(h => (h.id === id ? { ...h, ...updates } : h));
      persistRecordsLocally(activeUid, { health: updated });
      return updated;
    });

    const sanitizedUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) sanitizedUpdates[k] = v;
      else sanitizedUpdates[k] = null;
    });
    await syncWriteToRtdb('health', id, sanitizedUpdates);
  };

  const deleteHealth = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setHealth(prev => {
      const updated = prev.filter(h => h.id !== id);
      persistRecordsLocally(activeUid, { health: updated });
      return updated;
    });

    await syncRemoveFromRtdb('health', id);
    await logActivity(`Deleted health record #${id}`, 'Health');
  };

  const bulkDeleteHealth = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setHealth(prev => {
      const updated = prev.filter(h => !idSet.has(h.id));
      persistRecordsLocally(activeUid, { health: updated });
      return updated;
    });

    for (const id of ids) {
      await syncRemoveFromRtdb('health', id);
    }
    await logActivity(`Batch deleted ${ids.length} health record(s)`, 'Health');
  };

  // =========================================================================
  // MORTALITY MANAGEMENT ACTIONS (Permanent Mortality Audit Registry & Herd Sync)
  // =========================================================================
  const addMortality = async (data: Omit<MortalityRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    const createdAt = new Date().toISOString();
    let id = 'mort-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const mortRef = ref(rtdb, `users/${activeUid}/records/mortalities`);
        const newRef = push(mortRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate mortality key:', err);
      }
    }

    const rawInputTag = (data.goat_id || '').trim();
    const targetGoat = goats.find(
      g => (g.tag_number || '').trim().toUpperCase() === rawInputTag.toUpperCase() || g.id === data.goat_id
    );
    const cleanTag = (targetGoat ? targetGoat.tag_number : rawInputTag).replace(/^#+/, '').trim().toUpperCase();
    const finalGoatTag = targetGoat?.tag_number || (cleanTag.match(/^gt-[a-z0-9]{6,}-[a-z0-9]+/i) ? (data.goat_name || 'Deceased Goat') : cleanTag);

    const purchasePrice = Number(data.purchase_price ?? targetGoat?.purchase_price ?? 0);
    const sellerName = data.seller_name || targetGoat?.seller_name || '';
    const goatGroup = data.group || targetGoat?.group || '';

    const newRecord: MortalityRecord = {
      ...data,
      id,
      goat_id: finalGoatTag,
      goat_name: data.goat_name || targetGoat?.name,
      purchase_price: purchasePrice,
      financial_loss: purchasePrice,
      seller_name: sellerName,
      group: goatGroup,
      created_at: createdAt,
    };

    setMortalities(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_mortalities', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { mortalities: updated });
      return updated;
    });

    // If purchase price > 0, log an outflow loss to farm financials!
    if (purchasePrice > 0) {
      const lossExpense: ExpenseRecord = {
        id: 'exp-mort-' + id,
        category: 'Other',
        title: `Mortality Outflow Loss: #${cleanTag}`,
        amount: purchasePrice,
        date: data.death_date,
        receipt_number: `MORT-${cleanTag}`,
        notes: `Livestock asset loss write-off for #${cleanTag} (${data.death_cause}). Original seller: ${sellerName || 'Vendor'}. Group: ${goatGroup || '—'}.`,
      };
      setExpenses(prev => {
        const updated = [lossExpense, ...prev.filter(e => e.id !== lossExpense.id)];
        safeSetItem('sgm_expenses', JSON.stringify(updated));
        persistRecordsLocally(activeUid, { expenses: updated });
        return updated;
      });
      syncWriteToRtdb('expenses', lossExpense.id, lossExpense).catch(() => {});
    }

    let matchedGoatId: string | null = null;
    let newlyCreatedDeceasedGoat: GoatRecord | null = null;

    // Synchronize goat status in herd registry to 'Dead' and clear pending death-confirmation/quarantine flags
    setGoats(prevGoats => {
      let goatFound = false;
      const updatedGoats = prevGoats.map(g => {
        if (
          (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag ||
          g.id === data.goat_id ||
          (targetGoat && g.id === targetGoat.id)
        ) {
          goatFound = true;
          matchedGoatId = g.id;
          return {
            ...g,
            status: 'Dead' as const,
            awaiting_vet_confirmation: false,
            death_reported_by: undefined,
            death_sighting_notes: undefined,
            death_date: data.death_date,
            death_cause: data.death_cause,
            death_notes: data.death_notes,
            death_examiner: data.death_examiner,
            death_age: data.death_age,
            death_weight_kg: data.death_weight_kg,
          };
        }
        return g;
      });

      if (!goatFound) {
        // Strictly prevent creating ghost goats with auto-generated internal database IDs
        if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(cleanTag) || !cleanTag) {
          persistRecordsLocally(activeUid, { goats: updatedGoats });
          return updatedGoats;
        }

        const deceasedGoat: GoatRecord = {
          id: 'gt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
          tag_number: cleanTag,
          name: data.goat_name || cleanTag,
          breed: data.breed || 'Recorded Deceased',
          gender: (data.gender === 'Male' ? 'Male' : 'Female') as 'Male' | 'Female',
          dob: data.death_date,
          created_at: createdAt,
          status: 'Dead',
          awaiting_vet_confirmation: false,
          death_date: data.death_date,
          death_cause: data.death_cause,
          death_notes: data.death_notes,
          death_examiner: data.death_examiner,
          death_age: data.death_age,
          death_weight_kg: data.death_weight_kg,
          purchase_price: purchasePrice,
          seller_name: sellerName,
          group: goatGroup,
        };
        newlyCreatedDeceasedGoat = deceasedGoat;
        const finalGoats = [deceasedGoat, ...updatedGoats];
        persistRecordsLocally(activeUid, { goats: finalGoats });
        return finalGoats;
      }

      persistRecordsLocally(activeUid, { goats: updatedGoats });
      return updatedGoats;
    });

    // Sync deceased status to matching kid growth record if this animal is in the nursery registry
    setKidGrowthRecords(prevKids => {
      let changed = false;
      const updatedKids = prevKids.map(k => {
        const kClean = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
        if (kClean === cleanTag || k.id === data.goat_id) {
          changed = true;
          if (k.id && !k.id.startsWith('temp-')) {
            syncWriteToRtdb('kid_growth', k.id, { status: 'Dead' }).catch(() => {});
          }
          return { ...k, status: 'Dead' as const };
        }
        return k;
      });
      if (changed) {
        persistRecordsLocally(activeUid, { kid_growth: updatedKids });
      }
      return updatedKids;
    });

    // Release any active quarantine records for this deceased animal
    const nowIsoMort = new Date().toISOString();
    setQuarantineRecords(prev => {
      const updated = prev.map(q => {
        const qTagClean = (q.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
        if (
          q.status === 'Active' &&
          (qTagClean === cleanTag || (matchedGoatId && q.goat_id === matchedGoatId))
        ) {
          if (q.id && !q.id.startsWith('temp-')) {
            syncWriteToRtdb('quarantine', q.id, {
              status: 'Released',
              released_date: nowIsoMort,
              clearance_notes: 'Animal deceased - excluded from quarantine',
            }).catch(() => {});
          }
          return {
            ...q,
            status: 'Released' as const,
            released_date: nowIsoMort,
            clearance_notes: 'Animal deceased - excluded from quarantine',
          };
        }
        return q;
      });
      try {
        localStorage.setItem('sgm_farm_quarantine', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Auto-complete any pending farm tasks referencing this deceased animal
    setFarmTasks(prev => {
      const updated = prev.map(t => {
        const tGoatClean = (t.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
        const tTitle = (t.title || '').toUpperCase();
        const tDesc = (t.description || '').toUpperCase();
        const matchesDeadGoat =
          (tGoatClean && (tGoatClean === cleanTag || (matchedGoatId && t.goat_id === matchedGoatId))) ||
          (cleanTag.length >= 2 && (tTitle.includes(cleanTag) || tDesc.includes(cleanTag)));

        if (matchesDeadGoat && !t.is_completed) {
          if (t.id) {
            syncWriteToRtdb('farm_tasks', t.id, {
              is_completed: true,
              completed_at: nowIsoMort,
              completed_by: 'System (Mortality Confirmed)',
            }).catch(() => {});
          }
          return {
            ...t,
            is_completed: true,
            completed_at: nowIsoMort,
            completed_by: 'System (Mortality Confirmed)',
          };
        }
        return t;
      });
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Write to canonical root nodes in Realtime Database
    await syncWriteToRtdb('mortalities', id, newRecord);

    if (matchedGoatId) {
      await syncWriteToRtdb('goats', matchedGoatId, {
        status: 'Dead',
        awaiting_vet_confirmation: false,
        death_reported_by: null,
        death_sighting_notes: null,
        death_date: data.death_date,
        death_cause: data.death_cause,
        death_notes: data.death_notes || null,
        death_examiner: data.death_examiner || null,
        death_age: data.death_age || null,
        death_weight_kg: data.death_weight_kg != null ? data.death_weight_kg : null,
      });
    } else if (newlyCreatedDeceasedGoat) {
      await syncWriteToRtdb('goats', (newlyCreatedDeceasedGoat as GoatRecord).id, newlyCreatedDeceasedGoat);
    }

    await logActivity(
      `Recorded mortality: Goat #${cleanTag}`,
      'Mortality',
      `Cause: ${data.death_cause} • Financial Loss: $${purchasePrice} • Date: ${data.death_date}`
    );
  };

  const updateMortality = async (id: string, updates: Partial<MortalityRecord>) => {
    // Autopsy notes, cause of death verification, and post-mortem clinical notes are permitted for Veterinarians, Staff, and Owners
    const isVetOrClinical = activeRole === 'Owner' || activeRole === 'Vet' || activeStaffUser?.role === 'Vet' || Boolean(updates.post_mortem_notes || updates.death_cause || updates.death_notes || updates.death_examiner);
    if (!isVetOrClinical) {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    setMortalities(prev => {
      const updated = prev.map(m => (m.id === id ? { ...m, ...updates } : m));
      safeSetItem('sgm_mortalities', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { mortalities: updated });
      return updated;
    });

    if (updates.goat_id || updates.death_cause || updates.death_date || updates.death_notes || updates.death_examiner || updates.death_age || updates.death_weight_kg) {
      setGoats(prev => {
        const targetMort = mortalities.find(m => m.id === id);
        const tagToMatch = (updates.goat_id || targetMort?.goat_id || '').trim().toUpperCase();
        const updatedGoats = prev.map(g => {
          if ((g.tag_number || '').trim().toUpperCase() === tagToMatch) {
            return {
              ...g,
              status: 'Dead' as const,
              death_date: updates.death_date !== undefined ? updates.death_date : g.death_date,
              death_cause: updates.death_cause !== undefined ? updates.death_cause : g.death_cause,
              death_notes: updates.death_notes !== undefined ? updates.death_notes : g.death_notes,
              death_examiner: updates.death_examiner !== undefined ? updates.death_examiner : g.death_examiner,
              death_age: updates.death_age !== undefined ? updates.death_age : g.death_age,
              death_weight_kg: updates.death_weight_kg !== undefined ? updates.death_weight_kg : g.death_weight_kg,
            };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: updatedGoats });
        return updatedGoats;
      });
    }

    const sanitizedUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) sanitizedUpdates[k] = v;
      else sanitizedUpdates[k] = null;
    });
    await syncWriteToRtdb('mortalities', id, sanitizedUpdates);
  };

  const deleteMortality = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const target = mortalities.find(m => m.id === id);
    const cleanTag = (target?.goat_id || '').trim().toUpperCase();

    setMortalities(prev => {
      const updated = prev.filter(m => m.id !== id);
      safeSetItem('sgm_mortalities', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { mortalities: updated });
      return updated;
    });

    // Remove corresponding financial outflow loss from expenses
    setExpenses(prev => {
      const updated = prev.filter(e => e.id !== 'exp-mort-' + id && !e.title.includes(`Loss: #${cleanTag}`));
      safeSetItem('sgm_expenses', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { expenses: updated });
      return updated;
    });
    syncRemoveFromRtdb('expenses', 'exp-mort-' + id).catch(() => {});

    const isGhostTag = /^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(cleanTag) || /^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(target?.goat_id || '');
    if (isGhostTag) {
      setGoats(prev => {
        const updated = prev.filter(g => {
          const gTag = (g.tag_number || '').trim().toUpperCase();
          return gTag !== cleanTag && g.id !== target?.goat_id && !/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(gTag);
        });
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });
      if (target?.goat_id) {
        syncRemoveFromRtdb('goats', target.goat_id).catch(() => {});
      }
    } else if (cleanTag) {
      setGoats(prev => {
        const updated = prev.map(g => {
          if (((g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === target?.goat_id) && g.status === 'Dead') {
            return {
              ...g,
              status: 'Active' as const,
              death_date: undefined,
              death_cause: undefined,
              death_notes: undefined,
              death_examiner: undefined,
              death_age: undefined,
              death_weight_kg: undefined,
            };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });
    }

    await syncRemoveFromRtdb('mortalities', id);
    await logActivity(`Deleted mortality record #${id}`, 'Health');
  };

  const bulkDeleteMortalities = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setMortalities(prev => {
      const updated = prev.filter(m => !idSet.has(m.id));
      safeSetItem('sgm_mortalities', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { mortalities: updated });
      return updated;
    });

    for (const id of ids) {
      await syncRemoveFromRtdb('mortalities', id);
    }
    await logActivity(`Batch deleted ${ids.length} mortality record(s)`, 'Health');
  };

  const restoreMortalityGoat = async (id: string) => {
    const target = mortalities.find(m => m.id === id);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    const cleanTag = (target?.goat_id || '').trim().toUpperCase();

    // 1. Remove mortality record
    await deleteMortality(id);

    // 2. Restore goat status to Active
    if (cleanTag) {
      setGoats(prev => {
        const updated = prev.map(g => {
          if ((g.tag_number || '').trim().toUpperCase() === cleanTag) {
            return {
              ...g,
              status: 'Active' as const,
              death_date: undefined,
              death_cause: undefined,
              death_notes: undefined,
              death_examiner: undefined,
              death_age: undefined,
              death_weight_kg: undefined,
            };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });

      const targetGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag);
      if (targetGoat) {
        await syncWriteToRtdb('goats', targetGoat.id, {
          status: 'Active',
          death_date: null,
          death_cause: null,
          death_notes: null,
          death_examiner: null,
          death_age: null,
          death_weight_kg: null,
        });
      }
    }
  };

  const clearAllMortalities = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    setMortalities([]);
    safeSetItem('sgm_mortalities', JSON.stringify([]));
    persistRecordsLocally(activeUid, { mortalities: [] });

    await syncRemoveFromRtdb('mortalities');
  };

  const addSale = async (data: Omit<SaleRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'sale-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    try {
      const salesRef = ref(rtdb, `users/${activeUid}/records/sales`);
      const newRef = push(salesRef);
      if (newRef.key) id = newRef.key;
    } catch (err) {
      console.warn('Could not generate sale key:', err);
    }

    const cleanGoatInput = (data.goat_id || '').trim().toUpperCase();
    const matchedGoat = goats.find(
      g => g.tag_number.toUpperCase() === cleanGoatInput ||
           g.id === data.goat_id.trim() ||
           (g.name && g.name.trim().toUpperCase() === cleanGoatInput)
    );

    const purchasePrice = Number(data.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    const salePrice = Number(data.price) || 0;
    const profitLoss = salePrice - purchasePrice;
    const sellerName = data.seller_name || matchedGoat?.seller_name || '';
    const goatGroup = data.group || matchedGoat?.group || '';
    const invoiceNumber = (data.invoice_number || '').trim() || generateInvoiceNumber(data.sale_date);
    const paymentMethod = (data.payment_method || '').trim() || 'Cash';
    const paymentStatus: 'Paid' | 'Pending' | 'Partial' = data.payment_status || 'Paid';

    const newRecord: SaleRecord = {
      ...data,
      id,
      purchase_price: purchasePrice,
      profit_loss: profitLoss,
      seller_name: sellerName,
      group: goatGroup,
      invoice_number: invoiceNumber,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      ...(data.buyer_phone !== undefined ? { buyer_phone: data.buyer_phone } : {}),
      ...(data.buyer_email !== undefined ? { buyer_email: data.buyer_email } : {}),
      ...(data.buyer_location !== undefined ? { buyer_location: data.buyer_location } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    };

    setSales(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { sales: updated });
      return updated;
    });

    // Automatically update goat status to 'Sold' when a sale record has been made
    let matchedSaleGoatId: string | null = matchedGoat?.id || null;
    setGoats(prev => {
      const updated = prev.map(g => {
        if (
          g.tag_number.toUpperCase() === cleanGoatInput ||
          g.id === data.goat_id.trim() ||
          (g.name && g.name.trim().toUpperCase() === cleanGoatInput)
        ) {
          matchedSaleGoatId = g.id;
          return { ...g, status: 'Sold' as const, awaiting_vet_confirmation: false };
        }
        return g;
      });
      persistRecordsLocally(activeUid, { goats: updated });
      return updated;
    });

    // Automatically deactivate and release any active quarantine records for this sold animal
    const cleanGoatTagClean = cleanGoatInput.replace(/^#/, '');
    const nowIso = new Date().toISOString();

    // Sync sold status to matching kid growth record if in nursery
    setKidGrowthRecords(prevKids => {
      let changed = false;
      const updatedKids = prevKids.map(k => {
        const kClean = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
        if (kClean === cleanGoatTagClean || k.id === data.goat_id.trim()) {
          changed = true;
          if (k.id && !k.id.startsWith('temp-')) {
            syncWriteToRtdb('kid_growth', k.id, { status: 'Sold' }).catch(() => {});
          }
          return { ...k, status: 'Sold' as const };
        }
        return k;
      });
      if (changed) {
        persistRecordsLocally(activeUid, { kid_growth: updatedKids });
      }
      return updatedKids;
    });
    setQuarantineRecords(prev => {
      const updated = prev.map(q => {
        const qTag = (q.goat_id || '').toUpperCase().trim();
        const qTagClean = qTag.replace(/^#/, '');
        if (
          q.status === 'Active' &&
          (qTag === cleanGoatInput ||
            qTagClean === cleanGoatTagClean ||
            (matchedSaleGoatId && q.goat_id === matchedSaleGoatId))
        ) {
          if (q.id && !q.id.startsWith('temp-')) {
            syncWriteToRtdb('quarantine', q.id, {
              status: 'Released',
              released_date: nowIso,
              clearance_notes: 'Animal sold - excluded from quarantine',
            }).catch(() => {});
          }
          return {
            ...q,
            status: 'Released' as const,
            released_date: nowIso,
            clearance_notes: 'Animal sold - excluded from quarantine',
          };
        }
        return q;
      });
      try {
        localStorage.setItem('sgm_farm_quarantine', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Automatically complete any pending farm tasks referencing this sold animal
    setFarmTasks(prev => {
      const updated = prev.map(t => {
        const tGoatId = (t.goat_id || '').toUpperCase().trim();
        const tTitle = (t.title || '').toUpperCase();
        const tDesc = (t.description || '').toUpperCase();
        const matchesSoldGoat =
          (tGoatId && (tGoatId === cleanGoatInput || tGoatId === cleanGoatTagClean || (matchedSaleGoatId && tGoatId === matchedSaleGoatId))) ||
          tTitle.includes(cleanGoatInput) ||
          tTitle.includes(cleanGoatTagClean) ||
          tDesc.includes(cleanGoatInput);

        if (matchesSoldGoat && !t.is_completed) {
          if (t.id) {
            syncWriteToRtdb('farm_tasks', t.id, {
              is_completed: true,
              completed_at: nowIso,
              completed_by: 'System (Animal Sold)',
            }).catch(() => {});
          }
          return {
            ...t,
            is_completed: true,
            completed_at: nowIso,
            completed_by: 'System (Animal Sold)',
          };
        }
        return t;
      });
      try {
        localStorage.setItem('sgm_farm_tasks_list', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Write to canonical root nodes in Realtime Database
    const rtdbSalePayload: Record<string, any> = {
      goat_id: newRecord.goat_id,
      buyer_name: newRecord.buyer_name,
      price: newRecord.price,
      sale_date: newRecord.sale_date,
      purchase_price: purchasePrice,
      profit_loss: profitLoss,
      seller_name: sellerName,
      group: goatGroup,
      invoice_number: invoiceNumber,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
    };
    if (newRecord.buyer_phone !== undefined) rtdbSalePayload.buyer_phone = newRecord.buyer_phone;
    if (newRecord.buyer_email !== undefined) rtdbSalePayload.buyer_email = newRecord.buyer_email;
    if (newRecord.buyer_location !== undefined) rtdbSalePayload.buyer_location = newRecord.buyer_location;
    if (newRecord.notes !== undefined) rtdbSalePayload.notes = newRecord.notes;

    await syncWriteToRtdb('sales', id, rtdbSalePayload);

    if (matchedSaleGoatId) {
      await syncWriteToRtdb('goats', matchedSaleGoatId, {
        status: 'Sold',
        awaiting_vet_confirmation: false,
      });
    }

    await logActivity(
      `Recorded sale: Goat #${newRecord.goat_id}`,
      'General',
      `Invoice: ${invoiceNumber} • Buyer: ${newRecord.buyer_name} • Revenue: $${newRecord.price} • Date: ${newRecord.sale_date}`
    );

    return newRecord;
  };

  const updateSale = async (id: string, updates: Partial<SaleRecord>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const sanitized: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined && k !== 'id') {
        sanitized[k] = v;
      }
    });

    setSales(prev => {
      const updated = prev.map(s => (s.id === id ? { ...s, ...sanitized } : s));
      persistRecordsLocally(activeUid, { sales: updated });
      return updated;
    });

    if (Object.keys(sanitized).length > 0) {
      await syncWriteToRtdb('sales', id, sanitized);
    }
  };

  const deleteSale = async (id: string, returnToFarm: boolean = false) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const targetSale = sales.find(s => s.id === id);

    setSales(prev => {
      const updated = prev.filter(s => s.id !== id);
      persistRecordsLocally(activeUid, { sales: updated });
      return updated;
    });
    await syncRemoveFromRtdb('sales', id);

    if (returnToFarm && targetSale) {
      const cleanGoatInput = (targetSale.goat_id || '').trim().toUpperCase();
      let restoredGoatId: string | null = null;
      setGoats(prev => {
        const updated = prev.map(g => {
          if (
            (g.tag_number && g.tag_number.trim().toUpperCase() === cleanGoatInput) ||
            g.id === targetSale.goat_id.trim() ||
            (g.name && g.name.trim().toUpperCase() === cleanGoatInput)
          ) {
            restoredGoatId = g.id;
            return { ...g, status: 'Active' as const };
          }
          return g;
        });
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });

      if (restoredGoatId) {
        await syncWriteToRtdb('goats', restoredGoatId, { status: 'Active' });
      }
      const cleanTagNoHash = cleanGoatInput.replace(/^#+/, '');
      const matchedSoldKid = kidGrowthRecords.find(k => {
        const kClean = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
        return k.status === 'Sold' && (kClean === cleanTagNoHash || k.id === targetSale.goat_id.trim());
      });
      const restoredKidId = matchedSoldKid?.id || null;
      if (restoredKidId) {
        setKidGrowthRecords(prevKids => {
          const updatedKids = prevKids.map(k =>
            k.id === restoredKidId ? { ...k, status: 'Weaned' as const } : k
          );
          persistRecordsLocally(activeUid, { kid_growth: updatedKids });
          return updatedKids;
        });
        if (!restoredKidId.startsWith('temp-')) {
          await syncWriteToRtdb('kid_growth', restoredKidId, { status: 'Weaned' });
        }
      }
      await logActivity(
        `Deleted sale record #${id} and returned ${restoredKidId && !restoredGoatId ? 'Kid' : 'Goat'} #${targetSale.goat_id} back to farm herd`,
        'General'
      );
    } else {
      await logActivity(`Deleted sale record #${id}`, 'General');
    }
  };

  const bulkDeleteSales = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setSales(prev => {
      const updated = prev.filter(s => !idSet.has(s.id));
      persistRecordsLocally(activeUid, { sales: updated });
      return updated;
    });

    for (const id of ids) {
      await syncRemoveFromRtdb('sales', id);
    }
    await logActivity(`Batch deleted ${ids.length} sale record(s)`, 'General');
  };

  const addExpense = async (data: Omit<ExpenseRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'exp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const newRecord: ExpenseRecord = {
      ...data,
      id,
    };

    setExpenses(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_expenses', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { expenses: updated });
      return updated;
    });

    await syncWriteToRtdb('expenses', id, {
      category: newRecord.category,
      title: newRecord.title,
      amount: newRecord.amount,
      date: newRecord.date,
      notes: newRecord.notes || '',
      receipt_number: newRecord.receipt_number || '',
    });

    await logActivity(
      `Logged expense: ${newRecord.title} ($${newRecord.amount})`,
      'General',
      `Category: ${newRecord.category} • Date: ${newRecord.date}`
    );
  };

  const deleteExpense = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setExpenses(prev => {
      const updated = prev.filter(e => e.id !== id);
      safeSetItem('sgm_expenses', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { expenses: updated });
      return updated;
    });

    await syncRemoveFromRtdb('expenses', id);
    await logActivity(`Deleted expense record #${id}`, 'General');
  };

  const bulkDeleteExpenses = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setExpenses(prev => {
      const updated = prev.filter(e => !idSet.has(e.id));
      safeSetItem('sgm_expenses', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { expenses: updated });
      return updated;
    });

    for (const id of ids) {
      await syncRemoveFromRtdb('expenses', id);
    }
    await logActivity(`Batch deleted ${ids.length} expense record(s)`, 'General');
  };

  const addWorker = async (data: Omit<WorkerRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'wrk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    try {
      const workersRef = ref(rtdb, `users/${activeUid}/records/workers`);
      const newRef = push(workersRef);
      if (newRef.key) id = newRef.key;
    } catch (err) {
      console.warn('Could not generate worker key:', err);
    }

    const usernameResolved = data.username?.trim() || (data.email ? data.email.trim().split('@')[0] : '');
    const hashedPassword = await hashStaffPassword(data.password || 'Staff@1024Ax');
    const newRecord: WorkerRecord = {
      ...data,
      id,
      username: usernameResolved,
      role: data.role || 'Staff',
      password: hashedPassword,
      permissions: data.permissions || ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      created_at: new Date().toISOString(),
    };

    setWorkers(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { workers: stripWorkersPasswords(updated) });
      try {
        localStorage.setItem('sgm_farm_workers', JSON.stringify(stripWorkersPasswords(updated)));
      } catch {
        // ignore
      }
      return updated;
    });

    const workerPayload = {
      id: newRecord.id,
      full_name: newRecord.full_name,
      username: newRecord.username || '',
      phone: newRecord.phone,
      location: newRecord.location,
      role: newRecord.role || 'Staff',
      email: newRecord.email || '',
      password: newRecord.password || '',
      permissions: newRecord.permissions || [],
      notes: newRecord.notes || '',
      created_at: newRecord.created_at,
    };

    const cleanUsernameKey = (newRecord.username || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const cleanEmailKey = (newRecord.email || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    const workerUpdates: Record<string, any> = {
      [`workers/${id}`]: workerPayload,
      [`records/workers/${id}`]: workerPayload,
      [`farm/records/workers/${id}`]: workerPayload,
      [`farm_workers/${id}`]: workerPayload,
      [`deleted_staff/${id}`]: null,
      [`deleted_records/workers/${id}`]: null,
      [`deleted_records/${id}`]: null,
    };
    if (activeUid) {
      workerUpdates[`users/${activeUid}/records/workers/${id}`] = workerPayload;
      workerUpdates[`users/${activeUid}/workers/${id}`] = workerPayload;
    }
    workerUpdates[`users/tqKas7ZbvKTnE0FEiGAV0IXXxv63/records/workers/${id}`] = workerPayload;
    workerUpdates[`users/one_farm/records/workers/${id}`] = workerPayload;

    if (cleanUsernameKey) {
      workerUpdates[`deleted_staff_accounts/${cleanUsernameKey}`] = null;
      workerUpdates[`staff_accounts/${cleanUsernameKey}`] = workerPayload;
    }
    if (cleanEmailKey) {
      workerUpdates[`deleted_staff_accounts/${cleanEmailKey}`] = null;
      workerUpdates[`staff_accounts/${cleanEmailKey}`] = workerPayload;
    }

    await update(ref(rtdb), workerUpdates).catch(async () => {
      await set(ref(rtdb, `workers/${id}`), workerPayload).catch(() => {});
      await set(ref(rtdb, `farm_workers/${id}`), workerPayload).catch(() => {});
      if (cleanUsernameKey) {
        await set(ref(rtdb, `staff_accounts/${cleanUsernameKey}`), workerPayload).catch(() => {});
      }
    });

    try {
      const localDel = JSON.parse(localStorage.getItem('sgm_deleted_staff_ids') || '[]');
      const filtered = localDel.filter((d: string) => {
        const dl = String(d).toLowerCase();
        return (
          dl !== id.toLowerCase() &&
          dl !== (newRecord.username || '').toLowerCase() &&
          dl !== (newRecord.email || '').toLowerCase() &&
          dl !== cleanEmailKey &&
          dl !== cleanUsernameKey
        );
      });
      localStorage.setItem('sgm_deleted_staff_ids', JSON.stringify(filtered));
    } catch {}

    await logActivity(`Added staff member: ${newRecord.full_name} (${newRecord.role || 'Staff'})`, 'General');
  };

  const updateWorker = async (id: string, updates: Partial<WorkerRecord>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    // 1. Resolve existing worker synchronously from state or local storage
    const existingFromState = workers.find(w => w.id === id || String(w.id).toLowerCase() === String(id).toLowerCase());
    let oldWorker: WorkerRecord | undefined = existingFromState;
    if (!oldWorker) {
      try {
        const cachedRaw = localStorage.getItem('sgm_farm_workers');
        if (cachedRaw) {
          const cachedList: WorkerRecord[] = JSON.parse(cachedRaw);
          oldWorker = cachedList.find(w => w.id === id || String(w.id).toLowerCase() === String(id).toLowerCase());
        }
      } catch {}
    }

    const resolvedRole = (updates.role || oldWorker?.role || 'Staff') as UserRole;
    const defaultPerms = resolvedRole === 'Owner'
      ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings']
      : resolvedRole === 'Vet'
      ? ['tasks', 'records', 'health', 'breeding']
      : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'];

    const definedUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );
    if (typeof definedUpdates.password === 'string' && definedUpdates.password.trim()) {
      definedUpdates.password = await hashStaffPassword(definedUpdates.password);
    }

    const fullUpdated: WorkerRecord = {
      ...(oldWorker || {
        id,
        full_name: '',
        email: '',
        role: 'Staff',
        permissions: defaultPerms,
      } as WorkerRecord),
      ...definedUpdates,
      id,
      role: resolvedRole,
      permissions: updates.permissions || oldWorker?.permissions || defaultPerms,
    };

    // 2. Immediately update local state synchronously
    setWorkers(prev => {
      const exists = prev.some(w => w.id === id || String(w.id).toLowerCase() === String(id).toLowerCase());
      const updated = exists
        ? prev.map(w => (w.id === id || String(w.id).toLowerCase() === String(id).toLowerCase()) ? fullUpdated : w)
        : [...prev, fullUpdated];
      persistRecordsLocally(activeUid, { workers: stripWorkersPasswords(updated) });
      try {
        localStorage.setItem('sgm_farm_workers', JSON.stringify(stripWorkersPasswords(updated)));
      } catch {}
      return updated;
    });

    // 3. If currently logged in as this staff member, update activeStaffUser
    if (activeStaffUser && (activeStaffUser.id === id || activeStaffUser.username === oldWorker?.username || activeStaffUser.email === oldWorker?.email)) {
      setActiveStaffUserState(fullUpdated);
      try {
        localStorage.setItem('sgm_active_staff_user', JSON.stringify(stripWorkerPassword(fullUpdated)));
      } catch {}
    }

    const targetPayload = cleanRTDB(fullUpdated);

    // 4. Calculate clean keys for staff_accounts lookup
    const cleanUsernameKey = (targetPayload.username || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const cleanEmailKey = (targetPayload.email || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const oldUsernameKey = (oldWorker?.username || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const oldEmailKey = (oldWorker?.email || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    // 5. Build atomic update dictionary across all RTDB worker nodes
    const workerUpdates: Record<string, any> = {
      [`workers/${id}`]: targetPayload,
      [`records/workers/${id}`]: targetPayload,
      [`farm/records/workers/${id}`]: targetPayload,
      [`farm_workers/${id}`]: targetPayload,
      [`deleted_staff/${id}`]: null,
      [`deleted_records/workers/${id}`]: null,
      [`deleted_records/${id}`]: null,
    };

    if (activeUid) {
      workerUpdates[`users/${activeUid}/records/workers/${id}`] = targetPayload;
      workerUpdates[`users/${activeUid}/workers/${id}`] = targetPayload;
    }
    workerUpdates[`users/tqKas7ZbvKTnE0FEiGAV0IXXxv63/records/workers/${id}`] = targetPayload;
    workerUpdates[`users/one_farm/records/workers/${id}`] = targetPayload;

    // Purge old staff_accounts keys if username or email changed
    if (oldUsernameKey && oldUsernameKey !== cleanUsernameKey) {
      workerUpdates[`staff_accounts/${oldUsernameKey}`] = null;
    }
    if (oldEmailKey && oldEmailKey !== cleanEmailKey && oldEmailKey !== cleanUsernameKey) {
      workerUpdates[`staff_accounts/${oldEmailKey}`] = null;
    }

    // Set new staff_accounts keys
    if (cleanUsernameKey) {
      workerUpdates[`deleted_staff_accounts/${cleanUsernameKey}`] = null;
      workerUpdates[`staff_accounts/${cleanUsernameKey}`] = targetPayload;
    }
    if (cleanEmailKey) {
      workerUpdates[`deleted_staff_accounts/${cleanEmailKey}`] = null;
      workerUpdates[`staff_accounts/${cleanEmailKey}`] = targetPayload;
    }

    await update(ref(rtdb), workerUpdates).catch(async () => {
      // Fallback writes if atomic root update has constraints
      await syncWriteToRtdb('workers', id, targetPayload);
      await syncWriteToRtdb('farm_workers', id, targetPayload);
      if (oldUsernameKey && oldUsernameKey !== cleanUsernameKey) {
        await remove(ref(rtdb, `staff_accounts/${oldUsernameKey}`)).catch(() => {});
      }
      if (oldEmailKey && oldEmailKey !== cleanEmailKey) {
        await remove(ref(rtdb, `staff_accounts/${oldEmailKey}`)).catch(() => {});
      }
      if (cleanUsernameKey) {
        await set(ref(rtdb, `staff_accounts/${cleanUsernameKey}`), targetPayload).catch(() => {});
      }
      if (cleanEmailKey) {
        await set(ref(rtdb, `staff_accounts/${cleanEmailKey}`), targetPayload).catch(() => {});
      }
    });

    await logActivity(`Updated staff account: ${targetPayload.full_name} (${targetPayload.role || 'Staff'})`, 'General');
  };

  const deleteWorker = async (id: string) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const targetWorker = workers.find(w => w.id === id);

    // Save deleted credentials to local storage blacklist
    try {
      const existingDeleted: string[] = JSON.parse(localStorage.getItem('sgm_deleted_staff_ids') || '[]');
      if (!existingDeleted.includes(id)) {
        existingDeleted.push(id);
      }
      localStorage.setItem('sgm_deleted_staff_ids', JSON.stringify(existingDeleted));
    } catch {
      // ignore
    }

    setWorkers(prev => {
      const updated = prev.filter(w => w.id !== id);
      persistRecordsLocally(activeUid, { workers: updated });
      try {
        localStorage.setItem('sgm_farm_workers', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    // Remove from RTDB workers & farm_workers
    await syncRemoveFromRtdb('workers', id);
    await syncRemoveFromRtdb('farm_workers', id);

    // Remove from RTDB staff_accounts & record in deleted_staff in RTDB
    if (targetWorker) {
      const cleanUsernameKey = (targetWorker.username || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const cleanEmailKey = (targetWorker.email || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      if (cleanUsernameKey) {
        await remove(ref(rtdb, `staff_accounts/${cleanUsernameKey}`)).catch(() => {});
        await set(ref(rtdb, `deleted_staff_accounts/${cleanUsernameKey}`), {
          id,
          username: targetWorker.username,
          deleted: true,
          deletedAt: new Date().toISOString()
        }).catch(() => {});
      }
      if (cleanEmailKey) {
        await remove(ref(rtdb, `staff_accounts/${cleanEmailKey}`)).catch(() => {});
        await set(ref(rtdb, `deleted_staff_accounts/${cleanEmailKey}`), {
          id,
          email: targetWorker.email,
          deleted: true,
          deletedAt: new Date().toISOString()
        }).catch(() => {});
      }

      await set(ref(rtdb, `deleted_staff/${id}`), {
        id,
        full_name: targetWorker.full_name,
        email: targetWorker.email || '',
        username: targetWorker.username || '',
        deleted: true,
        deletedAt: new Date().toISOString()
      }).catch(() => {});

      await logActivity(`Deleted staff account for ${targetWorker.full_name} (${targetWorker.role || 'Staff'})`, 'General');
    } else {
      await set(ref(rtdb, `deleted_staff/${id}`), {
        id,
        deleted: true,
        deletedAt: new Date().toISOString()
      }).catch(() => {});
    }

    // Force sign out if deleted user is currently active staff
    if (activeStaffUser && (activeStaffUser.id === id || (targetWorker?.email && activeStaffUser.email?.toLowerCase() === targetWorker.email.toLowerCase()))) {
      setActiveStaffUser(null);
      setActiveRole('Owner');
      safeRemoveItem('sgm_active_staff_user');
      safeSetItem('sgm_active_role', 'Owner');
    }
  };

  const addMilk = async (data: Omit<MilkRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'mlk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const milkRef = ref(rtdb, `users/${activeUid}/records/milk`);
        const newRef = push(milkRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate milk key:', err);
      }
    }

    const newRecord: MilkRecord = {
      ...data,
      id,
    };

    setMilk(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { milk: updated });
      return updated;
    });

    await syncWriteToRtdb('milk', id, {
      goat_id: newRecord.goat_id,
      date: newRecord.date,
      morning_liters: newRecord.morning_liters,
      evening_liters: newRecord.evening_liters,
      total_liters: newRecord.total_liters,
    });
    await logActivity(`Recorded milk production: ${newRecord.total_liters}L for #${newRecord.goat_id}`, 'General');
  };

  const deleteMilk = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMilk(prev => {
      const updated = prev.filter(m => m.id !== id);
      persistRecordsLocally(activeUid, { milk: updated });
      return updated;
    });

    await syncRemoveFromRtdb('milk', id);
    await logActivity(`Deleted milk record #${id}`, 'General');
  };

  // FEED INVENTORY ACTIONS
  const addFeed = async (data: Omit<FeedRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'feed-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const newRecord: FeedRecord = {
      ...data,
      id,
    };

    setFeeds(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { feeds: updated });
      return updated;
    });

    const payloadToSave: Record<string, any> = {
      name: newRecord.name || '',
      category: newRecord.category || 'Fodder & Hay',
      quantity: Number(newRecord.quantity) || 0,
      unit: newRecord.unit || 'bales',
      min_threshold: Number(newRecord.min_threshold) || 0,
      last_restocked: newRecord.last_restocked || new Date().toISOString().split('T')[0],
      notes: newRecord.notes || '',
      supplier: newRecord.supplier || '',
      storage_location: newRecord.storage_location || '',
      expiry_date: newRecord.expiry_date || '',
      photo_url: newRecord.photo_url || newRecord.image_url || '',
      image_url: newRecord.image_url || newRecord.photo_url || '',
    };
    if (newRecord.cost_per_unit !== undefined && newRecord.cost_per_unit !== null && !isNaN(Number(newRecord.cost_per_unit))) {
      payloadToSave.cost_per_unit = Number(newRecord.cost_per_unit);
    }
    await syncWriteToRtdb('feeds', id, payloadToSave);
    await logActivity(`Added feed item: ${newRecord.name} (${newRecord.quantity} ${newRecord.unit})`, 'Feed');
  };

  const updateFeed = async (id: string, updates: Partial<FeedRecord>) => {
    // Allow stock quantity changes (usage/restocking), but forbid staff/managers editing feed catalog details
    const isOnlyQtyOrNotes = Object.keys(updates).every(k => k === 'quantity' || k === 'notes' || k === 'cost_per_unit' || k === 'last_restocked');
    if (activeRole !== 'Owner' && !isOnlyQtyOrNotes) {
      throw new Error('Permission denied: Only the Farm Owner can edit feed item details.');
    }
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) {
      throw new Error('Usage exceeds available store stock: Feed stock balance cannot be negative.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    let fullRecord: FeedRecord | undefined;
    setFeeds(prev => {
      const updated = prev.map(f => {
        if (f.id === id || String(f.id).toLowerCase() === String(id).toLowerCase()) {
          const merged = { ...f, ...updates };
          fullRecord = merged;
          return merged;
        }
        return f;
      });
      safeSetItem('sgm_feeds', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { feeds: updated });
      return updated;
    });

    const payload = fullRecord || updates;
    await syncWriteToRtdb('feeds', id, payload);
  };

  const deleteFeed = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFeeds(prev => {
      const updated = prev.filter(f => f.id !== id);
      safeSetItem('sgm_feeds', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { feeds: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          if (Array.isArray(parsed.feeds)) {
            parsed.feeds = parsed.feeds.filter((f: any) => f.id !== id);
            safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
          }
        }
      } catch {}
      return updated;
    });

    await syncRemoveFromRtdb('feeds', id);
    await logActivity(`Deleted feed item: #${id}`, 'Feed');
  };

  const clearAllFeeds = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFeeds([]);
    safeSetItem('sgm_feeds', JSON.stringify([]));
    persistRecordsLocally(activeUid, { feeds: [] });
    try {
      const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
      if (canonicalRaw) {
        const parsed = JSON.parse(canonicalRaw);
        parsed.feeds = [];
        safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
      }
    } catch {}

    await syncRemoveFromRtdb('feeds');
  };

  const consumeFeed = async (id: string, amount: number, notes?: string) => {
    const target = feeds.find(f => f.id === id);
    if (!target) return;
    if (amount > target.quantity) {
      throw new Error(`Usage amount (${amount} ${target.unit}) exceeds available stock (${target.quantity} ${target.unit}).`);
    }
    const newQty = Math.max(0, target.quantity - amount);
    await updateFeed(id, {
      quantity: newQty,
      notes: notes ? `${notes} (Used ${amount} ${target.unit})` : target.notes || '',
    });
    await logActivity(`Consumed feed: ${target.name} (${amount} ${target.unit})`, 'Feed', notes);
  };

  const restockFeed = async (id: string, amount: number, cost?: number) => {
    const target = feeds.find(
      f => f.id === id || String(f.id).toLowerCase() === String(id).toLowerCase()
    );
    if (!target) return;
    const currentQty = Number(target.quantity) || 0;
    const addedQty = Number(amount) || 0;
    const newQty = currentQty + addedQty;
    const now = new Date().toISOString().split('T')[0];
    const updatePayload: Partial<FeedRecord> = {
      quantity: newQty,
      last_restocked: now,
    };
    if (cost !== undefined && cost !== null && !isNaN(cost) && cost > 0) {
      updatePayload.cost_per_unit = Number(cost);
    }
    await updateFeed(target.id, updatePayload);
    await logActivity(`Restocked feed: ${target.name} (+${addedQty} ${target.unit})`, 'Feed', cost ? `Cost per unit: $${cost}` : undefined);

    // Automatically record a stock movement (Receipt)
    await addStockMovement({
      item_id: target.id,
      item_name: target.name,
      inventory_category: 'Feeds & Supplements',
      movement_type: 'Stock Received',
      quantity: addedQty,
      unit: target.unit,
      date: now,
      batch_number: target.batch_number || '',
      from_location: target.supplier || 'Feed Supplier',
      to_location: target.storage_location || 'Feed Store',
      notes: `Restocked ${addedQty} ${target.unit} of ${target.name}${cost ? ` @ KES ${cost}/unit` : ''}`.trim(),
    }).catch(() => {});

    // Automatically record an expense if cost was provided or if item has a unit cost
    const effectiveCost =
      cost !== undefined && cost !== null && !isNaN(cost) && cost > 0
        ? Number(cost)
        : target.cost_per_unit && target.cost_per_unit > 0
        ? Number(target.cost_per_unit)
        : 0;

    if (effectiveCost > 0 && addedQty > 0) {
      await addExpense({
        category: 'Feed',
        title: `Restock: ${target.name} (${addedQty} ${target.unit})`,
        amount: Math.round(addedQty * effectiveCost),
        date: now,
        notes: `Automated inventory restock ledger. Supplier: ${target.supplier || 'N/A'}`
      }).catch(() => {});
    }
  };

  // =========================================================================
  // FODDER MANAGEMENT ACTIONS (Forage, Silage, Napier, Hay produced/used on farm)
  // =========================================================================
  const addFodder = async (data: Omit<FodderRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    const createdAt = new Date().toISOString();
    let id = 'fdr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const fodderRef = ref(rtdb, `users/${activeUid}/records/fodder`);
        const newRef = push(fodderRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate fodder key:', err);
      }
    }

    const newRecord: FodderRecord = {
      ...data,
      id,
      created_at: createdAt,
    };

    setFodder(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_fodder', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { fodder: updated });
      return updated;
    });

    await syncWriteToRtdb('fodder', id, newRecord);
    await logActivity(`Added fodder inventory: ${newRecord.name} (${newRecord.quantity} ${newRecord.unit})`, 'Feed');
  };

  const updateFodder = async (id: string, updates: Partial<FodderRecord>) => {
    const isOperationalUpdate = Object.keys(updates).every(k =>
      k === 'available_quantity' ||
      k === 'quantity' ||
      k === 'total_used' ||
      k === 'total_produced' ||
      k === 'last_used_date' ||
      k === 'last_harvested' ||
      k === 'last_harvested_date' ||
      k === 'growth_stage' ||
      k === 'notes'
    );
    if (activeRole !== 'Owner' && !isOperationalUpdate) {
      throw new Error('Permission denied: Only the Farm Owner can edit fodder resource details.');
    }
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) {
      throw new Error('Usage exceeds available store stock: Fodder stock balance cannot be negative.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    let fullRecord: FodderRecord | undefined;
    setFodder(prev => {
      const updated = prev.map(f => {
        if (f.id === id || String(f.id).toLowerCase() === String(id).toLowerCase()) {
          const merged = { ...f, ...updates };
          fullRecord = merged;
          return merged;
        }
        return f;
      });
      safeSetItem('sgm_fodder', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { fodder: updated });
      return updated;
    });

    const payload = fullRecord || updates;
    await syncWriteToRtdb('fodder', id, payload);
  };

  const deleteFodder = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    setFodder(prev => {
      const updated = prev.filter(f => f.id !== id);
      safeSetItem('sgm_fodder', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { fodder: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          if (Array.isArray(parsed.fodder)) {
            parsed.fodder = parsed.fodder.filter((f: any) => f.id !== id);
            safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
          }
        }
      } catch {}
      return updated;
    });

    await syncRemoveFromRtdb('fodder', id);
  };

  const consumeFodder = async (id: string, amount: number, notes?: string, targetGroup?: string) => {
    const target = fodder.find(f => f.id === id || String(f.id).toLowerCase() === String(id).toLowerCase());
    if (!target) return;
    if (amount > target.quantity) {
      throw new Error(`Feeding amount (${amount} ${target.unit}) exceeds available forage stock (${target.quantity} ${target.unit}).`);
    }
    const newQty = Math.max(0, target.quantity - amount);
    const newUsed = (target.total_used || 0) + amount;
    const now = new Date().toISOString().split('T')[0];
    await updateFodder(target.id, {
      quantity: newQty,
      total_used: newUsed,
      last_used_date: now,
      notes: notes ? `${notes} (Fed ${amount} ${target.unit}${targetGroup ? ` to ${targetGroup}` : ''})` : target.notes || '',
    });
  };

  const harvestFodder = async (id: string, amount: number, notes?: string) => {
    const target = fodder.find(f => f.id === id);
    if (!target) return;
    const newQty = target.quantity + amount;
    const newProduced = (target.total_produced || target.quantity || 0) + amount;
    const now = new Date().toISOString().split('T')[0];
    await updateFodder(id, {
      quantity: newQty,
      total_produced: newProduced,
      growth_stage: 'Harvested & Stored',
      last_harvested_date: now,
      notes: notes ? `${notes} (+${amount} ${target.unit} harvested on farm)` : target.notes || '',
    });
  };

  const clearAllFodder = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid;
    setFodder([]);
    safeSetItem('sgm_fodder', JSON.stringify([]));
    persistRecordsLocally(activeUid, { fodder: [] });
    try {
      const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
      if (canonicalRaw) {
        const parsed = JSON.parse(canonicalRaw);
        parsed.fodder = [];
        safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
      }
    } catch {}

    await syncRemoveFromRtdb('fodder');
  };

  // MEDICATION INVENTORY ACTIONS
  const addMedication = async (data: Omit<MedicationRecord, 'id'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    let id = 'med-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const medsRef = ref(rtdb, `users/${activeUid}/records/medications`);
        const newRef = push(medsRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate medication key:', err);
      }
    }

    const newRecord: MedicationRecord = {
      ...data,
      id,
    };

    setMedications(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { medications: updated });
      return updated;
    });

    const payloadToSave: Record<string, any> = {
      name: newRecord.name || '',
      category: newRecord.category || 'Antibiotics',
      quantity: Number(newRecord.quantity) || 0,
      unit: newRecord.unit || 'ml',
      min_threshold: Number(newRecord.min_threshold) || 0,
      expiry_date: newRecord.expiry_date || '',
      batch_number: newRecord.batch_number || '',
      target_diseases: newRecord.target_diseases || '',
      storage_requirements: newRecord.storage_requirements || '',
      supplier: newRecord.supplier || '',
      cost_per_unit: newRecord.cost_per_unit !== undefined ? Number(newRecord.cost_per_unit) : null,
      notes: newRecord.notes || '',
      last_restocked: newRecord.last_restocked || new Date().toISOString().split('T')[0],
      photo_url: newRecord.photo_url || newRecord.image_url || '',
      image_url: newRecord.image_url || newRecord.photo_url || '',
    };
    await syncWriteToRtdb('medications', id, payloadToSave);
    await logActivity(`Added medication stock: ${newRecord.name} (${newRecord.quantity} ${newRecord.unit})`, 'Health');
  };

  const updateMedication = async (id: string, updates: Partial<MedicationRecord>) => {
    const isOnlyQtyOrNotes = Object.keys(updates).every(k => k === 'quantity' || k === 'notes' || k === 'cost_per_unit' || k === 'last_restocked');
    if (activeRole !== 'Owner' && activeRole !== 'Vet' && activeStaffUser?.role !== 'Vet' && !isOnlyQtyOrNotes) {
      throw new Error('Permission denied: Only the Farm Owner or Veterinarian can edit medication item details.');
    }
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) {
      throw new Error('Usage exceeds available store stock: Medication balance cannot be negative.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    let fullRecord: MedicationRecord | undefined;
    setMedications(prev => {
      const updated = prev.map(m => {
        if (m.id === id || String(m.id).toLowerCase() === String(id).toLowerCase()) {
          const merged = { ...m, ...updates };
          fullRecord = merged;
          return merged;
        }
        return m;
      });
      safeSetItem('sgm_medications', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { medications: updated });
      return updated;
    });

    const payload = fullRecord || updates;
    await syncWriteToRtdb('medications', id, payload);
  };

  const deleteMedication = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMedications(prev => {
      const updated = prev.filter(m => m.id !== id);
      safeSetItem('sgm_medications', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { medications: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          if (Array.isArray(parsed.medications)) {
            parsed.medications = parsed.medications.filter((m: any) => m.id !== id);
            safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
          }
        }
      } catch {}
      return updated;
    });

    await syncRemoveFromRtdb('medications', id);
    await logActivity(`Deleted medication item: #${id}`, 'Health');
  };

  const clearAllMedications = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMedications([]);
    safeSetItem('sgm_medications', JSON.stringify([]));
    persistRecordsLocally(activeUid, { medications: [] });
    try {
      const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
      if (canonicalRaw) {
        const parsed = JSON.parse(canonicalRaw);
        parsed.medications = [];
        safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
      }
    } catch {}

    await syncRemoveFromRtdb('medications');
  };

  const consumeMedication = async (id: string, amount: number, goatId?: string, notes?: string) => {
    const target = medications.find(m => m.id === id);
    if (!target) return;
    const available = target.quantity ?? 0;
    if (amount > available) {
      throw new Error(`Administration dose (${amount} ${target.unit}) exceeds available stock (${available} ${target.unit}).`);
    }
    const newQty = Math.max(0, available - amount);
    await updateMedication(id, {
      quantity: newQty,
      notes: notes ? `${notes} (Administered ${amount} ${target.unit}${goatId ? ' to goat ' + goatId : ''})` : target.notes,
    });
    await logActivity(`Administered medication: ${target.name} (${amount} ${target.unit})`, 'Health', notes ? notes : (goatId ? `Treated goat #${goatId}` : undefined));
  };

  const restockMedication = async (id: string, amount: number, cost?: number) => {
    const target = medications.find(
      m => m.id === id || String(m.id).toLowerCase() === String(id).toLowerCase()
    );
    if (!target) return;
    const currentQty = Number(target.quantity) || 0;
    const addedQty = Number(amount) || 0;
    const newQty = currentQty + addedQty;
    const now = new Date().toISOString().split('T')[0];
    const updatePayload: Partial<MedicationRecord> = {
      quantity: newQty,
      last_restocked: now,
    };
    if (cost !== undefined && cost !== null && !isNaN(cost) && cost > 0) {
      updatePayload.cost_per_unit = Number(cost);
    }
    await updateMedication(target.id, updatePayload);
    await logActivity(`Restocked medication: ${target.name} (+${addedQty} ${target.unit})`, 'Health', cost ? `Cost per unit: $${cost}` : undefined);

    // Automatically record a stock movement (Receipt)
    await addStockMovement({
      item_id: target.id,
      item_name: target.name,
      inventory_category: 'Medications',
      movement_type: 'Stock Received',
      quantity: addedQty,
      unit: target.unit || 'units',
      date: now,
      batch_number: target.batch_number || '',
      from_location: target.supplier || 'Veterinary Supplier',
      to_location: target.storage_requirements || 'Vet Pharmacy',
      notes: `Restocked ${addedQty} ${target.unit} of ${target.name}${cost ? ` @ KES ${cost}/unit` : ''}`.trim(),
    }).catch(() => {});

    // Automatically record an expense if cost was provided or if medication has a unit cost
    const effectiveCost =
      cost !== undefined && cost !== null && !isNaN(cost) && cost > 0
        ? Number(cost)
        : target.cost_per_unit && target.cost_per_unit > 0
        ? Number(target.cost_per_unit)
        : 0;

    if (effectiveCost > 0 && addedQty > 0) {
      await addExpense({
        category: 'Vet',
        title: `Restock Medication: ${target.name} (${addedQty} ${target.unit})`,
        amount: Math.round(addedQty * effectiveCost),
        date: now,
        notes: `Automated inventory restock ledger. Category: ${target.category}. Supplier: ${target.supplier || 'N/A'}`
      }).catch(() => {});
    }
  };

  const bulkDeleteFeeds = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFeeds(prev => {
      const updated = prev.filter(f => !idSet.has(f.id));
      safeSetItem('sgm_feeds', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { feeds: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('feeds', id);
    }
    await logActivity(`Batch deleted ${ids.length} feed item(s)`, 'Feed');
  };

  const bulkDeleteFodder = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFodder(prev => {
      const updated = prev.filter(f => !idSet.has(f.id));
      safeSetItem('sgm_fodder', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { fodder: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('fodder', id);
    }
    await logActivity(`Batch deleted ${ids.length} fodder item(s)`, 'Feed');
  };

  const bulkDeleteMedications = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMedications(prev => {
      const updated = prev.filter(m => !idSet.has(m.id));
      safeSetItem('sgm_medications', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { medications: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('medications', id);
    }
    await logActivity(`Batch deleted ${ids.length} medication item(s)`, 'Health');
  };

  // MACHINERY & EQUIPMENT ACTIONS
  const addMachinery = async (data: Omit<MachineryRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const id = 'mach-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const newRecord: MachineryRecord = {
      ...data,
      id,
      created_at: new Date().toISOString(),
    };
    setMachinery(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_machinery', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { machinery: updated });
      return updated;
    });
    await syncWriteToRtdb('machinery', id, newRecord);
    await logActivity(`Added machinery: ${newRecord.name}`, 'General');
  };

  const updateMachinery = async (id: string, updates: Partial<MachineryRecord>) => {
    // Staff and Managers can report faults, breakdowns, service notes, and maintenance status
    const isMaintenanceUpdate = Object.keys(updates).every(
      k => k === 'status' || k === 'notes' || k === 'last_service_date' || k === 'next_service_due' || k === 'assigned_to'
    );
    if (activeRole !== 'Owner' && !isMaintenanceUpdate) {
      throw new Error('Permission denied: Only the Farm Owner can modify machinery asset configurations.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    let fullRecord: MachineryRecord | undefined;
    setMachinery(prev => {
      const updated = prev.map(m => {
        if (m.id === id || String(m.id).toLowerCase() === String(id).toLowerCase()) {
          const merged = { ...m, ...updates };
          fullRecord = merged;
          return merged;
        }
        return m;
      });
      safeSetItem('sgm_machinery', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { machinery: updated });
      return updated;
    });

    const payload = fullRecord || updates;
    await syncWriteToRtdb('machinery', id, payload);
  };

  const deleteMachinery = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMachinery(prev => {
      const updated = prev.filter(m => m.id !== id);
      safeSetItem('sgm_machinery', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { machinery: updated });
      return updated;
    });
    await syncRemoveFromRtdb('machinery', id);
    await logActivity(`Deleted machinery item: #${id}`, 'General');
  };

  const bulkDeleteMachinery = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMachinery(prev => {
      const updated = prev.filter(m => !idSet.has(m.id));
      safeSetItem('sgm_machinery', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { machinery: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('machinery', id);
    }
    await logActivity(`Batch deleted ${ids.length} machinery item(s)`, 'General');
  };

  const clearAllMachinery = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setMachinery([]);
    safeSetItem('sgm_machinery', JSON.stringify([]));
    persistRecordsLocally(activeUid, { machinery: [] });
    await syncRemoveFromRtdb('machinery');
  };

  // FARM INPUTS ACTIONS
  const addFarmInput = async (data: Omit<FarmInputRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const id = 'input-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const newRecord: FarmInputRecord = {
      ...data,
      id,
      created_at: new Date().toISOString(),
    };
    setFarmInputs(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_farm_inputs', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { farm_inputs: updated });
      return updated;
    });
    await syncWriteToRtdb('farm_inputs', id, newRecord);
    await logActivity(`Added farm input: ${newRecord.name} (${newRecord.quantity} ${newRecord.unit})`, 'General');
  };

  const updateFarmInput = async (id: string, updates: Partial<FarmInputRecord>) => {
    const isOnlyQtyOrNotes = Object.keys(updates).every(
      k => k === 'quantity' || k === 'notes' || k === 'cost_per_unit' || k === 'last_restocked'
    );
    if (activeRole === 'Staff' && !isOnlyQtyOrNotes) {
      throw new Error('Permission denied: Only Farm Managers and Owners can edit farm input item details.');
    }
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) {
      throw new Error('Usage exceeds available store stock: Farm input balance cannot be negative.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    let fullRecord: FarmInputRecord | undefined;
    setFarmInputs(prev => {
      const updated = prev.map(i => {
        if (i.id === id || String(i.id).toLowerCase() === String(id).toLowerCase()) {
          const merged = { ...i, ...updates };
          fullRecord = merged;
          return merged;
        }
        return i;
      });
      safeSetItem('sgm_farm_inputs', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { farm_inputs: updated });
      return updated;
    });

    const payload = fullRecord || updates;
    await syncWriteToRtdb('farm_inputs', id, payload);
  };

  const restockFarmInput = async (id: string, amount: number, cost?: number, notes?: string) => {
    const target = farmInputs.find(
      i => i.id === id || String(i.id).toLowerCase() === String(id).toLowerCase()
    );
    if (!target) return;
    const currentQty = Number(target.quantity) || 0;
    const addedQty = Number(amount) || 0;
    const newQty = currentQty + addedQty;
    const now = new Date().toISOString().split('T')[0];
    const updatePayload: Partial<FarmInputRecord> = {
      quantity: newQty,
      notes: notes ? notes : target.notes,
      last_restocked: now,
    };
    if (cost !== undefined && cost !== null && !isNaN(cost) && cost > 0) {
      updatePayload.cost_per_unit = Number(cost);
    }
    await updateFarmInput(target.id, updatePayload);
    await logActivity(
      `Restocked farm input: ${target.name} (+${addedQty} ${target.unit})`,
      'General',
      cost ? `Cost per unit: $${cost}` : undefined
    );

    // Automatically record an expense if cost was provided or if item has a unit cost
    const effectiveCost =
      cost !== undefined && cost !== null && !isNaN(cost) && cost > 0
        ? Number(cost)
        : target.cost_per_unit && target.cost_per_unit > 0
        ? Number(target.cost_per_unit)
        : 0;

    if (effectiveCost > 0 && addedQty > 0) {
      await addExpense({
        category: 'Other',
        title: `Restock Farm Input: ${target.name} (${addedQty} ${target.unit})`,
        amount: Math.round(addedQty * effectiveCost),
        date: now,
        notes: `Automated inventory restock ledger. Category: ${target.category}. Supplier: ${target.supplier || 'N/A'}${notes ? ` • ${notes}` : ''}`,
      }).catch(() => {});
    }

    // Automatically record a stock movement
    await addStockMovement({
      item_id: target.id,
      item_name: target.name,
      inventory_category: 'Farm Inputs',
      movement_type: 'Stock Received',
      quantity: addedQty,
      unit: target.unit,
      date: now,
      batch_number: target.batch_number,
      from_location: target.supplier || 'Supplier',
      to_location: target.storage_location || 'Storage',
      notes: notes || 'Restocked farm input supply',
    }).catch(() => {});
  };

  const deleteFarmInput = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Only Farm Owners can delete farm input records.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFarmInputs(prev => {
      const updated = prev.filter(i => i.id !== id);
      safeSetItem('sgm_farm_inputs', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { farm_inputs: updated });
      return updated;
    });
    await syncRemoveFromRtdb('farm_inputs', id);
    await logActivity(`Deleted farm input: #${id}`, 'General');
  };

  const bulkDeleteFarmInput = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Only Farm Owners can delete farm input records.');
    }
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFarmInputs(prev => {
      const updated = prev.filter(i => !idSet.has(i.id));
      safeSetItem('sgm_farm_inputs', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { farm_inputs: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('farm_inputs', id);
    }
    await logActivity(`Batch deleted ${ids.length} farm input item(s)`, 'General');
  };

  const clearAllFarmInputs = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setFarmInputs([]);
    safeSetItem('sgm_farm_inputs', JSON.stringify([]));
    persistRecordsLocally(activeUid, { farm_inputs: [] });
    await syncRemoveFromRtdb('farm_inputs');
  };

  // STOCK MOVEMENTS ACTIONS
  const addStockMovement = async (data: Omit<StockMovementRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const id = 'mov-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const newRecord: StockMovementRecord = {
      ...data,
      id,
      created_at: new Date().toISOString(),
    };
    setStockMovements(prev => {
      const updated = [newRecord, ...prev];
      safeSetItem('sgm_stock_movements', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { stock_movements: updated });
      return updated;
    });
    await syncWriteToRtdb('stock_movements', id, newRecord);
    await logActivity(`Recorded stock movement: ${newRecord.movement_type} of ${newRecord.item_name} (${newRecord.quantity} ${newRecord.unit})`, 'General');
  };

  const deleteStockMovement = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setStockMovements(prev => {
      const updated = prev.filter(m => m.id !== id);
      safeSetItem('sgm_stock_movements', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { stock_movements: updated });
      return updated;
    });
    await syncRemoveFromRtdb('stock_movements', id);
  };

  const bulkDeleteStockMovements = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const idSet = new Set(ids);
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setStockMovements(prev => {
      const updated = prev.filter(m => !idSet.has(m.id));
      safeSetItem('sgm_stock_movements', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { stock_movements: updated });
      return updated;
    });
    for (const id of ids) {
      await syncRemoveFromRtdb('stock_movements', id);
    }
  };

  const clearAllStockMovements = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setStockMovements([]);
    safeSetItem('sgm_stock_movements', JSON.stringify([]));
    persistRecordsLocally(activeUid, { stock_movements: [] });
    await syncRemoveFromRtdb('stock_movements');
  };

  // KID GROWTH & WEANING ACTIONS
  const addKidGrowthRecord = async (data: Omit<KidGrowthRecord, 'id' | 'created_at'>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();
    let id = 'kid-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    if (activeUid) {
      try {
        const kidsRef = ref(rtdb, `users/${activeUid}/records/kid_growth`);
        const newRef = push(kidsRef);
        if (newRef.key) id = newRef.key;
      } catch (err) {
        console.warn('Could not generate kid_growth key:', err);
      }
    }

    // Auto-calculate ADG if weaning weight or 30-day weight is provided
    let calculatedAdg = data.adg_grams_per_day;
    if (!calculatedAdg) {
      if (data.weaning_weight_kg && data.birth_weight_kg && data.weaning_date && data.dob) {
        const days = Math.max(1, Math.round((new Date(data.weaning_date).getTime() - new Date(data.dob).getTime()) / (1000 * 60 * 60 * 24)));
        calculatedAdg = Math.round(((data.weaning_weight_kg - data.birth_weight_kg) / days) * 1000);
      } else if (data.thirty_day_weight_kg && data.birth_weight_kg) {
        calculatedAdg = Math.round(((data.thirty_day_weight_kg - data.birth_weight_kg) / 30) * 1000);
      }
    }

    const newRecord: KidGrowthRecord = {
      ...data,
      adg_grams_per_day: calculatedAdg,
      id,
      created_at: createdAt,
    };

    setKidGrowthRecords(prev => {
      const updated = [newRecord, ...prev];
      persistRecordsLocally(activeUid, { kid_growth: updated });
      return updated;
    });

    const payload: Record<string, any> = {
      id: newRecord.id,
      kid_tag: newRecord.kid_tag,
      gender: newRecord.gender,
      breed: newRecord.breed,
      dob: newRecord.dob,
      target_weaning_weight_kg: newRecord.target_weaning_weight_kg || 15.0,
      status: newRecord.status || 'Nursing',
      created_at: newRecord.created_at,
    };
    if (newRecord.birth_weight_kg != null && Number(newRecord.birth_weight_kg) > 0) {
      payload.birth_weight_kg = Number(newRecord.birth_weight_kg);
    }
    if (newRecord.kid_name) payload.kid_name = newRecord.kid_name;
    if (newRecord.dam_tag) payload.dam_tag = newRecord.dam_tag;
    if (newRecord.dam_name) payload.dam_name = newRecord.dam_name;
    if (newRecord.sire_tag) payload.sire_tag = newRecord.sire_tag;
    if (newRecord.sire_name) payload.sire_name = newRecord.sire_name;
    if (newRecord.thirty_day_weight_kg != null) payload.thirty_day_weight_kg = newRecord.thirty_day_weight_kg;
    if (newRecord.weaning_date) payload.weaning_date = newRecord.weaning_date;
    if (newRecord.weaning_weight_kg != null) payload.weaning_weight_kg = newRecord.weaning_weight_kg;
    if (newRecord.adg_grams_per_day != null) payload.adg_grams_per_day = newRecord.adg_grams_per_day;
    if (newRecord.notes) payload.notes = newRecord.notes;

    await syncWriteToRtdb('kid_growth', id, payload);
    await logActivity(
      `Registered kid growth record: #${newRecord.kid_tag}`,
      'Breeding',
      `${newRecord.birth_weight_kg ? `Weight: ${newRecord.birth_weight_kg}kg • ` : ''}Breed: ${newRecord.breed || '—'}`
    );
  };

  const addMultipleKidGrowthRecords = async (records: Omit<KidGrowthRecord, 'id' | 'created_at'>[]): Promise<KidGrowthRecord[]> => {
    if (!records || records.length === 0) return [];
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();

    const createdRecords: KidGrowthRecord[] = [];

    for (let i = 0; i < records.length; i++) {
      const data = records[i];
      let id = 'kid-' + Date.now().toString(36) + '-' + i + '-' + Math.random().toString(36).slice(2, 6);

      let calculatedAdg = data.adg_grams_per_day;
      if (!calculatedAdg) {
        if (data.weaning_weight_kg && data.birth_weight_kg && data.weaning_date && data.dob) {
          const days = Math.max(1, Math.round((new Date(data.weaning_date).getTime() - new Date(data.dob).getTime()) / (1000 * 60 * 60 * 24)));
          calculatedAdg = Math.round(((data.weaning_weight_kg - data.birth_weight_kg) / days) * 1000);
        } else if (data.thirty_day_weight_kg && data.birth_weight_kg) {
          calculatedAdg = Math.round(((data.thirty_day_weight_kg - data.birth_weight_kg) / 30) * 1000);
        }
      }

      const newRec: KidGrowthRecord = {
        ...data,
        adg_grams_per_day: calculatedAdg,
        id,
        created_at: createdAt,
      };
      createdRecords.push(newRec);

      const payload: Record<string, any> = {
        id: newRec.id,
        kid_tag: newRec.kid_tag,
        gender: newRec.gender,
        breed: newRec.breed,
        dob: newRec.dob,
        target_weaning_weight_kg: newRec.target_weaning_weight_kg || 15.0,
        status: newRec.status || 'Nursing',
        created_at: newRec.created_at,
      };
      if (newRec.birth_weight_kg != null && Number(newRec.birth_weight_kg) > 0) {
        payload.birth_weight_kg = Number(newRec.birth_weight_kg);
      }
      if (newRec.kid_name) payload.kid_name = newRec.kid_name;
      if (newRec.dam_tag) payload.dam_tag = newRec.dam_tag;
      if (newRec.dam_name) payload.dam_name = newRec.dam_name;
      if (newRec.sire_tag) payload.sire_tag = newRec.sire_tag;
      if (newRec.sire_name) payload.sire_name = newRec.sire_name;
      if (newRec.thirty_day_weight_kg != null) payload.thirty_day_weight_kg = newRec.thirty_day_weight_kg;
      if (newRec.weaning_date) payload.weaning_date = newRec.weaning_date;
      if (newRec.weaning_weight_kg != null) payload.weaning_weight_kg = newRec.weaning_weight_kg;
      if (newRec.adg_grams_per_day != null) payload.adg_grams_per_day = newRec.adg_grams_per_day;
      if (newRec.notes) payload.notes = newRec.notes;

      await syncWriteToRtdb('kid_growth', id, payload);
    }

    const nextKids = [...createdRecords, ...kidGrowthRecords];
    setKidGrowthRecords(nextKids);
    persistRecordsLocally(activeUid, { kid_growth: nextKids });

    return createdRecords;
  };

  const updateKidGrowthRecord = async (id: string, updates: Partial<KidGrowthRecord>) => {
    // Note: status updates like Weaned or weight logging during growth recording are allowed; general tag/name/gender editing is owner only
    const isRoutineLog = Object.keys(updates).every(k => k === 'weaning_weight_kg' || k === 'weaning_date' || k === 'status' || k === 'current_weight_kg' || k === 'thirty_day_weight_kg' || k === 'sixty_day_weight_kg' || k === 'ninety_day_weight_kg' || k === 'notes');
    if (activeRole !== 'Owner' && !isRoutineLog) {
      throw new Error('Permission denied: Only the Farm Owner can edit kid registration details.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setKidGrowthRecords(prev => {
      const updated = prev.map(k => {
        if (k.id !== id) return k;
        const merged = { ...k, ...updates };
        if (merged.weaning_weight_kg && merged.birth_weight_kg && merged.weaning_date && merged.dob && !updates.adg_grams_per_day) {
          const days = Math.max(1, Math.round((new Date(merged.weaning_date).getTime() - new Date(merged.dob).getTime()) / (1000 * 60 * 60 * 24)));
          merged.adg_grams_per_day = Math.round(((merged.weaning_weight_kg - merged.birth_weight_kg) / days) * 1000);
        }
        return merged;
      });
      persistRecordsLocally(activeUid, { kid_growth: updated });
      return updated;
    });

    const sanitizedUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) {
        sanitizedUpdates[k] = v;
      }
    });
    await syncWriteToRtdb('kid_growth', id, sanitizedUpdates);
  };

  const deleteKidGrowthRecord = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Staff and Managers are not permitted to edit or delete farm records. Only the Farm Owner has edit and delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setKidGrowthRecords(prev => {
      const updated = prev.filter(k => k.id !== id);
      persistRecordsLocally(activeUid, { kid_growth: updated });
      return updated;
    });

    await syncRemoveFromRtdb('kid_growth', id);
  };

  const clearAllKidGrowthRecords = async () => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    setKidGrowthRecords([]);
    safeSetItem('sgm_kid_growth', JSON.stringify([]));
    persistRecordsLocally(activeUid, { kid_growth: [] });

    await syncRemoveFromRtdb('kid_growth');
  };

  const importBatchRecords = async (records: {
    goats?: Omit<GoatRecord, 'id' | 'created_at'>[];
    breeding?: Omit<BreedingRecord, 'id'>[];
    health?: Omit<HealthRecord, 'id'>[];
    milk?: Omit<MilkRecord, 'id'>[];
    sales?: Omit<SaleRecord, 'id'>[];
    expenses?: Omit<ExpenseRecord, 'id'>[];
    workers?: Omit<WorkerRecord, 'id'>[];
  }): Promise<{ totalImported: number }> => {
    let count = 0;
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const timestamp = new Date().toISOString();

    // 1. Goats
    if (records.goats && records.goats.length > 0) {
      const newGoatsList: GoatRecord[] = [];
      for (const g of records.goats) {
        count++;
        const id = 'gt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        const newGoat: GoatRecord = {
          ...g,
          id,
          created_at: timestamp,
        };
        newGoatsList.push(newGoat);

        if (activeUid) {
          try {
            const goatsRef = ref(rtdb, `users/${activeUid}/records/goats/${id}`);
            const goatPayload: Record<string, any> = {
              tag_number: newGoat.tag_number,
              breed: newGoat.breed ?? '',
              gender: newGoat.gender ?? '',
              dob: newGoat.dob ?? '',
              created_at: timestamp,
            };
            if (newGoat.name) goatPayload.name = newGoat.name;
            if (newGoat.weight_kg !== undefined && newGoat.weight_kg !== null) {
              goatPayload.weight_kg = newGoat.weight_kg;
            }
            if (newGoat.status) goatPayload.status = newGoat.status;
            if (newGoat.group) goatPayload.group = newGoat.group;
            if (newGoat.seller_name) goatPayload.seller_name = newGoat.seller_name;
            if (newGoat.purchase_price !== undefined && newGoat.purchase_price !== null) {
              goatPayload.purchase_price = newGoat.purchase_price;
            }
            await set(goatsRef, goatPayload);
          } catch (err: any) {
            console.warn('Batch goat cloud write fallback:', err);
          }
        }
      }
      setGoats(prev => {
        const newIds = new Set(newGoatsList.map(g => g.id));
        const newTags = new Set(newGoatsList.map(g => g.tag_number.toUpperCase()));
        const updated = [...newGoatsList, ...prev.filter(g => !newIds.has(g.id) && !newTags.has(g.tag_number.toUpperCase()))];
        persistRecordsLocally(activeUid, { goats: updated });
        return updated;
      });
    }

    // 2. Breeding
    if (records.breeding && records.breeding.length > 0) {
      const newBreedingList: BreedingRecord[] = [];
      for (const b of records.breeding) {
        count++;
        const id = 'brd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        const newBrd: BreedingRecord = {
          ...b,
          id,
        };
        newBreedingList.push(newBrd);

        if (activeUid) {
          try {
            const breedRef = ref(rtdb, `users/${activeUid}/records/breeding/${id}`);
            const breedPayload: Record<string, any> = {
              female_id: newBrd.female_id,
              male_id: newBrd.male_id ?? '',
              mating_date: newBrd.mating_date ?? '',
              expected_birth: newBrd.expected_birth ?? '',
            };
            if (newBrd.gestation_days !== undefined) breedPayload.gestation_days = newBrd.gestation_days;
            if (newBrd.status) breedPayload.status = newBrd.status;
            if (newBrd.conception_status) breedPayload.conception_status = newBrd.conception_status;
            if (newBrd.notes) breedPayload.notes = newBrd.notes;
            if (newBrd.actual_birth_date) breedPayload.actual_birth_date = newBrd.actual_birth_date;
            if (newBrd.kids_born != null) breedPayload.kids_born = newBrd.kids_born;
            await set(breedRef, breedPayload);
          } catch (err) {
            console.warn('Batch breeding cloud write fallback:', err);
          }
        }
      }
      setBreeding(prev => {
        const updated = [...newBreedingList, ...prev];
        persistRecordsLocally(activeUid, { breeding: updated });
        return updated;
      });
    }

    // 3. Health
    if (records.health && records.health.length > 0) {
      const newHealthList: HealthRecord[] = [];
      for (const h of records.health) {
        count++;
        const id = 'hlth-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        const newH: HealthRecord = {
          ...h,
          id,
        };
        newHealthList.push(newH);

        if (activeUid) {
          try {
            const healthRef = ref(rtdb, `users/${activeUid}/records/health/${id}`);
            const healthPayload: Record<string, any> = {
              goat_id: newH.goat_id,
              condition: newH.condition ?? '',
              treatment: newH.treatment ?? '',
              checkup_date: newH.checkup_date ?? '',
            };
            if (newH.checkup_type) healthPayload.checkup_type = newH.checkup_type;
            if (newH.status) healthPayload.status = newH.status;
            if (newH.vet_name) healthPayload.vet_name = newH.vet_name;
            if (newH.notes) healthPayload.notes = newH.notes;
            if (newH.is_pregnant !== undefined) healthPayload.is_pregnant = Boolean(newH.is_pregnant);
            if (newH.fetal_age_days != null) healthPayload.fetal_age_days = newH.fetal_age_days;
            if (newH.custom_gestation_days != null) healthPayload.custom_gestation_days = newH.custom_gestation_days;
            await set(healthRef, healthPayload);
          } catch (err) {
            console.warn('Batch health cloud write fallback:', err);
          }
        }
      }
      setHealth(prev => {
        const updated = [...newHealthList, ...prev];
        persistRecordsLocally(activeUid, { health: updated });
        return updated;
      });
    }

    // 4. Milk
    if (records.milk && records.milk.length > 0) {
      const newMilkList: MilkRecord[] = [];
      for (const m of records.milk) {
        count++;
        const id = 'mlk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
        const newM: MilkRecord = {
          ...m,
          id,
        };
        newMilkList.push(newM);

        if (activeUid) {
          try {
            const milkRef = ref(rtdb, `users/${activeUid}/records/milk/${id}`);
            await set(milkRef, {
              goat_id: newM.goat_id,
              date: newM.date,
              morning_liters: newM.morning_liters,
              evening_liters: newM.evening_liters,
              total_liters: newM.total_liters,
            });
          } catch (err) {
            console.warn('Batch milk cloud write fallback:', err);
          }
        }
      }
      setMilk(prev => {
        const updated = [...newMilkList, ...prev];
        persistRecordsLocally(activeUid, { milk: updated });
        return updated;
      });
    }

    // 5. Sales
    if (records.sales && records.sales.length > 0) {
      const newSalesList: SaleRecord[] = [];
      for (const s of records.sales) {
        count++;
        const id = `sale_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const newS: SaleRecord = { ...s, id };
        newSalesList.push(newS);

        if (activeUid) {
          try {
            const saleRef = ref(rtdb, `users/${activeUid}/records/sales/${id}`);
            await set(saleRef, newS);
          } catch (err) {
            console.warn('Batch sale write fallback:', err);
          }
        }
      }
      setSales(prev => {
        const updated = [...newSalesList, ...prev];
        persistRecordsLocally(activeUid, { sales: updated });
        return updated;
      });
    }

    // 6. Expenses
    if (records.expenses && records.expenses.length > 0) {
      const newExpensesList: ExpenseRecord[] = [];
      for (const e of records.expenses) {
        count++;
        const id = `exp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const newE: ExpenseRecord = { ...e, id };
        newExpensesList.push(newE);

        if (activeUid) {
          try {
            const expRef = ref(rtdb, `users/${activeUid}/records/expenses/${id}`);
            await set(expRef, newE);
          } catch (err) {
            console.warn('Batch expense write fallback:', err);
          }
        }
      }
      setExpenses(prev => {
        const updated = [...newExpensesList, ...prev];
        persistRecordsLocally(activeUid, { expenses: updated });
        return updated;
      });
    }

    // 7. Workers
    if (records.workers && records.workers.length > 0) {
      const newWorkersList: WorkerRecord[] = [];
      for (const w of records.workers) {
        count++;
        const id = `wrk_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const newW: WorkerRecord = { ...w, id };
        newWorkersList.push(newW);

        if (activeUid) {
          try {
            const wrkRef = ref(rtdb, `users/${activeUid}/records/workers/${id}`);
            await set(wrkRef, newW);
          } catch (err) {
            console.warn('Batch worker write fallback:', err);
          }
        }
      }
      setWorkers(prev => {
        const updated = [...newWorkersList, ...prev];
        persistRecordsLocally(activeUid, { workers: updated });
        return updated;
      });
    }

    return { totalImported: count };
  };

  // Synchronize all currently displayed/loaded records to Firebase Realtime Database
  const syncAllCurrentRecordsToFirebase = async (): Promise<{ success: boolean; message: string }> => {
    const activeUid = firebaseUser?.uid || user?.uid;

    try {
      setSyncStatus('connecting');
      const goatsObj: Record<string, any> = {};
      goats.forEach(g => {
        goatsObj[g.id] = {
          tag_number: g.tag_number,
          name: g.name || '',
          breed: g.breed,
          gender: g.gender,
          dob: g.dob,
          created_at: g.created_at,
          weight_kg: g.weight_kg != null && Number(g.weight_kg) > 0 ? Number(g.weight_kg) : null,
          status: g.status || null,
          group: g.group || null,
          seller_name: g.seller_name || null,
          purchase_price: g.purchase_price != null ? g.purchase_price : null,
          quarantine_start_date: g.quarantine_start_date || null,
          photo_url: g.photo_url || null,
          dam_tag: g.dam_tag || null,
          sire_tag: g.sire_tag || null,
          death_date: g.death_date || null,
          death_cause: g.death_cause || null,
          death_notes: g.death_notes || null,
          death_examiner: g.death_examiner || null,
          death_age: g.death_age || null,
          death_weight_kg: g.death_weight_kg != null ? g.death_weight_kg : null,
        };
      });

      const breedingObj: Record<string, any> = {};
      breeding.forEach(b => {
        breedingObj[b.id] = {
          female_id: b.female_id,
          male_id: b.male_id,
          mating_date: b.mating_date,
          expected_birth: b.expected_birth,
          gestation_days: b.gestation_days || 150,
          status: b.status || 'Active',
          conception_status: b.conception_status || 'Pending',
          confirmation_date: b.confirmation_date || null,
          mating_method: b.mating_method || null,
          breed: b.breed || null,
          notes: b.notes || '',
          actual_birth_date: b.actual_birth_date || '',
          kids_born: b.kids_born != null ? b.kids_born : 0,
          kid_tags: b.kid_tags || null,
          registered_kids: b.registered_kids || null,
        };
      });

      const healthObj: Record<string, any> = {};
      health.forEach(h => {
        healthObj[h.id] = {
          goat_id: h.goat_id,
          condition: h.condition,
          treatment: h.treatment,
          checkup_date: h.checkup_date,
          checkup_type: h.checkup_type || 'Routine',
          status: h.status || 'Healthy',
          is_pregnant: h.is_pregnant || false,
          fetal_age_days: h.fetal_age_days || null,
          custom_gestation_days: h.custom_gestation_days || null,
          vet_name: h.vet_name || '',
          notes: h.notes || null,
          mortality_cause: h.mortality_cause || null,
          mortality_examiner: h.mortality_examiner || null,
          mortality_weight_kg: h.mortality_weight_kg != null ? h.mortality_weight_kg : null,
        };
      });

      const salesObj: Record<string, any> = {};
      sales.forEach(s => {
        salesObj[s.id] = {
          goat_id: s.goat_id,
          buyer_name: s.buyer_name,
          price: s.price,
          sale_date: s.sale_date,
        };
      });

      const expensesObj: Record<string, any> = {};
      expenses.forEach(e => {
        expensesObj[e.id] = {
          category: e.category,
          title: e.title,
          amount: e.amount,
          date: e.date,
          notes: e.notes || '',
          receipt_number: e.receipt_number || '',
        };
      });

      const workersObj: Record<string, any> = {};
      workers.forEach(w => {
        workersObj[w.id] = {
          full_name: w.full_name,
          phone: w.phone,
          location: w.location,
          role: w.role || 'Staff',
          email: w.email || '',
          password: w.password || '',
          permissions: w.permissions || [],
          notes: w.notes || '',
          created_at: w.created_at || '',
        };
      });

      const milkObj: Record<string, any> = {};
      milk.forEach(m => {
        milkObj[m.id] = {
          goat_id: m.goat_id,
          date: m.date,
          morning_liters: m.morning_liters,
          evening_liters: m.evening_liters,
          total_liters: m.total_liters,
        };
      });

      const feedsObj: Record<string, any> = {};
      feeds.forEach(f => {
        feedsObj[f.id] = f;
      });

      const medicationsObj: Record<string, any> = {};
      medications.forEach(m => {
        medicationsObj[m.id] = m;
      });

      const kidGrowthObj: Record<string, any> = {};
      kidGrowthRecords.forEach(k => {
        kidGrowthObj[k.id] = k;
      });

      const fodderObj: Record<string, any> = {};
      fodder.forEach(f => {
        fodderObj[f.id] = f;
      });

      const mortalitiesObj: Record<string, any> = {};
      mortalities.forEach(m => {
        mortalitiesObj[m.id] = m;
      });

      const activitiesObj: Record<string, any> = {};
      activities.forEach(a => {
        activitiesObj[a.id] = a;
      });

      const quarantineObj: Record<string, any> = {};
      quarantineRecords.forEach(q => {
        quarantineObj[q.id] = q;
      });

      const tasksObj: Record<string, any> = {};
      farmTasks.forEach(t => {
        tasksObj[t.id] = t;
      });

      // Sanitize payload to strip all undefined properties so Firebase RTDB never errors
      const cleanRTDBPayload = (val: any): any => {
        return JSON.parse(
          JSON.stringify(val, (_, v) => (v === undefined ? null : v))
        );
      };

      // 1. Direct write to ROOT NODES (Visible directly at https://console.firebase.google.com/project/lula-farm/database/lula-farm-default-rtdb/data/~2F)
      await Promise.all([
        set(ref(rtdb, 'goats'), cleanRTDBPayload(goatsObj)),
        set(ref(rtdb, 'breeding'), cleanRTDBPayload(breedingObj)),
        set(ref(rtdb, 'health'), cleanRTDBPayload(healthObj)),
        set(ref(rtdb, 'sales'), cleanRTDBPayload(salesObj)),
        set(ref(rtdb, 'expenses'), cleanRTDBPayload(expensesObj)),
        set(ref(rtdb, 'workers'), cleanRTDBPayload(workersObj)),
        set(ref(rtdb, 'farm_workers'), cleanRTDBPayload(workersObj)),
        set(ref(rtdb, 'milk'), cleanRTDBPayload(milkObj)),
        set(ref(rtdb, 'feeds'), cleanRTDBPayload(feedsObj)),
        set(ref(rtdb, 'medications'), cleanRTDBPayload(medicationsObj)),
        set(ref(rtdb, 'kid_growth'), cleanRTDBPayload(kidGrowthObj)),
        set(ref(rtdb, 'fodder'), cleanRTDBPayload(fodderObj)),
        set(ref(rtdb, 'mortalities'), cleanRTDBPayload(mortalitiesObj)),
        set(ref(rtdb, 'activities'), cleanRTDBPayload(activitiesObj)),
        set(ref(rtdb, 'quarantine'), cleanRTDBPayload(quarantineObj)),
        set(ref(rtdb, 'farm_tasks'), cleanRTDBPayload(tasksObj)),
      ]);

      // 2. Also mirror to users/{activeUid}/records if activeUid exists
      if (activeUid) {
        await set(
          ref(rtdb, `users/${activeUid}/records`),
          cleanRTDBPayload({
            goats: goatsObj,
            breeding: breedingObj,
            health: healthObj,
            sales: salesObj,
            expenses: expensesObj,
            workers: workersObj,
            milk: milkObj,
            feeds: feedsObj,
            medications: medicationsObj,
            kid_growth: kidGrowthObj,
            fodder: fodderObj,
            mortalities: mortalitiesObj,
            activities: activitiesObj,
            quarantine: quarantineObj,
            farm_tasks: tasksObj,
          })
        );

        if (user) {
          const profileData = cleanRTDBPayload({
            uid: user?.uid || activeUid,
            farm_name: user?.farm_name || 'Lula Farm',
            email: user?.email || firebaseUser?.email || '',
            owner_name: user?.owner_name || '',
            location: user?.location || '',
            farm_size: user?.farm_size || '',
            primary_breed: user?.primary_breed || '',
            phone: user?.phone || '',
            bio: user?.bio || '',
            production_focus: user?.production_focus || '',
            grazing_system: user?.grazing_system || '',
            founded_year: user?.founded_year || '',
            established_year: user?.established_year || user?.founded_year || '',
            established_date: user?.established_date || '',
            logo_url: user?.logo_url || '',
            created_at: user?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_activated: true,
            email_verified: true,
          });

          await Promise.all([
            set(ref(rtdb, `users/${activeUid}/user_profile`), profileData),
            set(ref(rtdb, `users/${activeUid}/profile`), profileData)
          ]);
        }
      }

      if (user) {
        cacheUserProfileLocally(user, activeUid);
      }

      setSyncStatus('connected');
      setSyncError(null);
      setLastSyncedAt(new Date());
      return { success: true, message: 'All farm records & profile successfully synchronized to Realtime Database!' };
    } catch (err: any) {
      console.warn('syncAllCurrentRecordsToFirebase error:', err);
      // Keep database connected if user is online and signed in
      if (firebaseUser?.uid) {
        setSyncStatus('connected');
        setSyncError(null);
      }
      return { success: false, message: err.message || 'Database write error' };
    }
  };

  // Seed initial sample data to Firebase for the current logged-in account
  const pushSeedDataToFirebase = async (): Promise<{ success: boolean; message: string }> => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    if (!activeUid) {
      return { success: false, message: 'Please log in with your farm account first to sync data.' };
    }

    try {
      const recordsRef = ref(rtdb, `users/${activeUid}/records`);
      const goatsObj: Record<string, any> = {};
      initialGoats.forEach(g => {
        goatsObj[g.id] = {
          tag_number: g.tag_number,
          breed: g.breed,
          gender: g.gender,
          dob: g.dob,
          created_at: g.created_at,
          weight_kg: g.weight_kg != null && Number(g.weight_kg) > 0 ? Number(g.weight_kg) : null,
          status: g.status || null,
        };
      });

      const breedingObj: Record<string, any> = {};
      initialBreeding.forEach(b => {
        breedingObj[b.id] = {
          female_id: b.female_id,
          male_id: b.male_id,
          mating_date: b.mating_date,
          expected_birth: b.expected_birth,
          gestation_days: b.gestation_days || 150,
          status: b.status || 'Active',
          conception_status: b.conception_status || 'Pending',
          confirmation_date: b.confirmation_date || null,
          mating_method: b.mating_method || null,
          breed: b.breed || null,
          notes: b.notes || '',
        };
      });

      const healthObj: Record<string, any> = {};
      initialHealth.forEach(h => {
        healthObj[h.id] = {
          goat_id: h.goat_id,
          condition: h.condition,
          treatment: h.treatment,
          checkup_date: h.checkup_date,
          checkup_type: h.checkup_type || 'Routine',
          is_pregnant: h.is_pregnant || false,
          fetal_age_days: h.fetal_age_days || null,
          custom_gestation_days: h.custom_gestation_days || null,
          vet_name: h.vet_name || '',
        };
      });

      const salesObj: Record<string, any> = {};
      initialSales.forEach(s => {
        salesObj[s.id] = {
          goat_id: s.goat_id,
          buyer_name: s.buyer_name,
          price: s.price,
          sale_date: s.sale_date,
        };
      });

      const expensesObj: Record<string, any> = {};
      initialExpenses.forEach(e => {
        expensesObj[e.id] = {
          category: e.category,
          title: e.title,
          amount: e.amount,
          date: e.date,
          notes: e.notes || '',
          receipt_number: e.receipt_number || '',
        };
      });

      const workersObj: Record<string, any> = {};
      initialWorkers.forEach(w => {
        workersObj[w.id] = {
          full_name: w.full_name,
          phone: w.phone,
          location: w.location,
        };
      });

      const milkObj: Record<string, any> = {};
      initialMilk.forEach(m => {
        milkObj[m.id] = {
          goat_id: m.goat_id,
          date: m.date,
          morning_liters: m.morning_liters,
          evening_liters: m.evening_liters,
          total_liters: m.total_liters,
        };
      });

      const feedsObj: Record<string, any> = {};
      initialFeeds.forEach(f => {
        feedsObj[f.id] = f;
      });

      const medicationsObj: Record<string, any> = {};
      initialMedications.forEach(m => {
        medicationsObj[m.id] = m;
      });

      const kidGrowthObj: Record<string, any> = {};
      initialKidGrowthRecords.forEach(k => {
        kidGrowthObj[k.id] = k;
      });

      await set(recordsRef, {
        goats: goatsObj,
        breeding: breedingObj,
        health: healthObj,
        sales: salesObj,
        expenses: expensesObj,
        workers: workersObj,
        milk: milkObj,
        feeds: feedsObj,
        medications: medicationsObj,
        kid_growth: kidGrowthObj,
        fodder: initialFodder.reduce((acc, f) => ({ ...acc, [f.id]: f }), {}),
        mortalities: initialMortalities.reduce((acc, m) => ({ ...acc, [m.id]: m }), {}),
      });

      await set(ref(rtdb, `users/${activeUid}/user_profile`), {
        farm_name: user?.farm_name || 'My Goat Farm',
        email: user?.email || firebaseUser?.email || '',
        created_at: user?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      return { success: true, message: 'Sample farm records successfully saved to your database!' };
    } catch (err: any) {
      console.error('pushSeedDataToFirebase error:', err);
      return { success: false, message: err.message || 'Failed to write to database' };
    }
  };

  const resetToSampleData = () => {
    if (isDemoMode) {
      setUser(initialFarmUser);
      setGoats(initialGoats);
      setBreeding(initialBreeding);
      setHealth(initialHealth);
      setSales(initialSales);
      setExpenses(initialExpenses);
      setWorkers(initialWorkers);
      setMilk(initialMilk);
      setFeeds(initialFeeds);
      setFodder(initialFodder);
      setMedications(initialMedications);
      setKidGrowthRecords(initialKidGrowthRecords);
      setMortalities(initialMortalities);
      safeSetItem('sgm_feeds', JSON.stringify(initialFeeds));
      safeSetItem('sgm_fodder', JSON.stringify(initialFodder));
      safeSetItem('sgm_medications', JSON.stringify(initialMedications));
      safeSetItem('sgm_kid_growth', JSON.stringify(initialKidGrowthRecords));
      safeSetItem('sgm_mortalities', JSON.stringify(initialMortalities));
    }
  };

  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const estDateStr = resolveEstablishmentDateString(user);
  const parsedEstDate = parseLocalDateString(estDateStr);

  let daysActive = 1;
  if (parsedEstDate && parsedEstDate <= todayLocal) {
    daysActive = Math.max(1, Math.floor((todayLocal.getTime() - parsedEstDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  } else {
    const createdDate = user?.created_at ? new Date(user.created_at) : now;
    daysActive = Math.max(1, Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)));
  }

  const isAuthenticated = !authLoading && (!!firebaseUser || !!user || isDemoMode);


  // VACCINATION SCHEDULE & IMMUNIZATION ACTIONS (Connected directly to RTDB)
  const addVaccinationEvent = async (data: Omit<VaccinationEvent, 'id' | 'created_at'>): Promise<VaccinationEvent> => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
    const createdAt = new Date().toISOString();
    let id = 'vac-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const newEvent: VaccinationEvent = {
      ...data,
      id,
      created_at: createdAt,
    };

    setVaccinationEvents(prev => {
      const updated = [newEvent, ...prev];
      safeSetItem('sgm_vaccination_events_v2', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { vaccination_events: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          parsed.vaccination_events = updated;
          safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
        }
      } catch {}
      return updated;
    });

    // Write to Realtime Database
    await syncWriteToRtdb('vaccination_events', id, newEvent);
    await logActivity(
      `Scheduled vaccination: ${newEvent.vaccine_name} for ${newEvent.target_label}`,
      'Health',
      `Date: ${newEvent.date} • Animals: ${newEvent.animal_count} • Status: ${newEvent.status}`
    );

    return newEvent;
  };

  const updateVaccinationEvent = async (id: string, updates: Partial<VaccinationEvent>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';
    let targetUpdatedEvent: VaccinationEvent | null = null;

    setVaccinationEvents(prev => {
      const updated = prev.map(evt => {
        if (evt.id === id) {
          const merged = { ...evt, ...updates };
          targetUpdatedEvent = merged;
          return merged;
        }
        return evt;
      });
      safeSetItem('sgm_vaccination_events_v2', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { vaccination_events: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          parsed.vaccination_events = updated;
          safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
        }
      } catch {}
      return updated;
    });

    const sanitizedUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) sanitizedUpdates[k] = v;
    });

    await syncWriteToRtdb('vaccination_events', id, sanitizedUpdates);

    if (updates.status === 'Completed') {
      await logActivity(
        `Completed vaccination protocol: ${(targetUpdatedEvent as any)?.vaccine_name || id}`,
        'Health',
        `Administered by: ${(targetUpdatedEvent as any)?.administrator || 'Veterinarian'}`
      );
    }
  };

  const deleteVaccinationEvent = async (id: string) => {
    const isAllowed =
      activeRole === 'Owner' ||
      activeRole === 'Vet' ||
      activeStaffUser?.role === 'Vet' ||
      (activeStaffUser?.role as any) === 'Admin';

    if (!isAllowed) {
      throw new Error('Permission denied: Only the Farm Owner or Attending Veterinarian can manage or delete vaccination events.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || activeStaffUser?.id || 'one_farm';

    setVaccinationEvents(prev => {
      const updated = prev.filter(evt => evt.id !== id);
      safeSetItem('sgm_vaccination_events_v2', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { vaccination_events: updated });
      try {
        const canonicalRaw = safeGetItem('sgm_farm_canonical_records');
        if (canonicalRaw) {
          const parsed = JSON.parse(canonicalRaw);
          if (Array.isArray(parsed.vaccination_events)) {
            parsed.vaccination_events = parsed.vaccination_events.filter((e: any) => e.id !== id);
            safeSetItem('sgm_farm_canonical_records', JSON.stringify(parsed));
          }
        }
      } catch {}
      return updated;
    });

    await syncRemoveFromRtdb('vaccination_events', id);
    await logActivity(`Deleted vaccination event #${id}`, 'Health');
  };

  // =========================================================================
  // SUPPLIERS & INWARD PROCUREMENT / RESTOCKING ACTIONS
  // =========================================================================
  const addSupplier = async (supplierData: Omit<SupplierRecord, 'id' | 'created_at'>): Promise<SupplierRecord> => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();
    const id = 'sup-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const newSupplier: SupplierRecord = {
      ...supplierData,
      id,
      created_at: createdAt,
    };

    setSuppliers(prev => {
      const updated = [newSupplier, ...prev];
      safeSetItem('sgm_farm_suppliers', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { suppliers: updated });
      return updated;
    });

    await syncWriteToRtdb('suppliers', id, newSupplier);
    await logActivity(
      `Registered new supplier: ${newSupplier.name}`,
      'General',
      `Category: ${newSupplier.category} • Location: ${newSupplier.location || 'N/A'}`
    );

    return newSupplier;
  };

  const updateSupplier = async (id: string, updates: Partial<SupplierRecord>) => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setSuppliers(prev => {
      const updated = prev.map(s => (s.id === id ? { ...s, ...updates } : s));
      safeSetItem('sgm_farm_suppliers', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { suppliers: updated });
      return updated;
    });

    const sanitizedUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) sanitizedUpdates[k] = v;
    });

    await syncWriteToRtdb('suppliers', id, sanitizedUpdates);
    await logActivity(`Updated supplier details: #${id}`, 'General');
  };

  const deleteSupplier = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Only the Farm Owner has delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setSuppliers(prev => {
      const updated = prev.filter(s => s.id !== id);
      safeSetItem('sgm_farm_suppliers', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { suppliers: updated });
      return updated;
    });

    await syncRemoveFromRtdb('suppliers', id);
    await logActivity(`Deleted supplier #${id}`, 'General');
  };

  const addSupplyTransaction = async (
    txData: Omit<SupplyTransactionRecord, 'id' | 'created_at'>,
    options?: {
      recordExpense?: boolean;
      feedCategory?: string;
      inputCategory?: string;
      minThreshold?: number;
      storageLocation?: string;
    }
  ): Promise<SupplyTransactionRecord> => {
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';
    const createdAt = new Date().toISOString();
    const id = 'sup-tx-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

    const newTx: SupplyTransactionRecord = {
      ...txData,
      id,
      created_at: createdAt,
    };

    // 1. Save Transaction to State & RTDB
    setSupplyTransactions(prev => {
      const updated = [newTx, ...prev];
      safeSetItem('sgm_supply_transactions', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { supply_transactions: updated });
      return updated;
    });
    await syncWriteToRtdb('supply_transactions', id, newTx);

    // 2. If it's a feed item:
    if (newTx.supply_type === 'feed') {
      if (newTx.is_new_item) {
        await addFeed({
          name: newTx.item_name,
          category: (options?.feedCategory as any) || 'Commercial Concentrate',
          quantity: newTx.quantity,
          unit: newTx.unit as any,
          min_threshold: options?.minThreshold || 10,
          batch_number: newTx.batch_number,
          cost_per_unit: newTx.unit_cost,
          supplier: newTx.supplier_name,
          storage_location: options?.storageLocation || newTx.storage_location || 'Main Feed Store',
          last_restocked: newTx.date,
          expiry_date: newTx.expiry_date,
          notes: newTx.notes,
        });
      } else if (newTx.item_id) {
        await restockFeed(newTx.item_id, newTx.quantity, newTx.total_cost);
      }
    }

    // 3. If it's a farm input item:
    if (newTx.supply_type === 'farm_input') {
      if (newTx.is_new_item) {
        await addFarmInput({
          name: newTx.item_name,
          category: (options?.inputCategory as any) || 'Fertilizer',
          quantity: newTx.quantity,
          unit: newTx.unit as any,
          min_threshold: options?.minThreshold || 5,
          batch_number: newTx.batch_number,
          cost_per_unit: newTx.unit_cost,
          supplier: newTx.supplier_name,
          storage_location: options?.storageLocation || newTx.storage_location || 'Input Depot',
          last_restocked: newTx.date,
          expiry_date: newTx.expiry_date,
          notes: newTx.notes,
        });
      } else if (newTx.item_id) {
        await restockFarmInput(newTx.item_id, newTx.quantity, newTx.total_cost, newTx.notes);
      }
    }

    // 4. Record expense in finances if requested
    if (options?.recordExpense !== false && newTx.total_cost && newTx.total_cost > 0) {
      await addExpense({
        category: newTx.supply_type === 'feed' ? 'Feed' : 'Other',
        title: `${newTx.is_new_item ? 'Purchased' : 'Restocked'} ${newTx.quantity} ${newTx.unit} ${newTx.item_name} from ${newTx.supplier_name}`,
        amount: newTx.total_cost,
        date: newTx.date,
        notes: `Supplier: ${newTx.supplier_name}${newTx.notes ? ` • ${newTx.notes}` : ''}`,
        receipt_number: newTx.invoice_number ? `INV-${newTx.invoice_number}` : undefined,
      }).catch(err => console.warn('Expense record notice:', err));
    }

    // 5. Log Activity
    await logActivity(
      `${newTx.is_new_item ? 'Purchased' : 'Restocked'} ${newTx.quantity} ${newTx.unit} ${newTx.item_name} from ${newTx.supplier_name}`,
      'Feed',
      `Supplier: ${newTx.supplier_name} • Total Cost: KES ${newTx.total_cost || 0} • Invoice: ${newTx.invoice_number || 'N/A'}`
    );

    return newTx;
  };

  const deleteSupplyTransaction = async (id: string) => {
    if (activeRole !== 'Owner') {
      throw new Error('Permission denied: Only the Farm Owner has delete privileges.');
    }
    const activeUid = firebaseUser?.uid || auth.currentUser?.uid || user?.uid || 'one_farm';

    setSupplyTransactions(prev => {
      const updated = prev.filter(t => t.id !== id);
      safeSetItem('sgm_supply_transactions', JSON.stringify(updated));
      persistRecordsLocally(activeUid, { supply_transactions: updated });
      return updated;
    });

    await syncRemoveFromRtdb('supply_transactions', id);
    await logActivity(`Deleted supply transaction record #${id}`, 'Feed');
  };

  return (
    <FarmContext.Provider
      value={{
        user,
        firebaseUser,
        isAuthenticated,
        authLoading,
        isDemoMode,
        farmName: user?.farm_name || (isDemoMode ? 'Lula Farm' : 'Lula Farm'),
        daysActive,
        syncStatus,
        syncError,
        isOnline,
        isSyncing,
        lastSyncedAt,
        isFirebaseActive,
        recordsLoaded,
        goats,
        breeding,
        health,
        sales,
        expenses,
        workers,
        activeRole,
        setActiveRole,
        activeStaffUser,
        setActiveStaffUser,
        milk,
        feeds,
        fodder,
        medications,
        machinery,
        farmInputs,
        stockMovements,
        kidGrowthRecords,
        mortalities,
        login,
        signup,
        updateFarmProfile,
        resetPassword,
        logout,
        enterDemoMode,
        addGoat,
        addMultipleGoats,
        updateGoat,
        addGoatWeightRecord,
        bulkUpdateGoats,
        bulkDeleteGoats,
        deleteGoat,
        addBreeding,
        updateBreeding,
        deleteBreeding,
        addHealth,
        updateHealth,
        deleteHealth,
        bulkDeleteHealth,
        addSale,
        updateSale,
        deleteSale,
        bulkDeleteSales,
        addExpense,
        deleteExpense,
        bulkDeleteExpenses,
        addWorker,
        updateWorker,
        deleteWorker,
        addMilk,
        deleteMilk,
        addFeed,
        updateFeed,
        deleteFeed,
        clearAllFeeds,
        bulkDeleteFeeds,
        consumeFeed,
        restockFeed,
        addFodder,
        updateFodder,
        deleteFodder,
        clearAllFodder,
        bulkDeleteFodder,
        consumeFodder,
        harvestFodder,
        addMedication,
        updateMedication,
        deleteMedication,
        clearAllMedications,
        bulkDeleteMedications,
        consumeMedication,
        restockMedication,
        addMachinery,
        updateMachinery,
        deleteMachinery,
        bulkDeleteMachinery,
        clearAllMachinery,
        addFarmInput,
        updateFarmInput,
        restockFarmInput,
        deleteFarmInput,
        bulkDeleteFarmInput,
        clearAllFarmInputs,
        addStockMovement,
        deleteStockMovement,
        bulkDeleteStockMovements,
        clearAllStockMovements,
        addKidGrowthRecord,
        addMultipleKidGrowthRecords,
        updateKidGrowthRecord,
        deleteKidGrowthRecord,
        clearAllKidGrowthRecords,
        addMortality,
        updateMortality,
        deleteMortality,
        bulkDeleteMortalities,
        restoreMortalityGoat,
        clearAllMortalities,
        importBatchRecords,
        pushSeedDataToFirebase,
        syncAllCurrentRecordsToFirebase,
        resetToSampleData,
        refreshFromFirebase,
        confirmActivation,
        checkActivationStatus,
        resendVerificationEmail,
        activities,
        quarantineRecords,
        logActivity,
        deleteActivity,
        isolateGoatToQuarantine,
        releaseGoatFromQuarantine,
        bulkReleaseFromQuarantine,
        updateQuarantineRoutine,
        bulkUpdateQuarantineRoutines,
        farmTasks,
        addFarmTask,
        toggleTaskDone,
        deleteFarmTask,
        doeFlushingRecords,
        buckConditioningRecords,
        addDoeFlushingRecord,
        updateDoeFlushingRecord,
        deleteDoeFlushingRecord,
        addBuckConditioningRecord,
        updateBuckConditioningRecord,
        deleteBuckConditioningRecord,
        vaccinationEvents,
        addVaccinationEvent,
        updateVaccinationEvent,
        deleteVaccinationEvent,
        suppliers,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        supplyTransactions,
        addSupplyTransaction,
        deleteSupplyTransaction,
        dailyReports,
        submitDailyReport,
        acknowledgeDailyReport,
        carryOverTask,
        remindReporter,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
};

export const useFarm = () => {
  const context = useContext(FarmContext);
  if (!context) {
    throw new Error('useFarm must be used within a FarmProvider');
  }
  return context;
};
