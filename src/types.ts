export type GoatGroup = 'A' | 'B' | 'C' | 'D';

export interface QuarantineRoutineItem {
  id: string;
  name: string;
  dayOffset: number; // e.g. 1, 3, 7, 14, 21, 30
  category: 'deworming' | 'vaccine' | 'checkup' | 'hoof' | 'clearance';
  completed: boolean;
  completed_date?: string;
  administered_by?: string;
  notes?: string;
}

export interface GoatWeightLog {
  id?: string;
  date: string;
  weight_kg: number;
  change_kg?: number;
  daily_gain_g?: number;
  notes?: string;
  recorded_by?: string;
}

export interface GoatRecord {
  id: string;
  tag_number: string;
  name?: string;
  breed: string;
  gender: 'Male' | 'Female';
  dob: string;
  created_at: string;
  weight_kg?: number;
  weight_logs?: GoatWeightLog[];
  status?: 'Active' | 'Sold' | 'Quarantine' | 'Pregnant' | 'Dead' | 'Deceased' | 'Observation' | 'Under Treatment' | 'Critical' | 'Awaiting Vet' | 'Culled' | 'Culling';
  awaiting_vet_confirmation?: boolean;
  death_reported_by?: string;
  death_reported_at?: string;
  death_sighting_notes?: string;
  death_sighting_photo?: string;
  cleared_for_sale?: boolean;
  cleared_for_sale_at?: string;
  cleared_by_vet?: string;
  withdrawal_expiry?: string;
  quarantine_start_date?: string;
  quarantine_end_date?: string;
  quarantine_days?: number; // e.g. 30 days
  quarantine_reason?: string;
  quarantine_routines?: QuarantineRoutineItem[];
  group?: GoatGroup | string;
  seller_name?: string;
  purchase_price?: number;
  dam_tag?: string;
  sire_tag?: string;
  photo_url?: string;
  death_date?: string;
  death_cause?: string;
  death_notes?: string;
  death_examiner?: string;
  death_age?: string;
  death_weight_kg?: number;
  // Pre-breeding preparation
  flushing_status?: 'Not Started' | 'In Progress' | 'Completed';
  flushing_start_date?: string;
  buck_conditioning_status?: 'Not Started' | 'In Progress' | 'Ready';
  buck_conditioning_start_date?: string;
  bcs_score?: number;
  scrotal_circumference_cm?: number;
  notes?: string;
}

export interface RegisteredKidSummary {
  id?: string;
  tag: string;
  name?: string;
  gender: 'Female' | 'Male';
  birthWeight: string | number;
  breed?: string;
  notes?: string;
}

export type ConceptionStatus = 'Pending' | 'Suspected' | 'Confirmed' | 'Failed';
export type MatingMethod = 'Natural' | 'Hand-mated' | 'Pasture-mated' | 'Artificial Insemination';

export interface BreedingRecord {
  id: string;
  female_id: string;
  male_id: string;
  mating_date: string;
  expected_birth: string;
  gestation_days?: number;
  status?: 'Active' | 'Delivered' | 'Failed';
  conception_status?: ConceptionStatus;
  confirmation_date?: string;
  mating_method?: MatingMethod;
  breed?: string;
  actual_birth_date?: string;
  delivered_date?: string;
  kids_born?: number;
  kid_tags?: string[];
  registered_kids?: RegisteredKidSummary[];
  notes?: string;
  sire_group?: GoatGroup | string;
  dam_group?: GoatGroup | string;
}

export interface HealthRecord {
  id: string;
  goat_id: string;
  condition: string;
  treatment: string;
  checkup_date: string;
  checkup_type?: 'Routine' | 'Pregnancy Check' | 'Vaccination' | 'Deworming' | 'Illness' | 'Mortality' | string;
  status?: 'Healthy' | 'Under Treatment' | 'Critical' | 'Recovered' | 'Observation' | 'Deceased' | 'Culled' | 'Culling';
  is_pregnant?: boolean;
  fetal_age_days?: number;
  custom_gestation_days?: number;
  vet_name?: string;
  reported_by?: string;
  mortality_cause?: string;
  mortality_examiner?: string;
  mortality_weight_kg?: number;
  notes?: string;
  date?: string;
  type?: string;
  diagnosis?: string;
  cost?: number;
  veterinarian?: string;
}

export interface VaccinationEvent {
  id: string;
  date: string;
  vaccine_name: string;
  protocol?: string;
  scope: 'all' | 'breeding_does' | 'kids' | 'bucks' | 'group' | 'individual';
  target_label: string;
  target_group?: string;
  animal_count: number;
  goat_ids: string[];
  status: 'Scheduled' | 'Completed' | 'Overdue';
  notes?: string;
  manufacturer?: string;
  batch_number?: string;
  expiry_date?: string;
  dose?: string;
  route?: string;
  administrator?: string;
  administration_date?: string;
  created_at: string;
  individual_statuses?: Record<string, 'Administered' | 'Pending' | 'Flagged'>;
}

export interface MortalityRecord {
  id: string;
  goat_id: string; // Tag number or Goat ID
  goat_name?: string;
  breed?: string;
  gender?: string;
  death_date: string;
  death_cause: string;
  custom_cause?: string;
  death_age?: string;
  death_weight_kg?: number;
  death_examiner?: string;
  death_notes?: string;
  post_mortem_notes?: string;
  purchase_price?: number;
  financial_loss?: number;
  seller_name?: string;
  group?: string;
  is_attended?: boolean;
  attended_by?: string;
  attended_at?: string;
  reported_by?: string;
  sighting_notes?: string;
  created_at: string;
}

export interface SaleRecord {
  id: string;
  goat_id: string;
  buyer_name: string;
  price: number;
  sale_date: string;
  purchase_price?: number;
  profit_loss?: number;
  seller_name?: string;
  group?: string;
  invoice_number?: string;
  buyer_phone?: string;
  buyer_email?: string;
  buyer_location?: string;
  payment_method?: string;
  payment_status?: 'Paid' | 'Pending' | 'Partial';
  notes?: string;
}

export type ExpenseCategory = 'Feed' | 'Vet' | 'Equipment' | 'Labor' | 'Other';

export interface ExpenseRecord {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  date: string;
  notes?: string;
  receipt_number?: string;
  receipt_photo?: string;
  submitted_by?: string;
  approval_status?: 'Pending' | 'Approved' | 'Rejected';
}

export type UserRole = 'Owner' | 'Vet' | 'Staff';

export interface WorkerRecord {
  id: string;
  full_name: string;
  username?: string;
  phone: string;
  location: string;
  role?: UserRole;
  email?: string;
  password?: string;
  permissions?: string[];
  status?: string;
  notes?: string;
  created_at?: string;
  last_login?: string;
  is_online?: boolean;
}

export interface FarmActivity {
  id: string;
  user_id?: string;
  user_name: string;
  user_role: UserRole | 'Unknown';
  user_location?: string;
  action: string;
  details?: string;
  category: 'Quarantine' | 'Task' | 'Health' | 'Feed' | 'Mortality' | 'Breeding' | 'General';
  action_type?: 'completed' | 'reported';
  timestamp: string;
}

export interface QuarantineRecord {
  id: string;
  goat_id: string;
  goat_name?: string;
  breed?: string;
  group?: string;
  seller_name?: string;
  purchase_price?: number;
  reason: string;
  pen_location: string;
  start_date: string;
  expected_end_date?: string;
  quarantine_days?: number;
  routines?: QuarantineRoutineItem[];
  logged_by: string;
  role: UserRole;
  notes?: string;
  status: 'Active' | 'Released';
  released_date?: string;
  created_at: string;
}

export interface FarmTaskItem {
  id: string;
  title: string;
  category: 'health' | 'feeding' | 'vaccination' | 'routine' | 'breeding' | 'medical' | 'hoof' | 'farm_record' | 'deworming';
  subtitle?: string;
  due_date: string;
  days_remaining?: number;
  urgency?: 'overdue' | 'due_today' | 'upcoming' | 'routine' | 'urgent' | 'high' | 'normal';
  description?: string;
  goat_id?: string;
  goat_name?: string;
  tag?: string;
  assigned_to_role?: 'Staff' | 'Vet' | 'All';
  assigned_to_name?: string;
  is_important?: boolean;
  is_completed: boolean;
  completed_at?: string;
  completed_by?: string;
  created_by?: string;
  created_at: string;
  advisor_finding_key?: string;
  outcome_notes?: string;
}

export interface DailyReportRecord {
  id: string;
  date: string; // YYYY-MM-DD
  role: 'Staff' | 'Vet';
  reporter_name: string;
  submitted_at?: string; // e.g. "6:45 PM" or ISO string
  status: 'submitted' | 'not_submitted';
  is_acknowledged: boolean;
  acknowledged_at?: string;
  acknowledged_by?: string;
  notes?: string;
  incomplete_reasons?: Record<string, string>; // taskId -> reason
  reported_issues?: string[]; // e.g. ["Goat 014 off feed", "Hay stock running low", "Pen 3 gate broken"]
  created_at: string;
}

export interface MilkRecord {
  id: string;
  goat_id: string;
  date: string;
  morning_liters: number;
  evening_liters: number;
  total_liters: number;
}

export interface FarmUser {
  uid: string;
  email: string;
  farm_name: string;
  owner_name?: string;
  manager_name?: string;
  location?: string;
  country?: string;
  county?: string;
  farm_size?: string;
  size?: string;
  primary_breed?: string;
  phone?: string;
  bio?: string;
  founded_year?: string;
  established_year?: string;
  established_date?: string;
  farm_type?: string;
  production_focus?: string;
  grazing_system?: string;
  logo_url?: string;
  created_at: string;
}

export type RecordType = 'goat' | 'breeding' | 'health' | 'mortality' | 'sale' | 'expense' | 'worker' | 'milk' | 'feed' | 'fodder' | 'medication' | 'kid_growth' | 'machinery' | 'farm_input' | 'stock_movement' | 'supplier' | 'supply_transaction';
export type AppView =
  | 'dashboard'
  | 'tasks'
  | 'breeding_estimator'
  | 'records'
  | 'health_vet'
  | 'feed_supply'
  | 'suppliers'
  | 'supplies'
  | 'reports'
  | 'users'
  | 'activity_logs'
  | 'profile'
  | 'settings';

export type FodderType =
  | 'Napier'
  | 'Fresh grass'
  | 'Hay'
  | 'Lucerne'
  | 'Rhodes grass'
  | 'Maize fodder'
  | 'Silage'
  | 'Crop residues'
  | 'Tree fodder'
  | 'Other Forage';

export type FodderGrowthStage =
  | 'Growing / Vegetative'
  | 'Ready for Harvest'
  | 'Regrowing / Stubble'
  | 'Harvested & Stored';

export type FodderUnit = 'kg' | 'bales' | 'bundles' | 'tonnes' | 'bags' | 'sacks';

export type FodderProductionSource = 'Harvested on Farm' | 'Purchased / Contracted' | 'Stored Reserve';

export interface FodderRecord {
  id: string;
  name: string; // e.g. 'Super Napier (Pakchong 1)', 'Boma Rhodes Bales'
  fodder_type: FodderType;
  growth_stage?: FodderGrowthStage; // Produce/grow stage
  plot_source?: string; // Field / Plot where grown
  plot_acres?: number; // Acreage under production
  total_produced?: number; // Cumulative harvested/produced
  total_used?: number; // Cumulative fed to animals
  quantity: number; // Available remaining fodder
  unit: FodderUnit;
  min_threshold: number; // Low-stock safety threshold
  storage_location: string; // e.g. 'Green Chop Shed', 'Hay Barn Bay 2', 'Silage Bunker 1'
  source?: FodderProductionSource;
  harvest_date?: string; // Date cut/harvested
  field_source?: string;
  dry_matter_percentage?: number; // e.g. 20-25% for fresh chop, 85-90% for hay
  cost_per_unit?: number;
  notes?: string;
  last_used_date?: string;
  last_harvested_date?: string;
  photo_url?: string;
  image_url?: string;
  created_at?: string;
}

export interface FodderUsageLog {
  id: string;
  fodder_id: string;
  fodder_name: string;
  type: 'used' | 'harvested' | 'restocked';
  quantity: number;
  unit: FodderUnit;
  date: string;
  target_group?: string; // e.g. 'Milking Does', 'Entire Herd', 'Weaners'
  notes?: string;
  created_at: string;
}

export interface KidGrowthRecord {
  id: string;
  kid_tag: string;
  kid_name?: string;
  gender: 'Male' | 'Female';
  breed: string;
  dob: string;
  dam_tag?: string;
  dam_name?: string;
  sire_tag?: string;
  sire_name?: string;
  birth_weight_kg?: number;
  thirty_day_weight_kg?: number;
  weaning_date?: string;
  weaning_weight_kg?: number;
  target_weaning_weight_kg?: number;
  adg_grams_per_day?: number;
  status: 'Nursing' | 'Weaned' | 'Sold' | 'Retained' | 'Dead';
  notes?: string;
  created_at: string;
}

export type FeedCategory = 'Fodder & Hay' | 'Concentrate' | 'Mineral & Salt' | 'Silage' | 'Supplement';
export type FeedUnit = 'kg' | 'bags' | 'bales' | 'tons' | 'blocks';

export interface FeedRecord {
  id: string;
  name: string;
  category: FeedCategory;
  quantity: number;
  unit: FeedUnit;
  min_threshold: number;
  batch_number?: string;
  cost_per_unit?: number;
  supplier?: string;
  storage_location?: string;
  last_restocked?: string;
  expiry_date?: string;
  photo_url?: string;
  image_url?: string;
  notes?: string;
}

export type MedicationCategory =
  | 'Dewormer'
  | 'Antibiotic'
  | 'Vaccine'
  | 'Vitamin & Mineral'
  | 'Antiseptic'
  | 'Pain Relief'
  | 'Tick & Parasite Control (dips, sprays, pour-ons)'
  | 'Reproductive & Hormonal'
  | 'Syringes & Medical Supplies'
  | 'Other'
  | (string & {});
export type MedicationUnit = 'vials' | 'bottles' | 'ml' | 'doses' | 'tubes' | 'bolus';

export interface MedicationRecord {
  id: string;
  name: string;
  category: MedicationCategory;
  quantity: number;
  unit: MedicationUnit;
  min_threshold: number;
  batch_number?: string;
  expiry_date: string;
  target_diseases?: string;
  withdrawal_period_days?: number;
  storage_requirements?: string;
  supplier?: string;
  cost_per_unit?: number;
  last_restocked?: string;
  photo_url?: string;
  image_url?: string;
  notes?: string;
}

export type DoeBodyCondition = 'Under' | 'Moderate' | 'Good';
export type DoeFlushingStatus = 'Not started' | 'Ongoing' | 'Complete';

export interface DoeFlushingRecord {
  id: string;
  doe_tag: string;
  start_date: string;
  end_date: string;
  feeding_program: string;
  body_condition: DoeBodyCondition;
  status: DoeFlushingStatus;
  notes?: string;
  created_at?: string;
  group?: GoatGroup | string;
}

export type BuckBodyCondition = 'Under' | 'Good' | 'Over';
export type BuckHealthStatus = 'Healthy' | 'Under observation' | 'Flagged';
export type BuckBreedingReadiness = 'Not started' | 'Conditioning' | 'Ready';

export interface BuckConditioningRecord {
  id: string;
  buck_tag: string;
  start_date: string;
  end_date: string;
  body_condition: BuckBodyCondition;
  health_status: BuckHealthStatus;
  breeding_readiness: BuckBreedingReadiness;
  notes?: string;
  created_at?: string;
  group?: GoatGroup | string;
  target_groups?: string[];
}

// -------------------------------------------------------------
// INVENTORY MANAGEMENT MODULE TYPES
// -------------------------------------------------------------

export type MachineryCategory =
  | 'Farm Machinery & Vehicles'
  | 'Livestock Equipment'
  | 'Tools & Spare Parts'
  | 'Irrigation, Water & Power'
  | 'Cold Storage & Kitchen'
  | 'Security & Networking'
  | 'Computers & Electronics'
  | 'Other Equipment';

export type MachineryStatus = 'Operational' | 'Needs Maintenance' | 'In Repair' | 'Decommissioned';

export interface MachineryRecord {
  id: string;
  name: string; // e.g. Chaff Cutter 5HP, Milking Machine 2-Bucket, Tool Set
  category: MachineryCategory;
  model_or_serial?: string;
  quantity: number;
  status: MachineryStatus;
  storage_location?: string;
  purchase_date?: string;
  purchase_cost?: number;
  last_service_date?: string;
  next_service_due?: string;
  assigned_to?: string;
  batch_number?: string;
  photo_url?: string;
  image_url?: string;
  notes?: string;
  created_at?: string;
}

export type FarmInputCategory =
  | 'Fertilizer'
  | 'Seeds'
  | 'Pesticides & Herbicides'
  | 'Soil Conditioner'
  | 'Planting Supplies';

export type FarmInputUnit = 'kg' | 'bags' | 'liters' | 'packets' | 'bottles' | 'tonnes';

export interface FarmInputRecord {
  id: string;
  name: string; // e.g. CAN 26% Nitrogen Fertilizer, Rhodes Grass Certified Seed, Roundup Herbicide
  category: FarmInputCategory;
  quantity: number;
  unit: FarmInputUnit;
  min_threshold: number;
  batch_number?: string;
  expiry_date?: string;
  active_ingredient?: string;
  target_crop_or_plot?: string;
  supplier?: string;
  cost_per_unit?: number;
  storage_location?: string;
  photo_url?: string;
  image_url?: string;
  notes?: string;
  last_restocked?: string;
  created_at?: string;
}

export type StockMovementType =
  | 'Purchase'
  | 'Stock Received'
  | 'Issue'
  | 'Consumption'
  | 'Adjustment'
  | 'Transfer';

export interface StockMovementRecord {
  id: string;
  item_id: string;
  item_name: string;
  inventory_category: 'Feeds & Supplements' | 'Machinery & Equipment' | 'Farm Inputs' | 'Fodder' | 'Medications';
  movement_type: StockMovementType;
  quantity: number;
  unit: string;
  date: string;
  batch_number?: string;
  reference_no?: string;
  from_location?: string;
  to_location?: string;
  handled_by?: string;
  notes?: string;
  created_at?: string;
}

export type SupplierCategory =
  | 'Feeds & Nutrition'
  | 'Farm Inputs & Seeds'
  | 'Veterinary & Medicine'
  | 'Machinery & Hardware'
  | 'General Supplies';

export interface SupplierRecord {
  id: string;
  name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  location?: string;
  category: SupplierCategory;
  payment_terms?: string;
  tax_pin?: string;
  rating?: number;
  status: 'Active' | 'Inactive' | 'Preferred';
  notes?: string;
  created_at?: string;
}

export type SupplyItemType = 'feed' | 'farm_input';

export interface SupplyTransactionRecord {
  id: string;
  date: string;
  supplier_id?: string;
  supplier_name: string;
  supply_type: SupplyItemType;
  item_id?: string;
  item_name: string;
  is_new_item: boolean;
  quantity: number;
  unit: string;
  unit_cost?: number;
  total_cost?: number;
  invoice_number?: string;
  delivery_note?: string;
  batch_number?: string;
  expiry_date?: string;
  payment_status: 'Paid' | 'Pending' | 'Partial';
  storage_location?: string;
  received_by?: string;
  notes?: string;
  created_at?: string;
}

