import {
  GoatRecord,
  BreedingRecord,
  HealthRecord,
  SaleRecord,
  WorkerRecord,
  MilkRecord,
  FarmUser,
  ExpenseRecord,
  FeedRecord,
  MedicationRecord,
  KidGrowthRecord,
  FodderRecord,
  MortalityRecord,
  MachineryRecord,
  FarmInputRecord,
  StockMovementRecord,
  SupplierRecord,
  SupplyTransactionRecord,
} from '../types';

export const initialFarmUser: FarmUser = {
  uid: '',
  email: '',
  farm_name: 'Lula Farm',
  owner_name: '',
  manager_name: '',
  location: '',
  farm_size: '',
  primary_breed: '',
  phone: '',
  bio: '',
  production_focus: '',
  grazing_system: '',
  founded_year: '',
  logo_url: '',
  created_at: new Date().toISOString(),
};

// Zero prepopulated records - all modules fetch and display strictly real data from database
export const initialWorkers: WorkerRecord[] = [];
export const initialGoats: GoatRecord[] = [];
export const initialBreeding: BreedingRecord[] = [];
export const initialHealth: HealthRecord[] = [];
export const initialSales: SaleRecord[] = [];
export const initialExpenses: ExpenseRecord[] = [];
export const initialMilk: MilkRecord[] = [];
export const initialFeeds: FeedRecord[] = [];
export const initialFodder: FodderRecord[] = [];
export const initialMortalities: MortalityRecord[] = [];
export const initialMedications: MedicationRecord[] = [];
export const initialKidGrowthRecords: KidGrowthRecord[] = [];
export const initialMachinery: MachineryRecord[] = [];
export const initialFarmInputs: FarmInputRecord[] = [];
export const initialStockMovements: StockMovementRecord[] = [];
export const initialSuppliers: SupplierRecord[] = [];
export const initialSupplyTransactions: SupplyTransactionRecord[] = [];
