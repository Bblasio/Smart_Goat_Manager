import React, { useState, useRef, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { useFarm } from '../context/FarmContext';
import { GoatRecord, BreedingRecord, HealthRecord, MilkRecord } from '../types';
import {
  FileSpreadsheet,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  X,
  FileText,
  Loader2,
  ArrowRight,
  Columns,
  Layers,
  Activity,
  Stethoscope,
  Milk,
  Check,
  SlidersHorizontal,
  Tag,
  PawPrint
} from 'lucide-react';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: 'goats' | 'breeding' | 'health' | 'milk' | 'all';
}

type ImportCategory = 'goats' | 'breeding' | 'health' | 'milk' | 'all';
type PreviewTab = 'goats' | 'breeding' | 'health' | 'milk' | 'mappings' | 'raw';

interface ColumnMapping {
  field: string;
  label: string;
  matchedCol: string | null;
  confidence: number;
  category: 'goat' | 'breeding' | 'health' | 'milk';
}

interface GoatRowWithMeta extends Omit<GoatRecord, 'id' | 'created_at'> {
  rawStatusText?: string;
}

interface FieldDefinition {
  field: string;
  label: string;
  category: 'goat' | 'breeding' | 'health' | 'milk';
  exactAliases: string[];
  subAliases?: string[];
}

const HERD_REGISTRY_COLUMNS = [
  { header: 'Tag Number', width: 15, wrapText: false },
  { header: 'Goat Name', width: 16, wrapText: false },
  { header: 'Breed', width: 14, wrapText: false },
  { header: 'Gender', width: 12, wrapText: false },
  { header: 'Herd Status', width: 14, wrapText: false },
  { header: 'Herd Group', width: 13, wrapText: false },
  { header: 'Seller / Breeder Name', width: 23, wrapText: false },
  { header: 'Buying Price', width: 15, wrapText: false },
  { header: 'Date of Birth', width: 15, wrapText: false },
  { header: 'Current Weight', width: 14, wrapText: true },
];

const BREEDING_TEMPLATE_COLUMNS = [
  { header: 'Doe Tag', width: 15, wrapText: false },
  { header: 'Buck Tag', width: 15, wrapText: false },
  { header: 'Breeding Date', width: 16, wrapText: false },
  { header: 'Expected Kidding', width: 18, wrapText: false },
  { header: 'Status', width: 16, wrapText: false },
  { header: 'Notes', width: 28, wrapText: false },
];

const HEALTH_TEMPLATE_COLUMNS = [
  { header: 'Goat Tag', width: 15, wrapText: false },
  { header: 'Checkup Date', width: 16, wrapText: false },
  { header: 'Condition', width: 22, wrapText: false },
  { header: 'Treatment', width: 24, wrapText: false },
  { header: 'Status', width: 16, wrapText: false },
  { header: 'Attending Vet', width: 20, wrapText: false },
];

const MILK_TEMPLATE_COLUMNS = [
  { header: 'Doe Tag', width: 15, wrapText: false },
  { header: 'Date', width: 15, wrapText: false },
  { header: 'Morning Yield (L)', width: 18, wrapText: false },
  { header: 'Evening Yield (L)', width: 18, wrapText: false },
  { header: 'Total Liters', width: 15, wrapText: false },
];

const cleanKey = (key: string): string => {
  return String(key || '')
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
};

const parseSpreadsheetDate = (val: any): string => {
  if (val === undefined || val === null) return '';

  if (typeof val === 'number' && Number.isFinite(val)) {
    // Preserve pure 4-digit year (e.g. Y.O.B = 2023)
    if (Number.isInteger(val) && val >= 1900 && val <= 2100) {
      return String(val);
    }
    if (val > 1000 && val < 100000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.round(val * 86400 * 1000);
      const jsDate = new Date(utcMs);
      if (!isNaN(jsDate.getTime())) {
        return jsDate.toISOString().split('T')[0];
      }
    }
    return String(val);
  }

  const str = String(val).trim();
  if (!str) return '';

  if (/^\d{4}$/.test(str)) {
    return str;
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY or MM/DD/YYYY (prefer DD/MM/YYYY unless middle > 12)
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    const yyyy = dmyMatch[3];
    if (p2 > 12 && p1 <= 12) {
      return `${yyyy}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
    }
    return `${yyyy}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
  }

  // Named month date like "12 Apr 2023" or "2023-04-12T00:00:00Z"
  if (str.includes('T') && /^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return str.split('T')[0];
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime()) && /[a-zA-Z]/.test(str)) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
};

const parseNumericCell = (val: any): number | undefined => {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : undefined;
  }
  const str = String(val).trim();
  if (!str) return undefined;
  const cleaned = str.replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
};

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_IMPORT_ROWS = 10000;

const sanitizeImportedCellValue = (val: any): any => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trimStart();
  if (trimmed.startsWith('=') || trimmed.startsWith('@') || trimmed.startsWith('\t') || trimmed.startsWith('\r')) {
    return trimmed.replace(/^[=@\t\r]+/, '');
  }
  return val;
};

const normalizeRowObject = (row: Record<string, any>): Record<string, any> => {
  const normalized: Record<string, any> = Object.create(null);
  Object.entries(row).forEach(([k, v]) => {
    const cleanHeader = String(k || '').replace(/^\uFEFF/, '').trim();
    if (!cleanHeader || DANGEROUS_OBJECT_KEYS.has(cleanHeader.toLowerCase())) return;
    Object.defineProperty(normalized, cleanHeader, {
      value: sanitizeImportedCellValue(v),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  });
  return normalized;
};

const isEmptyRow = (row: Record<string, any>): boolean => {
  return Object.values(row).every(v => v === undefined || v === null || String(v).trim() === '');
};

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  defaultCategory = 'goats',
}) => {
  const { importBatchRecords } = useFarm();

  const [category, setCategory] = useState<ImportCategory>(defaultCategory);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [previewTab, setPreviewTab] = useState<PreviewTab>(
    defaultCategory === 'all' ? 'goats' : defaultCategory
  );

  const [parsedData, setParsedData] = useState<{
    goats: GoatRowWithMeta[];
    breeding: Omit<BreedingRecord, 'id'>[];
    health: Omit<HealthRecord, 'id'>[];
    milk: Omit<MilkRecord, 'id'>[];
  }>({ goats: [], breeding: [], health: [], milk: [] });

  const [detectedMappings, setDetectedMappings] = useState<ColumnMapping[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    total: number;
    goats: number;
    breeding: number;
    health: number;
    milk: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && defaultCategory) {
      setCategory(defaultCategory);
      setPreviewTab(defaultCategory === 'all' ? 'goats' : defaultCategory);
    }
  }, [isOpen, defaultCategory]);

  const allDetectedColumns = useMemo(() => {
    if (!rawRows || rawRows.length === 0) return [];
    const colSet = new Set<string>();
    rawRows.slice(0, 100).forEach(row => {
      Object.keys(row).forEach(k => {
        const trimmed = String(k).trim();
        if (trimmed) colSet.add(trimmed);
      });
    });
    return Array.from(colSet);
  }, [rawRows]);

  if (!isOpen) return null;

  const getFieldDefinitions = (targetCategory: ImportCategory): FieldDefinition[] => {
    const goatFields: FieldDefinition[] = [
      {
        field: 'tag_number',
        label: 'Tag Number',
        category: 'goat',
        exactAliases: ['tagnumber', 'eartag', 'tagno', 'tag', 'goatid', 'goattag', 'animalid', 'doetag', 'tag#'],
        subAliases: ['tagnumber', 'eartag', 'goattag'],
      },
      {
        field: 'name',
        label: 'Goat Name',
        category: 'goat',
        exactAliases: ['goatname', 'name', 'animalname', 'nickname'],
        subAliases: ['goatname', 'animalname'],
      },
      {
        field: 'breed',
        label: 'Breed',
        category: 'goat',
        exactAliases: ['breed', 'breedtype', 'variety', 'genetics'],
        subAliases: ['breedtype'],
      },
      {
        field: 'gender',
        label: 'Gender',
        category: 'goat',
        exactAliases: ['gender', 'sex'],
      },
      {
        field: 'status',
        label: 'Herd Status',
        category: 'goat',
        exactAliases: ['herdstatus', 'status', 'goatstatus', 'animalstatus', 'reproductivestatus'],
        subAliases: ['herdstatus', 'goatstatus'],
      },
      {
        field: 'group',
        label: 'Herd Group',
        category: 'goat',
        exactAliases: ['herdgroup', 'group', 'grp', 'pengroup', 'pen', 'batch', 'subherd', 'lot'],
        subAliases: ['herdgroup', 'pengroup'],
      },
      {
        field: 'seller_name',
        label: 'Seller / Breeder Name',
        category: 'goat',
        exactAliases: ['sellerbreedername', 'sellername', 'breedername', 'seller', 'breeder', 'origin', 'source', 'vendor', 'supplier'],
        subAliases: ['seller', 'breeder', 'vendor', 'supplier'],
      },
      {
        field: 'purchase_price',
        label: 'Buying Price',
        category: 'goat',
        exactAliases: ['buyingprice', 'purchaseprice', 'price', 'cost', 'buyprice'],
        subAliases: ['buyingprice', 'purchaseprice'],
      },
      {
        field: 'dob',
        label: 'Date of Birth',
        category: 'goat',
        exactAliases: ['dateofbirth', 'dob', 'birthdate', 'born', 'yob'],
        subAliases: ['dateofbirth', 'birthdate'],
      },
      {
        field: 'weight_kg',
        label: 'Current Weight',
        category: 'goat',
        exactAliases: ['currentweight', 'weightkg', 'weight', 'liveweight', 'weightinkg'],
        subAliases: ['currentweight', 'liveweight', 'weightkg'],
      },
    ];

    const breedingFields: FieldDefinition[] = [
      {
        field: 'female_id',
        label: 'Doe Tag',
        category: 'breeding',
        exactAliases: ['doetag', 'femaleid', 'damtag', 'doe', 'dam', 'tagnumber', 'goatid', 'goattag', 'eartag', 'tag'],
        subAliases: ['doetag', 'femaleid', 'damtag'],
      },
      {
        field: 'male_id',
        label: 'Buck Tag',
        category: 'breeding',
        exactAliases: ['bucktag', 'sirebuck', 'sire', 'maleid', 'buckid', 'buck', 'siretag'],
        subAliases: ['bucktag', 'sirebuck', 'maleid', 'buckid'],
      },
      {
        field: 'mating_date',
        label: 'Breeding Date',
        category: 'breeding',
        exactAliases: ['breedingdate', 'matingdate', 'datebred', 'servicedate', 'serveddate', 'inseminationdate', 'dateserved', 'matedate'],
        subAliases: ['breedingdate', 'matingdate', 'datebred', 'servicedate'],
      },
      {
        field: 'expected_birth',
        label: 'Expected Kidding',
        category: 'breeding',
        exactAliases: ['expectedkidding', 'expectedbirth', 'expectedkiddingdate', 'duedate', 'deliverydate', 'kiddingdate', 'expecteddelivery', 'kiddingdue', 'birthdue'],
        subAliases: ['expectedkidding', 'expectedbirth', 'kiddingdue'],
      },
      {
        field: 'gestation_days',
        label: 'Gestation Days',
        category: 'breeding',
        exactAliases: ['gestationdays', 'gestationperiod', 'gestation'],
        subAliases: ['gestationdays'],
      },
      {
        field: 'breeding_status',
        label: 'Breeding Status',
        category: 'breeding',
        exactAliases: ['breedingstatus', 'conceptionstatus', 'status'],
      },
      {
        field: 'breeding_notes',
        label: 'Notes',
        category: 'breeding',
        exactAliases: ['breedingnotes', 'notes', 'remarks'],
      },
    ];

    const healthFields: FieldDefinition[] = [
      {
        field: 'health_goat_id',
        label: 'Goat Tag',
        category: 'health',
        exactAliases: ['goattag', 'goatid', 'tagnumber', 'eartag', 'tagno', 'tag', 'doetag', 'animalid'],
        subAliases: ['goattag', 'tagnumber', 'eartag'],
      },
      {
        field: 'health_date',
        label: 'Checkup Date',
        category: 'health',
        exactAliases: ['checkupdate', 'treatmentdate', 'healthdate', 'vacdate', 'date'],
        subAliases: ['checkupdate', 'treatmentdate', 'healthdate'],
      },
      {
        field: 'health_condition',
        label: 'Condition',
        category: 'health',
        exactAliases: ['condition', 'diagnosis', 'issue', 'sickness', 'illness', 'healthissue'],
        subAliases: ['condition', 'diagnosis'],
      },
      {
        field: 'health_treatment',
        label: 'Treatment',
        category: 'health',
        exactAliases: ['treatment', 'treatmentdrug', 'medication', 'therapy', 'vaccine', 'vaccination', 'dewormer', 'deworming', 'drench'],
        subAliases: ['treatment', 'medication', 'vaccine'],
      },
      {
        field: 'health_status',
        label: 'Health Status',
        category: 'health',
        exactAliases: ['healthstatus', 'status'],
      },
      {
        field: 'health_vet',
        label: 'Attending Vet',
        category: 'health',
        exactAliases: ['attendingvet', 'vet', 'vetname', 'veterinarian', 'doctor', 'officer', 'practitioner'],
        subAliases: ['attendingvet', 'veterinarian', 'vetname'],
      },
      {
        field: 'health_notes',
        label: 'Notes',
        category: 'health',
        exactAliases: ['healthnotes', 'notes', 'remarks'],
      },
    ];

    const milkFields: FieldDefinition[] = [
      {
        field: 'milk_goat_id',
        label: 'Doe Tag',
        category: 'milk',
        exactAliases: ['doetag', 'goattag', 'goatid', 'tagnumber', 'eartag', 'tagno', 'tag'],
        subAliases: ['doetag', 'goattag', 'tagnumber'],
      },
      {
        field: 'milk_date',
        label: 'Date',
        category: 'milk',
        exactAliases: ['milkdate', 'productiondate', 'date'],
        subAliases: ['milkdate', 'productiondate'],
      },
      {
        field: 'morning_liters',
        label: 'Morning Yield (L)',
        category: 'milk',
        exactAliases: ['morningyieldl', 'morningliters', 'morningyield', 'morningmilk', 'morning', 'am'],
        subAliases: ['morningyield', 'morningliters', 'morningmilk'],
      },
      {
        field: 'evening_liters',
        label: 'Evening Yield (L)',
        category: 'milk',
        exactAliases: ['eveningyieldl', 'eveningliters', 'eveningyield', 'eveningmilk', 'evening', 'pm'],
        subAliases: ['eveningyield', 'eveningliters', 'eveningmilk'],
      },
      {
        field: 'total_liters',
        label: 'Total Liters',
        category: 'milk',
        exactAliases: ['totalliters', 'totalyield', 'totalmilk', 'total'],
        subAliases: ['totalliters', 'totalyield'],
      },
    ];

    if (targetCategory === 'goats') return goatFields;
    if (targetCategory === 'breeding') return breedingFields;
    if (targetCategory === 'health') return healthFields;
    if (targetCategory === 'milk') return milkFields;
    return [...goatFields, ...breedingFields, ...healthFields, ...milkFields];
  };

  const inspectAndProcessRows = (rows: Record<string, any>[], targetCategory: ImportCategory = category) => {
    if (!rows || rows.length === 0) {
      setDetectedMappings([]);
      setParsedData({ goats: [], breeding: [], health: [], milk: [] });
      return;
    }

    const cols = Array.from(
      new Set(
        rows.slice(0, 100).flatMap(r => Object.keys(r).map(k => String(k).trim()).filter(Boolean))
      )
    );

    const fieldDefinitions = getFieldDefinitions(targetCategory);
    const claimedCols = new Set<string>();
    const matchResults = new Map<string, { col: string | null; confidence: number }>();

    // Pass 1: exact cleaned header matches (prioritized in field definition order)
    fieldDefinitions.forEach(f => {
      for (const alias of f.exactAliases) {
        const cleanAlias = cleanKey(alias);
        const exact = cols.find(c => !claimedCols.has(c) && cleanKey(c) === cleanAlias);
        if (exact) {
          claimedCols.add(exact);
          matchResults.set(f.field, { col: exact, confidence: 100 });
          return;
        }
      }
    });

    // Pass 2: safe multi-word substring matches only on unclaimed columns
    fieldDefinitions.forEach(f => {
      if (matchResults.has(f.field)) return;
      const subs = f.subAliases || [];
      for (const alias of subs) {
        const cleanAlias = cleanKey(alias);
        if (!cleanAlias || cleanAlias.length < 4) continue;
        const sub = cols.find(c => {
          if (claimedCols.has(c)) return false;
          const ck = cleanKey(c);
          return ck.includes(cleanAlias) || cleanAlias.includes(ck);
        });
        if (sub) {
          claimedCols.add(sub);
          matchResults.set(f.field, { col: sub, confidence: 80 });
          return;
        }
      }
      matchResults.set(f.field, { col: null, confidence: 0 });
    });

    const computedMappings: ColumnMapping[] = fieldDefinitions.map(f => {
      const m = matchResults.get(f.field) || { col: null, confidence: 0 };
      return {
        field: f.field,
        label: f.label,
        matchedCol: m.col,
        confidence: m.confidence,
        category: f.category,
      };
    });

    setDetectedMappings(computedMappings);

    const colFor = (fieldName: string): string | null => {
      return computedMappings.find(m => m.field === fieldName)?.matchedCol || null;
    };

    const getVal = (row: Record<string, any>, fieldName: string) => {
      const col = colFor(fieldName);
      if (col && row[col] !== undefined && row[col] !== null) {
        return row[col];
      }
      return undefined;
    };

    const mappedGoats: GoatRowWithMeta[] = [];
    const mappedBreeding: Omit<BreedingRecord, 'id'>[] = [];
    const mappedHealth: Omit<HealthRecord, 'id'>[] = [];
    const mappedMilk: Omit<MilkRecord, 'id'>[] = [];

    const parseGoatGender = (raw: any): GoatRecord['gender'] => {
      const s = String(raw ?? '').trim().toLowerCase();
      if (!s) return '' as any;
      if (
        s === 'm' ||
        s === 'male' ||
        s.includes('buck') ||
        s.includes('billy') ||
        s.includes('ram') ||
        s.includes('sire')
      ) {
        return 'Male';
      }
      if (
        s === 'f' ||
        s === 'female' ||
        s.includes('doe') ||
        s.includes('nanny') ||
        s.includes('dam')
      ) {
        return 'Female';
      }
      return String(raw).trim() as any;
    };

    const parseGoatStatus = (raw: any): GoatRecord['status'] | undefined => {
      const s = String(raw ?? '').trim();
      if (!s) return undefined;
      const lower = s.toLowerCase();
      if (
        lower.includes('pregnant') ||
        lower.includes('in-kid') ||
        lower.includes('in kid') ||
        lower.includes('expecting') ||
        lower.includes('gestat') ||
        lower.includes('gravid')
      ) {
        return 'Pregnant';
      }
      if (lower.includes('quarantine') || lower.includes('isolate')) return 'Quarantine';
      if (lower.includes('awaiting')) return 'Awaiting Vet';
      if (lower.includes('treatment') || lower === 'sick') return 'Under Treatment';
      if (lower.includes('observation')) return 'Observation';
      if (lower.includes('critical')) return 'Critical';
      if (lower.includes('sold')) return 'Sold';
      if (lower === 'dead' || lower.includes('deceased')) return 'Dead';
      if (lower.includes('cull')) return 'Culled';
      if (lower === 'active') return 'Active';
      return s as GoatRecord['status'];
    };

    const parseGoatGroup = (raw: any): string | undefined => {
      const s = String(raw ?? '').trim();
      if (!s) return undefined;
      const cleaned = s.replace(/^Group\s*/i, '').trim().toUpperCase();
      return cleaned || undefined;
    };

    rows.forEach(row => {
      // 1. HERD REGISTRY RECORDS
      if (targetCategory === 'goats' || targetCategory === 'all') {
        const rawTag = getVal(row, 'tag_number');
        const tag_number = String(rawTag ?? '').trim().replace(/^#+/, '');
        if (tag_number) {
          const nameVal = String(getVal(row, 'name') ?? '').trim();
          const breedVal = String(getVal(row, 'breed') ?? '').trim();
          const genderVal = parseGoatGender(getVal(row, 'gender'));
          const rawStatusCell = getVal(row, 'status');
          const rawStatusText = rawStatusCell !== undefined && rawStatusCell !== null ? String(rawStatusCell).trim() : '';
          const statusVal = parseGoatStatus(rawStatusCell);
          const groupVal = parseGoatGroup(getVal(row, 'group'));
          const sellerVal = String(getVal(row, 'seller_name') ?? '').trim();
          const priceVal = parseNumericCell(getVal(row, 'purchase_price'));
          const dobVal = parseSpreadsheetDate(getVal(row, 'dob'));
          const weightVal = parseNumericCell(getVal(row, 'weight_kg'));

          mappedGoats.push({
            tag_number,
            name: nameVal || undefined,
            breed: breedVal,
            gender: genderVal,
            dob: dobVal,
            weight_kg: weightVal !== undefined && weightVal > 0 ? weightVal : undefined,
            status: statusVal,
            group: groupVal,
            seller_name: sellerVal || undefined,
            purchase_price: priceVal,
            rawStatusText,
          });
        }
      }

      // 2. BREEDING RECORDS (only from actual columns in CSV)
      if (targetCategory === 'breeding' || targetCategory === 'all') {
        const rawFemale = targetCategory === 'breeding' ? getVal(row, 'female_id') : getVal(row, 'female_id') ?? getVal(row, 'tag_number');
        const female_id = String(rawFemale ?? '').trim().replace(/^#+/, '');
        const rawSire = String(getVal(row, 'male_id') ?? '').trim().replace(/^#+/, '');
        const rawMatingDate = parseSpreadsheetDate(getVal(row, 'mating_date'));
        const rawExpectedBirth = parseSpreadsheetDate(getVal(row, 'expected_birth'));
        const gestationNum = parseNumericCell(getVal(row, 'gestation_days'));
        const rawBreedingStatus = String(getVal(row, 'breeding_status') ?? '').trim();
        const rawBreedingNotes = String(getVal(row, 'breeding_notes') ?? '').trim();

        const hasExplicitBreedingData = Boolean(rawMatingDate || rawExpectedBirth || rawSire);

        if (female_id && (targetCategory === 'breeding' ? hasExplicitBreedingData || Boolean(rawBreedingStatus || rawBreedingNotes) : hasExplicitBreedingData)) {
          let bStatus: BreedingRecord['status'] | undefined;
          const lowerBStatus = rawBreedingStatus.toLowerCase();
          if (lowerBStatus.includes('deliver') || lowerBStatus.includes('kidded')) bStatus = 'Delivered';
          else if (lowerBStatus.includes('fail')) bStatus = 'Failed';
          else if (rawBreedingStatus) bStatus = 'Active';

          let conceptionStatus: BreedingRecord['conception_status'] | undefined;
          if (lowerBStatus.includes('confirm')) conceptionStatus = 'Confirmed';
          else if (lowerBStatus.includes('suspect')) conceptionStatus = 'Suspected';
          else if (lowerBStatus.includes('fail')) conceptionStatus = 'Failed';
          else if (lowerBStatus.includes('pend')) conceptionStatus = 'Pending';

          mappedBreeding.push({
            female_id,
            male_id: rawSire,
            mating_date: rawMatingDate,
            expected_birth: rawExpectedBirth,
            ...(gestationNum !== undefined ? { gestation_days: gestationNum } : {}),
            ...(bStatus ? { status: bStatus } : {}),
            ...(conceptionStatus ? { conception_status: conceptionStatus } : {}),
            ...(rawBreedingNotes ? { notes: rawBreedingNotes } : {}),
          });
        }
      }

      // 3. HEALTH RECORDS (only from actual columns in CSV)
      if (targetCategory === 'health' || targetCategory === 'all') {
        const rawHealthTag = targetCategory === 'health' ? getVal(row, 'health_goat_id') : getVal(row, 'health_goat_id') ?? getVal(row, 'tag_number');
        const goat_id = String(rawHealthTag ?? '').trim().replace(/^#+/, '');
        const condition = String(getVal(row, 'health_condition') ?? '').trim();
        const treatment = String(getVal(row, 'health_treatment') ?? '').trim();
        const checkup_date = parseSpreadsheetDate(getVal(row, 'health_date'));
        const vet_name = String(getVal(row, 'health_vet') ?? '').trim();
        const rawHealthStatus = String(getVal(row, 'health_status') ?? '').trim();
        const healthNotes = String(getVal(row, 'health_notes') ?? '').trim();

        const hasHealthData = Boolean(condition || treatment || (targetCategory === 'health' && (checkup_date || vet_name || rawHealthStatus || healthNotes)));

        if (goat_id && hasHealthData) {
          let checkup_type: HealthRecord['checkup_type'] | undefined;
          const combined = `${condition} ${treatment}`.toLowerCase();
          if (combined.includes('vaccin') || combined.includes('cd/t') || combined.includes('ppr')) {
            checkup_type = 'Vaccination';
          } else if (combined.includes('deworm') || combined.includes('drench') || combined.includes('albendazole')) {
            checkup_type = 'Deworming';
          } else if (combined.includes('pregnan') || combined.includes('ultrasound')) {
            checkup_type = 'Pregnancy Check';
          } else if (condition || treatment) {
            checkup_type = 'Routine';
          }

          let mappedHStatus: HealthRecord['status'] | undefined;
          if (rawHealthStatus) {
            const lowerHS = rawHealthStatus.toLowerCase();
            if (lowerHS.includes('treatment')) mappedHStatus = 'Under Treatment';
            else if (lowerHS.includes('critical')) mappedHStatus = 'Critical';
            else if (lowerHS.includes('observ')) mappedHStatus = 'Observation';
            else if (lowerHS.includes('recover')) mappedHStatus = 'Recovered';
            else if (lowerHS.includes('deceas') || lowerHS.includes('dead')) mappedHStatus = 'Deceased';
            else if (lowerHS.includes('cull')) mappedHStatus = 'Culled';
            else if (lowerHS.includes('health')) mappedHStatus = 'Healthy';
            else mappedHStatus = rawHealthStatus as HealthRecord['status'];
          }

          mappedHealth.push({
            goat_id,
            condition,
            treatment,
            checkup_date,
            ...(checkup_type ? { checkup_type } : {}),
            ...(mappedHStatus ? { status: mappedHStatus } : {}),
            ...(vet_name ? { vet_name } : {}),
            ...(healthNotes ? { notes: healthNotes } : {}),
          });
        }
      }

      // 4. MILK RECORDS (only from actual columns in CSV)
      if (targetCategory === 'milk' || targetCategory === 'all') {
        const rawMilkTag = targetCategory === 'milk' ? getVal(row, 'milk_goat_id') : getVal(row, 'milk_goat_id') ?? getVal(row, 'tag_number');
        const goat_id = String(rawMilkTag ?? '').trim().replace(/^#+/, '');
        const morningNum = parseNumericCell(getVal(row, 'morning_liters'));
        const eveningNum = parseNumericCell(getVal(row, 'evening_liters'));
        const explicitTotal = parseNumericCell(getVal(row, 'total_liters'));
        const milkDate = parseSpreadsheetDate(getVal(row, 'milk_date'));

        const hasMilkValues = morningNum !== undefined || eveningNum !== undefined || explicitTotal !== undefined;
        if (goat_id && hasMilkValues) {
          const morning_liters = morningNum ?? 0;
          const evening_liters = eveningNum ?? 0;
          const total_liters = explicitTotal !== undefined
            ? explicitTotal
            : Number((morning_liters + evening_liters).toFixed(2));

          mappedMilk.push({
            goat_id,
            date: milkDate,
            morning_liters,
            evening_liters,
            total_liters,
          });
        }
      }
    });

    setParsedData({
      goats: mappedGoats,
      breeding: mappedBreeding,
      health: mappedHealth,
      milk: mappedMilk,
    });

    if (targetCategory !== 'all') {
      setPreviewTab(targetCategory);
    } else {
      if (mappedGoats.length > 0) setPreviewTab('goats');
      else if (mappedBreeding.length > 0) setPreviewTab('breeding');
      else if (mappedHealth.length > 0) setPreviewTab('health');
      else if (mappedMilk.length > 0) setPreviewTab('milk');
    }
  };

  const readWorkbookFromBuffer = (file: File, buffer: ArrayBuffer): XLSX.WorkBook => {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.csv')) {
      const text = new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, '');
      return XLSX.read(text, { type: 'string', raw: true });
    }
    return XLSX.read(buffer, { type: 'array' });
  };

  const extractCleanRows = (sheet: XLSX.WorkSheet): Record<string, any>[] => {
    const raw: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    return raw.slice(0, MAX_IMPORT_ROWS).map(normalizeRowObject).filter(r => !isEmptyRow(r));
  };

  const processWorkbook = (file: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const workbook = readWorkbookFromBuffer(file, buffer);

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          setErrorMsg('The uploaded file contains no sheets.');
          setIsProcessing(false);
          return;
        }

        setSheetNames(workbook.SheetNames);
        const firstSheetName = workbook.SheetNames[0];
        setActiveSheet(firstSheetName);

        const sheet = workbook.Sheets[firstSheetName];
        const rows = extractCleanRows(sheet);

        if (rows.length === 0) {
          setErrorMsg(`No data rows found in "${firstSheetName}".`);
          setRawRows([]);
          setParsedData({ goats: [], breeding: [], health: [], milk: [] });
          setIsProcessing(false);
          return;
        }

        setRawRows(rows);
        inspectAndProcessRows(rows, category);
        setIsProcessing(false);
      } catch (err) {
        console.error('Error parsing spreadsheet file:', err);
        setErrorMsg('Failed to parse file. Please upload a valid .csv, .xlsx, or .xls file.');
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setErrorMsg('Failed to read the file.');
      setIsProcessing(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndProcess(files[0]);
    }
  };

  const validateAndProcess = (file: File) => {
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValid) {
      setErrorMsg('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg('File size exceeds 20MB limit.');
      return;
    }

    setSelectedFile(file);
    processWorkbook(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndProcess(e.dataTransfer.files[0]);
    }
  };

  const handleSheetSelect = (sheetName: string) => {
    if (!selectedFile) return;
    setActiveSheet(sheetName);
    setIsProcessing(true);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const workbook = readWorkbookFromBuffer(selectedFile, buffer);
        const sheet = workbook.Sheets[sheetName];
        const rows = extractCleanRows(sheet);
        if (rows.length === 0) {
          setErrorMsg(`No data rows found in "${sheetName}".`);
        }
        setRawRows(rows);
        inspectAndProcessRows(rows, category);
        setIsProcessing(false);
      } catch {
        setErrorMsg(`Unable to load sheet "${sheetName}".`);
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const getTemplateSpec = () => {
    if (category === 'milk') {
      return {
        sheetName: 'Milk Yield',
        baseFilename: 'Lula_Farm_Milk_Yield_Template',
        columns: MILK_TEMPLATE_COLUMNS,
      };
    }
    if (category === 'breeding') {
      return {
        sheetName: 'Breeding Schedule',
        baseFilename: 'Lula_Farm_Breeding_Template',
        columns: BREEDING_TEMPLATE_COLUMNS,
      };
    }
    if (category === 'health') {
      return {
        sheetName: 'Health Ledger',
        baseFilename: 'Lula_Farm_Health_Template',
        columns: HEALTH_TEMPLATE_COLUMNS,
      };
    }
    return {
      sheetName: 'Herd Registry',
      baseFilename: 'Lula_Farm_Herd_Registry_Template',
      columns: HERD_REGISTRY_COLUMNS,
    };
  };

  // Download styled Excel Template (headers ONLY, zero prepopulated rows)
  const handleDownloadExcelTemplate = async () => {
    const spec = getTemplateSpec();
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(spec.sheetName, {
      views: [{ showGridLines: true }],
    });

    const headerRow = worksheet.getRow(1);
    headerRow.height = 30;

    spec.columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0D5B3E' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: col.wrapText,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF09422D' } },
        left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        bottom: { style: 'thin', color: { argb: 'FF09422D' } },
        right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };
      worksheet.getColumn(idx + 1).width = col.width;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${spec.baseFilename}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download CSV Template (headers ONLY, zero prepopulated rows)
  const handleDownloadCsvTemplate = () => {
    const spec = getTemplateSpec();
    const headerLine = spec.columns
      .map(c => `"${c.header.replace(/"/g, '""')}"`)
      .join(',');
    const csvContent = '\uFEFF' + headerLine + '\r\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${spec.baseFilename}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = async () => {
    setIsImporting(true);
    setErrorMsg(null);
    try {
      const cleanGoats: Omit<GoatRecord, 'id' | 'created_at'>[] = parsedData.goats.map(g => {
        const record: Omit<GoatRecord, 'id' | 'created_at'> = {
          tag_number: g.tag_number,
          breed: g.breed,
          gender: g.gender,
          dob: g.dob,
        };
        if (g.name) record.name = g.name;
        if (g.weight_kg !== undefined) record.weight_kg = g.weight_kg;
        if (g.status) record.status = g.status;
        if (g.group) record.group = g.group;
        if (g.seller_name) record.seller_name = g.seller_name;
        if (g.purchase_price !== undefined) record.purchase_price = g.purchase_price;
        return record;
      });

      const payload = {
        goats: cleanGoats.length > 0 ? cleanGoats : undefined,
        breeding: parsedData.breeding.length > 0 ? parsedData.breeding : undefined,
        health: parsedData.health.length > 0 ? parsedData.health : undefined,
        milk: parsedData.milk.length > 0 ? parsedData.milk : undefined,
      };

      const result = await importBatchRecords(payload);

      setImportSummary({
        total: result.totalImported,
        goats: cleanGoats.length,
        breeding: parsedData.breeding.length,
        health: parsedData.health.length,
        milk: parsedData.milk.length,
      });
    } catch (err: any) {
      console.error('Batch import failed:', err);
      setErrorMsg('Error importing records: ' + (err.message || 'Unknown error'));
    } finally {
      setIsImporting(false);
    }
  };

  const totalRecordsToImport =
    parsedData.goats.length +
    parsedData.breeding.length +
    parsedData.health.length +
    parsedData.milk.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#131F1A] rounded-2xl shadow-xl border border-white dark:border-stone-800 overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white dark:border-stone-800 bg-emerald-50/75 dark:bg-[#0D1A15]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-medium text-stone-900 dark:text-white">
                Import CSV / Excel Records
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Success Banner */}
          {importSummary !== null && (
            <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 text-emerald-900 dark:text-emerald-100 space-y-3">
              <div className="flex items-center gap-2.5 font-medium text-base">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Imported {importSummary.total} records</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                <div className="p-2.5 bg-white/80 dark:bg-stone-900/80 rounded-xl border border-white dark:border-stone-800">
                  <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Herd Registry</span>
                  <strong className="text-sm text-stone-900 dark:text-white">{importSummary.goats}</strong>
                </div>
                <div className="p-2.5 bg-white/80 dark:bg-stone-900/80 rounded-xl border border-white dark:border-stone-800">
                  <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Breeding</span>
                  <strong className="text-sm text-[#0F6E56] dark:text-[#5DCAA5]">{importSummary.breeding}</strong>
                </div>
                <div className="p-2.5 bg-white/80 dark:bg-stone-900/80 rounded-xl border border-white dark:border-stone-800">
                  <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Health</span>
                  <strong className="text-sm text-amber-700 dark:text-amber-300">{importSummary.health}</strong>
                </div>
                <div className="p-2.5 bg-white/80 dark:bg-stone-900/80 rounded-xl border border-white dark:border-stone-800">
                  <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Milk Yield</span>
                  <strong className="text-sm text-emerald-700 dark:text-emerald-300">{importSummary.milk}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setRawRows([]);
                    setParsedData({ goats: [], breeding: [], health: [], milk: [] });
                    setDetectedMappings([]);
                    setImportSummary(null);
                  }}
                  className="px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  Upload Another File
                </button>
              </div>
            </div>
          )}

          {/* Record Category Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
              Record Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { id: 'goats', label: 'Herd Registry', icon: Tag },
                { id: 'breeding', label: 'Breeding', icon: PawPrint },
                { id: 'health', label: 'Health', icon: Stethoscope },
                { id: 'milk', label: 'Milk Yield', icon: Milk },
                { id: 'all', label: 'Master Sheet', icon: Layers },
              ].map(cat => {
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      const nextCat = cat.id as ImportCategory;
                      setCategory(nextCat);
                      setPreviewTab(nextCat === 'all' ? 'goats' : nextCat);
                      if (rawRows.length > 0) {
                        inspectAndProcessRows(rawRows, nextCat);
                      }
                    }}
                    className={`p-2.5 rounded-xl text-left border transition-all flex items-center gap-2 ${
                      isSelected
                        ? 'border-white bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-stone-300 text-emerald-900 dark:text-emerald-200'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'}`} />
                    <span className="font-bold text-xs">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Template Download Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700">
            <div className="flex items-center gap-2.5">
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-bold text-stone-900 dark:text-white">
                {category === 'goats' || category === 'all'
                  ? 'Herd Registry Template'
                  : `${category.charAt(0).toUpperCase() + category.slice(1)} Template`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-600 rounded-xl text-xs font-semibold transition-colors shrink-0 shadow-xs"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadExcelTemplate}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-600 rounded-xl text-xs font-semibold transition-colors shrink-0 shadow-xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Download Excel (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* Drag & Drop File Zone */}
          <div>
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
                dragActive
                  ? 'border-white bg-emerald-50/60 dark:bg-emerald-950/40'
                  : 'border-stone-300 dark:border-stone-700 hover:border-stone-500 bg-stone-50/50 dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                    {selectedFile ? selectedFile.name : 'Select or drop .csv, .xlsx, or .xls file'}
                  </span>
                </div>
                {selectedFile && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 text-xs font-semibold">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{(selectedFile.size / 1024).toFixed(1)} KB</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Error Notice */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Multiple Sheets Selector */}
          {sheetNames.length > 1 && (
            <div className="flex items-center gap-2 p-3 bg-stone-100 dark:bg-stone-800 rounded-xl">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 shrink-0">Sheet:</span>
              <div className="flex flex-wrap gap-1.5">
                {sheetNames.map(name => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleSheetSelect(name)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      activeSheet === name
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white dark:bg-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-600 border border-stone-300 dark:border-stone-600'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {isProcessing && (
            <div className="py-8 flex flex-col items-center justify-center text-stone-500 dark:text-stone-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-semibold">Reading file...</span>
            </div>
          )}

          {/* Data Preview */}
          {!isProcessing && rawRows.length > 0 && (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs">
                <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-white">
                  <FileSpreadsheet className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />
                  <span>{allDetectedColumns.length} Columns &bull; {rawRows.length} Rows</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-medium">
                  {(category === 'goats' || category === 'all') && (
                    <span className="text-stone-700 dark:text-stone-300">Herd: {parsedData.goats.length}</span>
                  )}
                  {(category === 'breeding' || (category === 'all' && parsedData.breeding.length > 0)) && (
                    <span className="text-[#0F6E56] dark:text-[#5DCAA5]">Breeding: {parsedData.breeding.length}</span>
                  )}
                  {(category === 'health' || (category === 'all' && parsedData.health.length > 0)) && (
                    <span className="text-amber-700 dark:text-amber-300">Health: {parsedData.health.length}</span>
                  )}
                  {(category === 'milk' || (category === 'all' && parsedData.milk.length > 0)) && (
                    <span className="text-teal-700 dark:text-teal-300">Milk: {parsedData.milk.length}</span>
                  )}
                </div>
              </div>

              {/* View Selector Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
                <div className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl">
                  {(category === 'goats' || parsedData.goats.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('goats')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                        previewTab === 'goats'
                          ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
                      }`}
                    >
                      <span>Herd Registry ({parsedData.goats.length})</span>
                    </button>
                  )}

                  {(category === 'breeding' || parsedData.breeding.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('breeding')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                        previewTab === 'breeding'
                          ? 'bg-[#0F6E56] text-white shadow-xs'
                          : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-700'
                      }`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Breeding ({parsedData.breeding.length})</span>
                    </button>
                  )}

                  {(category === 'health' || parsedData.health.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('health')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        previewTab === 'health'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-amber-700 dark:text-amber-300 hover:bg-amber-100/50'
                      }`}
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>Health ({parsedData.health.length})</span>
                    </button>
                  )}

                  {(category === 'milk' || parsedData.milk.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setPreviewTab('milk')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        previewTab === 'milk'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-700'
                      }`}
                    >
                      <Milk className="w-3.5 h-3.5" />
                      <span>Milk ({parsedData.milk.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewTab('mappings')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      previewTab === 'mappings'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Mappings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewTab('raw')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      previewTab === 'raw'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
                    }`}
                  >
                    <Columns className="w-3.5 h-3.5 text-stone-500" />
                    <span>Raw ({allDetectedColumns.length})</span>
                  </button>
                </div>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  Showing {Math.min(rawRows.length, 10)} of {rawRows.length} rows
                </span>
              </div>

              {/* TAB 1: Herd Registry Preview */}
              {previewTab === 'goats' && (
                <div className="border border-white dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-[#131F1A] shadow-xs">
                  <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                    {parsedData.goats.slice(0, 10).map((g, i) => (
                      <div key={i} className="p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            {g.tag_number} {g.name ? `· ${g.name}` : ''}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                            {g.status || '—'}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-600 dark:text-stone-400">
                          {g.breed || '—'} · {g.gender || '—'} · Group {g.group || '—'} · {g.weight_kg !== undefined ? `${g.weight_kg} kg` : '—'}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">
                          DOB: {g.dob || '—'} · Seller: {g.seller_name || '—'} · Price: {g.purchase_price !== undefined ? g.purchase_price : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-auto max-h-64">
                    <table className="w-full text-left text-xs whitespace-nowrap record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0D5B3E] text-white uppercase font-mono text-[10px] font-bold tracking-wider-[#09422D]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Tag Number</th>
                          <th className="px-3 py-2 text-white font-bold">Goat Name</th>
                          <th className="px-3 py-2 text-white font-bold">Breed</th>
                          <th className="px-3 py-2 text-white font-bold">Gender</th>
                          <th className="px-3 py-2 text-white font-bold">Herd Status</th>
                          <th className="px-3 py-2 text-white font-bold">Herd Group</th>
                          <th className="px-3 py-2 text-white font-bold">Seller / Breeder Name</th>
                          <th className="px-3 py-2 text-white font-bold">Buying Price</th>
                          <th className="px-3 py-2 text-white font-bold">Date of Birth</th>
                          <th className="px-3 py-2 text-white font-bold">Current Weight</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                        {parsedData.goats.slice(0, 10).map((g, i) => (
                          <tr key={i} className={`${i % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-50 dark:hover:bg-stone-800/50`}>
                            <td className="px-3 py-2 font-mono font-medium text-black dark:text-white">
                              {g.tag_number}
                            </td>
                            <td className="px-3 py-2 font-medium">{g.name || '—'}</td>
                            <td className="px-3 py-2">{g.breed || '—'}</td>
                            <td className="px-3 py-2">{g.gender || '—'}</td>
                            <td className="px-3 py-2">{g.status || '—'}</td>
                            <td className="px-3 py-2">{g.group || '—'}</td>
                            <td className="px-3 py-2">{g.seller_name || '—'}</td>
                            <td className="px-3 py-2 font-mono">{g.purchase_price !== undefined ? g.purchase_price : '—'}</td>
                            <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{g.dob || '—'}</td>
                            <td className="px-3 py-2 font-mono">{g.weight_kg !== undefined ? `${g.weight_kg} kg` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: Breeding Preview */}
              {previewTab === 'breeding' && (
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-stone-850 shadow-xs">
                  <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                    {parsedData.breeding.slice(0, 10).map((b, i) => (
                      <div key={i} className="p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#0F6E56] dark:text-[#5DCAA5]">
                            {b.female_id} {b.male_id ? `× ${b.male_id}` : ''}
                          </span>
                          <span className="font-bold text-amber-600 dark:text-amber-400 font-mono">
                            {b.expected_birth || '—'}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Date: {b.mating_date || '—'} {b.notes ? `· ${b.notes}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-auto max-h-64">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0D5B3E] text-white uppercase font-mono text-[10px] font-bold tracking-wider-[#09422D]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Doe Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Buck Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Breeding Date</th>
                          <th className="px-3 py-2 text-white font-bold">Expected Kidding</th>
                          <th className="px-3 py-2 text-white font-bold">Status</th>
                          <th className="px-3 py-2 text-white font-bold">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                        {parsedData.breeding.slice(0, 10).map((b, i) => (
                          <tr key={i} className={`${i % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'}`}>
                            <td className="px-3 py-2 font-mono font-medium text-black dark:text-white">
                              {b.female_id}
                            </td>
                            <td className="px-3 py-2 font-mono">{b.male_id || '—'}</td>
                            <td className="px-3 py-2">{b.mating_date || '—'}</td>
                            <td className="px-3 py-2">{b.expected_birth || '—'}</td>
                            <td className="px-3 py-2">{b.conception_status || b.status || '—'}</td>
                            <td className="px-3 py-2 text-stone-500 dark:text-stone-400 text-[11px]">
                              {b.notes || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: Health Preview */}
              {previewTab === 'health' && (
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-stone-850 shadow-xs">
                  <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                    {parsedData.health.slice(0, 10).map((h, i) => (
                      <div key={i} className="p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-amber-700 dark:text-amber-300">{h.goat_id}</span>
                          <span className="font-mono text-stone-500">{h.checkup_date || '—'}</span>
                        </div>
                        <div className="font-semibold text-stone-900 dark:text-white">{h.condition || '—'}</div>
                        <div className="text-[11px] text-stone-500">
                          {h.treatment || '—'} {h.vet_name ? `· ${h.vet_name}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-auto max-h-64">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0D5B3E] text-white uppercase font-mono text-[10px] font-bold tracking-wider-[#09422D]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Goat Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Checkup Date</th>
                          <th className="px-3 py-2 text-white font-bold">Condition</th>
                          <th className="px-3 py-2 text-white font-bold">Treatment</th>
                          <th className="px-3 py-2 text-white font-bold">Status</th>
                          <th className="px-3 py-2 text-white font-bold">Attending Vet</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                        {parsedData.health.slice(0, 10).map((h, i) => (
                          <tr key={i} className={`${i % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'}`}>
                            <td className="px-3 py-2 font-mono font-bold text-amber-700 dark:text-amber-300">
                              {h.goat_id}
                            </td>
                            <td className="px-3 py-2">{h.checkup_date || '—'}</td>
                            <td className="px-3 py-2 font-medium">{h.condition || '—'}</td>
                            <td className="px-3 py-2">{h.treatment || '—'}</td>
                            <td className="px-3 py-2">{h.status || '—'}</td>
                            <td className="px-3 py-2 text-stone-500 dark:text-stone-400">
                              {h.vet_name || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: Milk Yield Preview */}
              {previewTab === 'milk' && (
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-stone-850 shadow-xs">
                  <div className="hidden md:block overflow-auto max-h-64">
                    <table className="w-full text-left text-xs record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0D5B3E] text-white uppercase font-mono text-[10px] font-bold tracking-wider-[#09422D]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold">Doe Tag</th>
                          <th className="px-3 py-2 text-white font-bold">Date</th>
                          <th className="px-3 py-2 text-white font-bold">Morning (L)</th>
                          <th className="px-3 py-2 text-white font-bold">Evening (L)</th>
                          <th className="px-3 py-2 text-white font-bold">Total (L)</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                        {parsedData.milk.slice(0, 10).map((m, i) => (
                          <tr key={i} className={`${i % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'}`}>
                            <td className="px-3 py-2 font-mono font-bold text-black dark:text-white">{m.goat_id}</td>
                            <td className="px-3 py-2">{m.date || '—'}</td>
                            <td className="px-3 py-2 font-mono">{m.morning_liters}</td>
                            <td className="px-3 py-2 font-mono">{m.evening_liters}</td>
                            <td className="px-3 py-2 font-mono font-bold">{m.total_liters}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                    {parsedData.milk.slice(0, 10).map((m, i) => (
                      <div key={i} className="p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-teal-700 dark:text-teal-300">{m.goat_id}</span>
                          <span className="font-mono font-bold">{m.total_liters} L</span>
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {m.date || '—'} · AM: {m.morning_liters} L · PM: {m.evening_liters} L
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: Column Mappings */}
              {previewTab === 'mappings' && (
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-stone-850 shadow-xs p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detectedMappings.map((mapItem, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                          mapItem.matchedCol
                            ? 'bg-stone-50 dark:bg-stone-800/80 border-white dark:border-stone-800'
                            : 'bg-stone-50/40 dark:bg-stone-900/40 border-stone-200 dark:border-stone-800 opacity-60'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-stone-900 dark:text-white">
                            {mapItem.label}
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 font-mono">
                            {mapItem.field}
                          </div>
                        </div>

                        <div className="text-right">
                          {mapItem.matchedCol ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                              <Check className="w-3 h-3" />
                              {mapItem.matchedCol}
                            </span>
                          ) : (
                            <span className="text-[11px] text-stone-400 italic">
                              Not in file
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 6: Raw File Columns View */}
              {previewTab === 'raw' && (
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white dark:bg-stone-850 shadow-xs">
                  <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                    {rawRows.slice(0, 10).map((row, rowIdx) => (
                      <div key={rowIdx} className="p-3 space-y-1 text-xs">
                        <div className="font-bold text-stone-500 text-[11px]">Row #{rowIdx + 1}</div>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                          {allDetectedColumns.slice(0, 6).map((col, colIdx) => (
                            <div key={colIdx} className="truncate">
                              <span className="text-[10px] text-stone-400">{col}: </span>
                              <span className="font-mono text-stone-800 dark:text-stone-200">
                                {row[col] !== undefined && row[col] !== null && String(row[col]).trim() !== '' ? String(row[col]) : '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-auto max-h-64">
                    <table className="w-full text-left text-xs whitespace-nowrap record-table-grid">
                      <thead className="sticky top-0 z-20 select-none bg-[#0D5B3E] text-white uppercase font-mono text-[10px] font-bold tracking-wider-[#09422D]">
                        <tr>
                          <th className="px-3 py-2 text-white font-bold w-10 text-center">#</th>
                          {allDetectedColumns.map((col, idx) => (
                            <th key={idx} className="px-3 py-2 font-bold text-white">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-[#131F1A] divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200 font-mono text-xs">
                        {rawRows.slice(0, 10).map((row, rowIdx) => (
                          <tr key={rowIdx} className={`${rowIdx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}>
                            <td className="px-3 py-2 text-stone-500 text-center font-sans text-[11px]">
                              {rowIdx + 1}
                            </td>
                            {allDetectedColumns.map((col, colIdx) => (
                              <td
                                key={colIdx}
                                className="px-3 py-2"
                              >
                                {row[col] !== undefined && row[col] !== null && String(row[col]).trim() !== '' ? (
                                  <span>{String(row[col])}</span>
                                ) : (
                                  <span className="text-stone-300 dark:text-stone-600 italic">—</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 border-t border-white dark:border-stone-800 bg-emerald-50/75 dark:bg-[#0D1A15] gap-3">
          <div className="text-xs text-stone-500 dark:text-stone-400">
            {totalRecordsToImport > 0 ? (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {totalRecordsToImport} records ready
              </span>
            ) : (
              <span>Upload a CSV or Excel file</span>
            )}
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="px-4 py-2 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              id="btn-confirm-excel-import"
              onClick={handleImportSubmit}
              disabled={totalRecordsToImport === 0 || isImporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors shadow-xs disabled:opacity-50"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importing...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Records ({totalRecordsToImport})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
