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
} from '../types';

export const initialFarmUser: FarmUser = {
  uid: 'tqKas7ZbvKTnE0FEiGAV0IXXxv63',
  email: 'ochiengblasio@gmail.com',
  farm_name: 'Lula Farm',
  owner_name: 'Blasio Odhiambo',
  manager_name: 'Adenyo',
  location: 'Siaya, Kenya',
  farm_size: '80 Acres',
  primary_breed: 'Boer & Dairy Galla',
  phone: '+254 712 345 678',
  bio: 'Dedicated to high-yield caprine genetics and dairy management.',
  production_focus: 'Dairy & Breeding Stock',
  grazing_system: 'Zero-Grazing / Intensive',
  founded_year: '2021',
  logo_url: '',
  created_at: '2021-08-10T08:00:00Z',
};

export const initialWorkers: WorkerRecord[] = [
  {
    id: 'tqKas7ZbvKTnE0FEiGAV0IXXxv63',
    full_name: 'Blasio Odhiambo',
    role: 'Owner',
    phone: '+254 712 345 678',
    location: 'Main Farmhouse',
    status: 'Active',
    username: 'blasio',
    email: 'ochiengblasio@gmail.com',
  },
  {
    id: '-P3eIy1ZHpAIIHC85Mig',
    full_name: 'Adenyo',
    role: 'Manager',
    phone: '+254 722 111 222',
    location: 'Barn 1 - Main Yard',
    status: 'Active',
    username: 'adenyo',
    email: 'adenyo@gmail.com',
    password: 'password123',
  },
  {
    id: '-P3dziVF1w6XaNh_NU0N',
    full_name: 'Samuel',
    role: 'Staff',
    phone: '+254 733 444 555',
    location: 'Barn 1 - Main Yard',
    status: 'Active',
    username: 'samuel',
    email: 'samuel@gmail.com',
    password: 'password123',
  },
];

// Operational records: empty by default so the system strictly uses real records added on the platform/database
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
