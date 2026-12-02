import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {
  GoatRecord,
  BreedingRecord,
  HealthRecord,
  MilkRecord,
  SaleRecord,
  WorkerRecord,
  ExpenseRecord,
  KidGrowthRecord,
  FeedRecord,
  MedicationRecord,
  MortalityRecord,
} from '../types';

/**
 * Neutralizes spreadsheet formula injection (CSV/XLSX macro injection) on user-supplied strings.
 * Prefixes values starting with '=', '@', '\t', '\r', or non-numeric '+'/'-' with a single quote.
 */
export const sanitizeSpreadsheetCell = <T>(val: T): T | string => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trimStart();
  if (!trimmed) return val;
  const first = trimmed[0];
  if (first === '=' || first === '@' || first === '\t' || first === '\r') {
    return `'${val}`;
  }
  if ((first === '+' || first === '-') && !/^[+-]?\d[\d\s,.:/-]*$/.test(trimmed)) {
    return `'${val}`;
  }
  return val;
};

/**
 * Resolves clean ear tag without leading hash
 */
export const resolveGoatTag = (g: GoatRecord): string => {
  if (!g.tag_number) return '—';
  return g.tag_number.replace(/^#+/, '').trim();
};

/**
 * Resolves clean group code (e.g. 'A', 'B', 'C', 'D' or '—')
 */
export const resolveGoatGroup = (g: GoatRecord): string => {
  if (!g.group) return '—';
  const clean = String(g.group).replace(/^Group\s*/i, '').trim().toUpperCase();
  return clean || '—';
};

/**
 * Resolves goat breed (defaults to Galla)
 */
export const resolveGoatBreed = (g: GoatRecord): string => {
  return g.breed || 'Galla';
};

/**
 * Resolves goat gender
 */
export const resolveGoatGender = (g: GoatRecord): 'Female' | 'Male' | string => {
  return g.gender || 'Female';
};

/**
 * Resolves goat herd status matching screenshot categories:
 * Active, Awaiting vet, Quarantine, etc.
 */
export const resolveGoatStatus = (g: GoatRecord): string => {
  if (g.awaiting_vet_confirmation || (g.status || '').toLowerCase().includes('awaiting')) {
    return 'Awaiting vet';
  }
  const raw = (g.status || 'Active').trim();
  const lower = raw.toLowerCase();
  if (lower === 'quarantine') return 'Quarantine';
  if (lower === 'active') return 'Active';
  if (lower === 'observation') return 'Observation';
  if (lower.includes('treatment') || lower === 'sick') return 'Treatment';
  if (lower === 'pregnant') return 'Pregnant';
  if (lower === 'dead' || lower === 'deceased') return 'Deceased';
  if (lower === 'sold') return 'Sold';
  return raw;
};

/**
 * Resolves goat weight (string or blank if not recorded)
 */
export const resolveGoatWeight = (g: GoatRecord): string => {
  if (g.weight_kg !== undefined && g.weight_kg !== null && Number(g.weight_kg) > 0) {
    return String(g.weight_kg);
  }
  return '';
};

/**
 * Resolves Date of Birth (DOB) from goat record
 */
export const resolveGoatDOB = (g: GoatRecord): string => {
  if (g.dob) return g.dob;
  if ((g as any).yob) return String((g as any).yob);
  return '';
};

/**
 * Backward compatibility alias for resolveGoatDOB
 */
export const resolveGoatYOB = (g: GoatRecord): string => resolveGoatDOB(g);

/**
 * Resolves Origin (e.g. Zamil Farm, Born on farm, or —)
 */
export const resolveGoatOrigin = (g: GoatRecord): string => {
  if (g.seller_name && g.seller_name.trim()) return g.seller_name.trim();
  if ((g as any).origin && String((g as any).origin).trim()) return String((g as any).origin).trim();
  if ((g as any).source && String((g as any).source).trim()) return String((g as any).source).trim();
  if (g.dam_tag || g.sire_tag) return 'Born on farm';
  if (g.notes) {
    const match = g.notes.match(/(?:source|origin|from|bought from|vendor):\s*([^\n,.]+)/i);
    if (match) return match[1].trim();
  }
  return '—';
};

/**
 * Resolves goat purchase price (string or blank)
 */
export const resolveGoatPrice = (g: GoatRecord): string => {
  if (g.purchase_price !== undefined && g.purchase_price !== null && Number(g.purchase_price) > 0) {
    return String(g.purchase_price);
  }
  if ((g as any).price !== undefined && (g as any).price !== null && Number((g as any).price) > 0) {
    return String((g as any).price);
  }
  return '';
};

/**
 * Format date for spreadsheets (YYYY-MM-DD)
 */
const formatDate = (dateStr?: string): string => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toISOString().split('T')[0];
  } catch {
    return dateStr;
  }
};

/**
 * Download Herd Registry in native Excel (.xlsx) matching exact template from screenshot
 * (Forest green merged header, date, styled headers with filter arrows, colored group and status cells)
 */
export const downloadHerdRegistryExcel = async (
  goats: GoatRecord[],
  farmName: string = 'Lula Farm',
  exportDateStr?: string
): Promise<boolean> => {
  if (!goats || goats.length === 0) return false;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Herd Registry', {
    views: [{ showGridLines: true }],
  });

  const now = new Date();
  const dateFormatted =
    exportDateStr ||
    now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  // Row 1: Merged Title Header "Lula Farm — Herd Registry"
  worksheet.mergeCells('A1:J1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = `${farmName || 'Lula Farm'} — Herd Registry`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0E382C' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(1).height = 28;

  // Row 2: "Date: 31 Oct 2026"
  worksheet.mergeCells('A2:J2');
  const dateCell = worksheet.getCell('A2');
  dateCell.value = `Date: ${dateFormatted}`;
  dateCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F3D30' } };
  dateCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF0FDF4' },
  };
  dateCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(2).height = 20;

  // Row 3: Column Headers matching screenshot
  // "No", "Ear tag ▾", "Grp ▾", "Breed ▾", "Gender ▾", "Status ▾", "Weight", "Y.O.B", "Origin", "Price"
  const colConfigs = [
    { header: 'No', width: 7, align: 'center' },
    { header: 'Ear tag', width: 15, align: 'left' },
    { header: 'Grp', width: 9, align: 'center' },
    { header: 'Breed', width: 14, align: 'left' },
    { header: 'Gender', width: 13, align: 'left' },
    { header: 'Status', width: 18, align: 'left' },
    { header: 'Weight', width: 12, align: 'right' },
    { header: 'DOB', width: 13, align: 'center' },
    { header: 'Origin', width: 20, align: 'left' },
    { header: 'Price', width: 13, align: 'right' },
  ];

  const headerRow = worksheet.getRow(3);
  headerRow.height = 24;

  colConfigs.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0E382C' },
    };
    cell.alignment = { vertical: 'middle', horizontal: c.align as any };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0E382C' } },
      left: { style: 'thin', color: { argb: 'FF0E382C' } },
      bottom: { style: 'thin', color: { argb: 'FF0E382C' } },
      right: { style: 'thin', color: { argb: 'FF0E382C' } },
    };
  });

  // Native Excel auto-filter dropdowns on header row
  const lastRowIdx = 3 + Math.max(goats.length, 1);
  worksheet.autoFilter = `A3:J${lastRowIdx}`;

  // Thin grid lines matching screenshot
  const thinBorder: any = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // Rows 4+: Goat Data
  goats.forEach((g, idx) => {
    const rowNum = 4 + idx;
    const row = worksheet.getRow(rowNum);
    row.height = 21;

    const noVal = idx + 1;
    const tagVal = resolveGoatTag(g);
    const grpVal = resolveGoatGroup(g);
    const breedVal = resolveGoatBreed(g);
    const genderVal = resolveGoatGender(g);
    const statusVal = resolveGoatStatus(g);
    const weightVal = resolveGoatWeight(g);
    const dobVal = resolveGoatDOB(g);
    const originVal = resolveGoatOrigin(g);
    const priceVal = resolveGoatPrice(g);

    // Col A: No
    const cA = row.getCell(1);
    cA.value = noVal;
    cA.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
    cA.alignment = { vertical: 'middle', horizontal: 'center' };
    cA.border = thinBorder;

    // Col B: Ear tag
    const cB = row.getCell(2);
    cB.value = tagVal;
    cB.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cB.alignment = { vertical: 'middle', horizontal: 'left' };
    cB.border = thinBorder;

    // Col C: Grp (Soft purple fill for assigned groups)
    const cC = row.getCell(3);
    const hasGroup = grpVal && grpVal !== '—';
    cC.value = hasGroup ? grpVal : '';
    cC.alignment = { vertical: 'middle', horizontal: 'center' };
    cC.border = thinBorder;
    if (hasGroup) {
      cC.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD8B4FE' }, // Soft purple
      };
      cC.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF581C87' } };
    } else {
      cC.font = { name: 'Calibri', size: 10, color: { argb: 'FF94A3B8' } };
    }

    // Col D: Breed
    const cD = row.getCell(4);
    cD.value = breedVal;
    cD.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cD.alignment = { vertical: 'middle', horizontal: 'left' };
    cD.border = thinBorder;

    // Col E: Gender (Female / Male)
    const cE = row.getCell(5);
    cE.value = genderVal;
    cE.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: genderVal === 'Female' ? { argb: 'FFC026D3' } : { argb: 'FF2563EB' },
    };
    cE.alignment = { vertical: 'middle', horizontal: 'left' };
    cE.border = thinBorder;

    // Col F: Status (Color fills: Active = green, Awaiting vet = blue, Quarantine = yellow/amber)
    const cF = row.getCell(6);
    cF.value = statusVal;
    cF.alignment = { vertical: 'middle', horizontal: 'left' };
    cF.border = thinBorder;

    const stLower = statusVal.toLowerCase();
    if (stLower === 'active') {
      cF.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBBF7D0' } }; // Soft light green
      cF.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF166534' } };
    } else if (stLower.includes('awaiting') || stLower.includes('vet')) {
      cF.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBAE6FD' } }; // Soft light blue
      cF.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0369A1' } };
    } else if (stLower.includes('quarant')) {
      cF.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE68A' } }; // Soft yellow
      cF.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
    } else {
      cF.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      cF.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF475569' } };
    }

    // Col G: Weight
    const cG = row.getCell(7);
    cG.value = weightVal ? Number(weightVal) || weightVal : '';
    cG.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cG.alignment = { vertical: 'middle', horizontal: 'right' };
    cG.border = thinBorder;

    // Col H: DOB
    const cH = row.getCell(8);
    cH.value = dobVal || '';
    cH.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cH.alignment = { vertical: 'middle', horizontal: 'center' };
    cH.border = thinBorder;

    // Col I: Origin (Zamil Farm, Born on farm, or blank)
    const cI = row.getCell(9);
    cI.value = originVal !== '—' ? originVal : '';
    cI.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cI.alignment = { vertical: 'middle', horizontal: 'left' };
    cI.border = thinBorder;

    // Col J: Price
    const cJ = row.getCell(10);
    cJ.value = priceVal ? Number(priceVal) || priceVal : '';
    cJ.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cJ.alignment = { vertical: 'middle', horizontal: 'right' };
    cJ.border = thinBorder;
  });

  // Apply column widths
  colConfigs.forEach((c, idx) => {
    worksheet.getColumn(idx + 1).width = c.width;
  });

  // Write buffer and trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateSuffix = now.toISOString().split('T')[0];
  const filename = `Herd-Registry-${dateSuffix}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
};

/**
 * Download Herd Registry as CSV with matching 10 columns
 */
export const downloadHerdRegistryCSV = (
  goats: GoatRecord[],
  baseFilename: string = 'herd_registry'
) => {
  if (!goats || goats.length === 0) return false;

  const headers = ['NO', 'EAR TAG', 'GROUP', 'BREED', 'GENDER', 'STATUS', 'WEIGHT', 'DOB', 'ORIGIN', 'PRICE'];
  const rows = goats.map((g, idx) => [
    idx + 1,
    resolveGoatTag(g),
    resolveGoatGroup(g),
    resolveGoatBreed(g),
    resolveGoatGender(g),
    resolveGoatStatus(g),
    resolveGoatWeight(g),
    resolveGoatDOB(g),
    resolveGoatOrigin(g),
    resolveGoatPrice(g),
  ]);

  const csvLines = [
    headers.map(h => `"${h}"`).join(','),
    ...rows.map(row => row.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')),
  ];

  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateSuffix = new Date().toISOString().split('T')[0];
  link.download = `${baseFilename}-${dateSuffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

/**
 * Format date for Mortality Excel (e.g. "31-Oct-26") matching screenshot image_3712698f.png
 */
export const formatMortalityExcelDate = (dateStr?: string): string => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleDateString('en-GB', { month: 'short' });
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
};

/**
 * Resolves post-mortem observation notes for mortality export
 */
export const resolvePostMortemNotes = (m: any): string => {
  const raw = m.post_mortem_notes || m.death_notes || m.sighting_notes || '';
  if (!raw || raw === '—') return '—';
  if (raw.includes('\n')) return raw;
  if (raw.includes(';')) {
    return raw.split(';').map((s: string) => s.trim()).filter(Boolean).join('\n');
  }
  return raw;
};

/**
 * Download Mortality Registry in native Excel (.xlsx) matching exact template from screenshot (image_3712698f.png):
 * - Sheet name: "Mortality"
 * - Row 1: Merged title "Lula Farm — Mortality Registry" in forest green (#0E382C) with white bold text
 * - Row 2: Merged "Date: 31 Oct 2026" with light green fill (#F0FDF4) and dark green text (#0F3D30)
 * - Row 3: Forest green header row with 10 columns:
 *   No | Ear tag | Breed | Gender | Date | Cause | Age at death | Weight | Vet | Post-mortem notes
 * - Row 4+: Data rows with thin grid lines (#CBD5E1)
 *   - Cause cell styled with soft pink/coral fill (#FECDD3) and dark red bold text (#991B1B)
 *   - Post-mortem notes cell supports multi-line wrapped text
 *   - Excel autoFilter enabled on row 3
 */
export const downloadMortalityExcel = async (
  mortalities: Array<MortalityRecord | any>,
  farmName: string = 'Lula Farm',
  exportDateStr?: string
): Promise<boolean> => {
  if (!mortalities || mortalities.length === 0) return false;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Mortality', {
    views: [{ showGridLines: true }],
  });

  const now = new Date();
  const dateFormatted =
    exportDateStr ||
    now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  // Row 1: Merged Title Header "Lula Farm — Mortality Registry"
  worksheet.mergeCells('A1:J1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = `${farmName || 'Lula Farm'} — Mortality Registry`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0E382C' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(1).height = 28;

  // Row 2: "Date: 31 Oct 2026"
  worksheet.mergeCells('A2:J2');
  const dateCell = worksheet.getCell('A2');
  dateCell.value = `Date: ${dateFormatted}`;
  dateCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F3D30' } };
  dateCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF0FDF4' },
  };
  dateCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(2).height = 20;

  // Row 3: Column Headers matching screenshot image_3712698f.png
  // "No", "Ear tag", "Breed", "Gender", "Date", "Cause", "Age at death", "Weight", "Vet", "Post-mortem notes"
  const colConfigs = [
    { header: 'No', width: 7, align: 'center' },
    { header: 'Ear tag', width: 14, align: 'left' },
    { header: 'Breed', width: 14, align: 'left' },
    { header: 'Gender', width: 12, align: 'left' },
    { header: 'Date', width: 14, align: 'center' },
    { header: 'Cause', width: 22, align: 'left' },
    { header: 'Age at death', width: 16, align: 'left' },
    { header: 'Weight', width: 12, align: 'right' },
    { header: 'Vet', width: 14, align: 'left' },
    { header: 'Post-mortem notes', width: 34, align: 'left' },
  ];

  const headerRow = worksheet.getRow(3);
  headerRow.height = 24;

  colConfigs.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0E382C' },
    };
    cell.alignment = { vertical: 'middle', horizontal: c.align as any };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0E382C' } },
      left: { style: 'thin', color: { argb: 'FF0E382C' } },
      bottom: { style: 'thin', color: { argb: 'FF0E382C' } },
      right: { style: 'thin', color: { argb: 'FF0E382C' } },
    };
  });

  // Native Excel auto-filter dropdowns on header row
  const lastRowIdx = 3 + Math.max(mortalities.length, 1);
  worksheet.autoFilter = `A3:J${lastRowIdx}`;

  // Thin grid lines matching screenshot
  const thinBorder: any = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // Rows 4+: Mortality Data
  mortalities.forEach((m, idx) => {
    const rowNum = 4 + idx;
    const row = worksheet.getRow(rowNum);

    const noVal = idx + 1;
    const rawTag = (m.goat_id || m.tag_number || '').replace(/^#+/, '').trim();
    const tagVal = rawTag || '—';
    const breedVal = m.breed || '—';
    const genderVal = m.gender || '—';
    const dateVal = formatMortalityExcelDate(m.death_date);
    const causeVal = m.death_cause || m.cause || 'Unknown';
    const ageVal = m.death_age || m.age_at_death || '—';
    const weightNum = m.death_weight_kg ?? m.weight_kg ?? m.weight;
    const weightVal = weightNum !== undefined && weightNum !== null && Number(weightNum) > 0 ? Number(weightNum) : '';
    const vetVal = m.death_examiner || m.vet_name || m.examiner || 'Norbert';
    const notesVal = resolvePostMortemNotes(m);

    // Multi-line height calculation
    const lineCount = (notesVal.match(/\n/g) || []).length + 1;
    row.height = Math.max(22, lineCount * 17);

    // Col A: No
    const cA = row.getCell(1);
    cA.value = noVal;
    cA.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
    cA.alignment = { vertical: 'middle', horizontal: 'center' };
    cA.border = thinBorder;

    // Col B: Ear tag
    const cB = row.getCell(2);
    cB.value = tagVal;
    cB.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cB.alignment = { vertical: 'middle', horizontal: 'left' };
    cB.border = thinBorder;

    // Col C: Breed
    const cC = row.getCell(3);
    cC.value = breedVal;
    cC.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cC.alignment = { vertical: 'middle', horizontal: 'left' };
    cC.border = thinBorder;

    // Col D: Gender
    const cD = row.getCell(4);
    cD.value = genderVal;
    cD.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cD.alignment = { vertical: 'middle', horizontal: 'left' };
    cD.border = thinBorder;

    // Col E: Date (31-Oct-26)
    const cE = row.getCell(5);
    cE.value = dateVal;
    cE.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cE.alignment = { vertical: 'middle', horizontal: 'center' };
    cE.border = thinBorder;

    // Col F: Cause (styled with soft pink/coral fill #FECDD3 and dark red text #991B1B)
    const cF = row.getCell(6);
    cF.value = causeVal;
    cF.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFECDD3' }, // Soft pink/coral matching screenshot
    };
    cF.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF991B1B' } }; // Dark red
    cF.alignment = { vertical: 'middle', horizontal: 'left' };
    cF.border = thinBorder;

    // Col G: Age at death
    const cG = row.getCell(7);
    cG.value = ageVal;
    cG.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cG.alignment = { vertical: 'middle', horizontal: 'left' };
    cG.border = thinBorder;

    // Col H: Weight
    const cH = row.getCell(8);
    cH.value = weightVal;
    cH.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cH.alignment = { vertical: 'middle', horizontal: 'right' };
    cH.border = thinBorder;

    // Col I: Vet
    const cI = row.getCell(9);
    cI.value = vetVal;
    cI.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cI.alignment = { vertical: 'middle', horizontal: 'left' };
    cI.border = thinBorder;

    // Col J: Post-mortem notes (multi-line wrapped)
    const cJ = row.getCell(10);
    cJ.value = notesVal;
    cJ.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cJ.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
    cJ.border = thinBorder;
  });

  // Apply column widths
  colConfigs.forEach((c, idx) => {
    worksheet.getColumn(idx + 1).width = c.width;
  });

  // Write buffer and trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateSuffix = now.toISOString().split('T')[0];
  const filename = `Mortality-Registry-${dateSuffix}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
};

/**
 * Resolves goat identifier (tag or name) given an ID
 */
const resolveGoatIdentifier = (
  idOrTag?: string,
  goats?: GoatRecord[]
): { tag: string; name: string } => {
  if (!idOrTag) return { tag: '—', name: '—' };
  if (!goats || goats.length === 0) return { tag: idOrTag, name: '—' };
  const found = goats.find(g => g.id === idOrTag || g.tag_number === idOrTag);
  if (found) {
    return {
      tag: found.tag_number || idOrTag,
      name: found.name || '—',
    };
  }
  return { tag: idOrTag, name: '—' };
};

/**
 * Transform generic Goats records into defined Excel rows
 */
export const formatGoatsForExcel = (goats: GoatRecord[]): Record<string, any>[] => {
  return goats.map(g => ({
    'Ear Tag Number': g.tag_number || '—',
    'Animal Name': g.name || '—',
    'Breed': g.breed || '—',
    'Gender': g.gender === 'Female' ? 'Female (Doe)' : 'Male (Buck)',
    'Herd Status': g.status || 'Active',
    'Weight (kg)': g.weight_kg !== undefined && g.weight_kg !== null ? Number(g.weight_kg) : '—',
    'Date of Birth': formatDate(g.dob),
    'Dam Tag (Mother)': g.dam_tag || '—',
    'Sire Tag (Father)': g.sire_tag || '—',
    'Registration Date': formatDate(g.created_at),
  }));
};

/**
 * Transform Breeding records into defined Excel rows
 */
export const formatBreedingForExcel = (
  breeding: BreedingRecord[],
  allGoats?: GoatRecord[]
): Record<string, any>[] => {
  return breeding.map(b => {
    const female = resolveGoatIdentifier(b.female_id, allGoats);
    const male = resolveGoatIdentifier(b.male_id, allGoats);
    return {
      'Doe Tag (Mother)': female.tag,
      'Doe Name': female.name,
      'Buck Tag (Father)': male.tag,
      'Buck Name': male.name,
      'Mating Date': formatDate(b.mating_date),
      'Expected Kidding Date': formatDate(b.expected_birth),
      'Gestation Days': b.gestation_days !== undefined ? b.gestation_days : 150,
      'Actual Kidding Date': formatDate(b.actual_birth_date),
      'Kids Born (Count)': b.kids_born !== undefined && b.kids_born !== null ? b.kids_born : '—',
      'Gestation Status': b.status || 'Active',
      'Notes & Observations': b.notes || '',
    };
  });
};

/**
 * Transform Health records into defined Excel rows
 */
export const formatHealthForExcel = (
  health: HealthRecord[],
  allGoats?: GoatRecord[]
): Record<string, any>[] => {
  return health.map(h => {
    const goat = resolveGoatIdentifier(h.goat_id, allGoats);
    return {
      'Ear Tag': goat.tag,
      'Animal Name': goat.name,
      'Checkup / Treatment Date': formatDate(h.checkup_date),
      'Checkup Category': h.checkup_type || 'Routine',
      'Clinical Diagnosis / Condition': h.condition || '—',
      'Treatment & Medications': h.treatment || '—',
      'Attending Veterinarian / Staff': h.vet_name || '—',
      'Recovery Status': h.status || 'Healthy',
      'Pregnant Confirmed': h.is_pregnant ? 'Yes' : 'No',
      'Fetal Age (Days)': h.fetal_age_days ? Number(h.fetal_age_days) : '—',
    };
  });
};

/**
 * Transform Milk records into defined Excel rows
 */
export const formatMilkForExcel = (
  milk: MilkRecord[],
  allGoats?: GoatRecord[]
): Record<string, any>[] => {
  return milk.map(m => {
    const goat = resolveGoatIdentifier(m.goat_id, allGoats);
    return {
      'Record Date': formatDate(m.date),
      'Doe Ear Tag': goat.tag,
      'Doe Name': goat.name,
      'Morning (Liters)': Number(m.morning_liters || 0),
      'Evening (Liters)': Number(m.evening_liters || 0),
      'Total Yield (Liters)': Number(m.total_liters || 0),
    };
  });
};

/**
 * Transform Sales records into defined Excel rows
 */
export const formatSalesForExcel = (
  sales: SaleRecord[],
  allGoats?: GoatRecord[]
): Record<string, any>[] => {
  return sales.map(s => {
    const goat = resolveGoatIdentifier(s.goat_id, allGoats);
    return {
      'Sale Date': formatDate(s.sale_date),
      'Buyer Name': s.buyer_name || '—',
      'Ear Tag': goat.tag,
      'Sale Price (KES)': Number(s.price || 0),
      'Purchase Price (KES)': Number(s.purchase_price || 0),
      'Profit / Loss (KES)': Number(s.profit_loss || 0),
    };
  });
};

/**
 * Transform Expenses records into defined Excel rows
 */
export const formatExpensesForExcel = (expenses: ExpenseRecord[]): Record<string, any>[] => {
  return expenses.map(e => ({
    'Expense Date': formatDate(e.date),
    'Category': e.category || 'Other',
    'Expense Title / Description': e.title || '—',
    'Amount (KES)': Number(e.amount || 0),
    'Receipt Number': e.receipt_number || '—',
    'Notes / Remarks': e.notes || '',
  }));
};

/**
 * Auto-fit columns for generic JSON sheets
 */
const autoFitColumns = (jsonRows: Record<string, any>[]): { wch: number }[] => {
  if (!jsonRows || jsonRows.length === 0) return [];
  const keys = Object.keys(jsonRows[0]);
  return keys.map(key => {
    let maxLen = key.length;
    for (let i = 0; i < Math.min(jsonRows.length, 200); i++) {
      const val = jsonRows[i][key];
      const strLen = val !== null && val !== undefined ? String(val).length : 0;
      if (strLen > maxLen) maxLen = strLen;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });
};

/**
 * Generic export structured data as Excel (.xlsx) workbook
 */
export const downloadExcelFile = (
  rows: Record<string, any>[],
  sheetName: string,
  baseFilename: string
) => {
  if (!rows || rows.length === 0) return false;

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = autoFitColumns(rows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));

  const dateSuffix = new Date().toISOString().split('T')[0];
  const fullFileName = `${baseFilename}-${dateSuffix}.xlsx`;

  XLSX.writeFile(workbook, fullFileName);
  return true;
};

/**
 * Generic export structured data as CSV with UTF-8 BOM
 */
export const downloadCsvWithProperHeadings = (
  rows: Record<string, any>[],
  baseFilename: string
) => {
  if (!rows || rows.length === 0) return false;

  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
    ...rows.map(row =>
      headers
        .map(h => {
          const val = row[h];
          if (val === null || val === undefined) return '""';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ];

  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateSuffix = new Date().toISOString().split('T')[0];
  link.download = `${baseFilename}-${dateSuffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

/**
 * Download Sales Report in native Excel (.xlsx) matching exact template from screenshot image_a252565c.png
 * - Forest green merged header "Lula Farm — Sales Report"
 * - Date and Period row
 * - Headers: No | Date | Goat Tag | Buyer Name | Buying Price (KES) | Sale Price (KES) | Profit / Loss (KES)
 * - Soft green fill on profit (#dcfce7), soft red fill on loss (#fee2e2)
 * - Blank rows padded up to at least 4 rows
 * - Totals row at the bottom with pale light green fill (#ECFDF5) and bold numbers
 */
export const downloadSalesReportExcel = async (
  sales: SaleRecord[],
  goats: GoatRecord[] = [],
  farmName: string = 'Lula Farm',
  dateStr?: string,
  periodStr?: string,
  baseFilename: string = 'sales_report'
): Promise<boolean> => {
  if (!sales) return false;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Sales Report', {
    views: [{ showGridLines: true }],
  });

  const now = new Date();
  const formattedDate =
    dateStr ||
    now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  const formattedPeriod =
    periodStr ||
    `01 Nov ${now.getFullYear()} – 30 Nov ${now.getFullYear()}`;

  // Row 1: Merged Title Banner
  worksheet.mergeCells('A1:G1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = `${farmName} — Sales Report`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0E382C' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(1).height = 28;

  // Row 2: Date & Period Banner
  worksheet.mergeCells('A2:G2');
  const dateCell = worksheet.getCell('A2');
  dateCell.value = `Date: ${formattedDate}    |    Period: ${formattedPeriod}`;
  dateCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF166534' } };
  dateCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF0FDF4' },
  };
  dateCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  worksheet.getRow(2).height = 20;

  // Row 3: Column Headers matching screenshot image_a252565c.png
  const colConfigs = [
    { header: 'No', width: 8, align: 'center' },
    { header: 'Date', width: 16, align: 'left' },
    { header: 'Goat Tag', width: 16, align: 'left' },
    { header: 'Buyer Name', width: 28, align: 'left' },
    { header: 'Buying Price (KES)', width: 20, align: 'right' },
    { header: 'Sale Price (KES)', width: 20, align: 'right' },
    { header: 'Profit / Loss (KES)', width: 22, align: 'right' },
  ];

  const headerRow = worksheet.getRow(3);
  headerRow.height = 24;

  colConfigs.forEach((c, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = c.header;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0E382C' },
    };
    cell.alignment = { vertical: 'middle', horizontal: c.align as any };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0E382C' } },
      left: { style: 'thin', color: { argb: 'FF0E382C' } },
      bottom: { style: 'thin', color: { argb: 'FF0E382C' } },
      right: { style: 'thin', color: { argb: 'FF0E382C' } },
    };
  });

  const thinBorder: any = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  const goatMap = new Map(goats.map(g => [(g.tag_number || '').trim().toUpperCase(), g]));
  let totalBuying = 0;
  let totalSale = 0;

  sales.forEach((s, idx) => {
    const rowNum = 4 + idx;
    const row = worksheet.getRow(rowNum);
    row.height = 22;

    const cleanTag = (s.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
    const matchedGoat = goatMap.get(cleanTag) || goats.find(g => g.id === s.goat_id);
    const buyingPrice = Number(s.purchase_price ?? matchedGoat?.purchase_price ?? 0);
    const salePrice = Number(s.price) || 0;
    const profitLoss = s.profit_loss !== undefined ? Number(s.profit_loss) : (salePrice - buyingPrice);

    totalBuying += buyingPrice;
    totalSale += salePrice;

    const d = s.sale_date ? new Date(s.sale_date) : new Date();
    const dateText = !isNaN(d.getTime())
      ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : (s.sale_date || '—');

    // Col A: No
    const cA = row.getCell(1);
    cA.value = idx + 1;
    cA.font = { name: 'Calibri', size: 10, color: { argb: 'FF475569' } };
    cA.alignment = { vertical: 'middle', horizontal: 'center' };
    cA.border = thinBorder;

    // Col B: Date
    const cB = row.getCell(2);
    cB.value = dateText;
    cB.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cB.alignment = { vertical: 'middle', horizontal: 'left' };
    cB.border = thinBorder;

    // Col C: Goat Tag
    const cC = row.getCell(3);
    cC.value = cleanTag || s.goat_id;
    cC.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cC.alignment = { vertical: 'middle', horizontal: 'left' };
    cC.border = thinBorder;

    // Col D: Buyer Name
    const cD = row.getCell(4);
    cD.value = s.buyer_name || '—';
    cD.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
    cD.alignment = { vertical: 'middle', horizontal: 'left' };
    cD.border = thinBorder;

    // Col E: Buying Price
    const cE = row.getCell(5);
    cE.value = buyingPrice;
    cE.numFmt = '#,##0';
    cE.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cE.alignment = { vertical: 'middle', horizontal: 'right' };
    cE.border = thinBorder;

    // Col F: Sale Price
    const cF = row.getCell(6);
    cF.value = salePrice;
    cF.numFmt = '#,##0';
    cF.font = { name: 'Calibri', size: 10, color: { argb: 'FF334155' } };
    cF.alignment = { vertical: 'middle', horizontal: 'right' };
    cF.border = thinBorder;

    // Col G: Profit / Loss (colored fill)
    const cG = row.getCell(7);
    cG.value = profitLoss;
    cG.numFmt = '+#,##0;-#,##0;0';
    cG.alignment = { vertical: 'middle', horizontal: 'right' };
    cG.border = thinBorder;

    if (profitLoss >= 0) {
      cG.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }; // Soft light green #dcfce7
      cG.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF15803D' } }; // #15803d
    } else {
      cG.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }; // Soft light red #fee2e2
      cG.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } }; // #b91c1c
    }
  });

  // Pad blank rows up to at least 4 rows
  const padCount = Math.max(0, 4 - sales.length);
  for (let p = 0; p < padCount; p++) {
    const pRow = worksheet.getRow(4 + sales.length + p);
    pRow.height = 22;
    for (let c = 1; c <= 7; c++) {
      const cell = pRow.getCell(c);
      cell.value = '';
      cell.border = thinBorder;
    }
  }

  // Totals Row
  const totalRowNum = 4 + Math.max(sales.length, 4);
  const totalRow = worksheet.getRow(totalRowNum);
  totalRow.height = 24;

  worksheet.mergeCells(`A${totalRowNum}:D${totalRowNum}`);
  const totalsLabelCell = worksheet.getCell(`A${totalRowNum}`);
  totalsLabelCell.value = 'TOTALS';
  totalsLabelCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0E382C' } };
  totalsLabelCell.alignment = { vertical: 'middle', horizontal: 'right' };

  for (let c = 1; c <= 7; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } }; // Soft pale green #ecfdf5
    cell.border = thinBorder;
  }

  const cTotalBuying = totalRow.getCell(5);
  cTotalBuying.value = totalBuying;
  cTotalBuying.numFmt = '#,##0';
  cTotalBuying.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0E382C' } };
  cTotalBuying.alignment = { vertical: 'middle', horizontal: 'right' };

  const cTotalSale = totalRow.getCell(6);
  cTotalSale.value = totalSale;
  cTotalSale.numFmt = '#,##0';
  cTotalSale.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0E382C' } };
  cTotalSale.alignment = { vertical: 'middle', horizontal: 'right' };

  const totalProfitLoss = totalSale - totalBuying;
  const cTotalProfitLoss = totalRow.getCell(7);
  cTotalProfitLoss.value = totalProfitLoss;
  cTotalProfitLoss.numFmt = '+#,##0;-#,##0;0';
  cTotalProfitLoss.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0E382C' } };
  cTotalProfitLoss.alignment = { vertical: 'middle', horizontal: 'right' };

  // Set column widths
  colConfigs.forEach((c, idx) => {
    worksheet.getColumn(idx + 1).width = c.width;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateSuffix = now.toISOString().split('T')[0];
  const fullFileName = `${baseFilename}-${dateSuffix}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fullFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
};

export interface BrandedExcelColumn {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  numFmt?: string;
  statusStyled?: boolean;
  bold?: boolean;
}

export interface BrandedExcelTotalsCell {
  colIndex: number; // 1-based column index
  colEndIndex?: number; // optional merge end column (1-based)
  value: string | number;
  align?: 'left' | 'center' | 'right';
  numFmt?: string;
}

export interface BrandedExcelSheet {
  sheetName: string;
  title: string;
  subtitle?: string;
  columns: BrandedExcelColumn[];
  rows: Array<Array<string | number>>;
  totalsRow?: BrandedExcelTotalsCell[];
  autoFilter?: boolean;
}

export interface BrandedExcelOptions {
  farmName?: string;
  filename: string;
  dateStr?: string;
  sheets: BrandedExcelSheet[];
}

const getExcelColLetter = (colNumber: number): string => {
  let n = colNumber;
  let colName = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    colName = String.fromCharCode(65 + rem) + colName;
    n = Math.floor((n - 1) / 26);
  }
  return colName || 'A';
};

const getExcelSemanticFill = (raw: string): { fgColor: string; fontColor: string } | null => {
  const v = raw.trim().toLowerCase();
  if (!v || v === '—' || v === '-') return null;

  if (
    v.includes('active') ||
    v.includes('healthy') ||
    v.includes('recovered') ||
    v.includes('completed') ||
    v.includes('done') ||
    v.includes('operational') ||
    v.includes('preferred') ||
    v.includes('ready') ||
    v.includes('passed') ||
    v.includes('delivered') ||
    v.includes('weaned') ||
    v.includes('confirmed') ||
    v.includes('verified') ||
    v.includes('available') ||
    v.includes('in stock') ||
    v.includes('optimal') ||
    v.startsWith('+')
  ) {
    return { fgColor: 'FFDCFCE7', fontColor: 'FF15803D' };
  }

  if (
    v.includes('critical') ||
    v.includes('failed') ||
    v.includes('quarant') ||
    v.includes('expired') ||
    v.includes('depleted') ||
    v.includes('dead') ||
    v.includes('deceased') ||
    v.includes('out of stock') ||
    v.includes('inactive') ||
    v.includes('overdue') ||
    v.includes('high') ||
    v.includes('repair') ||
    v.includes('loss') ||
    (v.startsWith('-') && v.length > 1)
  ) {
    return { fgColor: 'FFFEE2E2', fontColor: 'FFB91C1C' };
  }

  if (
    v.includes('awaiting') ||
    v.includes('pending') ||
    v.includes('observ') ||
    v.includes('condition') ||
    v.includes('ongoing') ||
    v.includes('low') ||
    v.includes('maintenance') ||
    v.includes('nursing') ||
    v.includes('warning') ||
    v.includes('expir') ||
    v.includes('suspected') ||
    v.includes('due')
  ) {
    return { fgColor: 'FFFEF3C7', fontColor: 'FF92400E' };
  }

  if (
    v.includes('treatment') ||
    v.includes('pregnant') ||
    v.includes('vet') ||
    v.includes('staff') ||
    v.includes('administ') ||
    v.includes('scheduled') ||
    v.includes('breeding')
  ) {
    return { fgColor: 'FFE0F2FE', fontColor: 'FF0369A1' };
  }

  return null;
};

/**
 * Branded single-sheet or multi-sheet native Excel (.xlsx) exporter matching Herd Registry / Mortality / Sales style
 */
export const downloadBrandedExcel = async (options: BrandedExcelOptions): Promise<boolean> => {
  try {
    const { farmName = 'Lula Farm', filename, dateStr, sheets } = options;
    if (!sheets || sheets.length === 0) return false;

    const workbook = new ExcelJS.Workbook();
    const now = new Date();
    const dateFormatted =
      dateStr ||
      now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

    const thinBorder: any = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    const usedNames = new Set<string>();

    sheets.forEach((sheet, idx) => {
      const sanitized = (sheet.sheetName || `Sheet ${idx + 1}`)
        .replace(/[*?:\\/[\]]/g, ' ')
        .trim()
        .slice(0, 28) || `Sheet${idx + 1}`;
      let uniqueName = sanitized;
      let counter = 2;
      while (usedNames.has(uniqueName)) {
        uniqueName = `${sanitized.slice(0, 26)} ${counter}`;
        counter++;
      }
      usedNames.add(uniqueName);

      const worksheet = workbook.addWorksheet(uniqueName, {
        views: [{ showGridLines: true }],
      });

      const colCount = Math.max(sheet.columns.length, 1);
      const lastColLetter = getExcelColLetter(colCount);

      // Row 1: Merged Forest Green Title Banner
      if (colCount > 1) {
        worksheet.mergeCells(`A1:${lastColLetter}1`);
      }
      const titleCell = worksheet.getCell('A1');
      titleCell.value = `${farmName || 'Lula Farm'} — ${sheet.title}`;
      titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
      titleCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0E382C' },
      };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getRow(1).height = 28;

      // Row 2: Merged Light Mint Date & Filter/Summary Banner
      if (colCount > 1) {
        worksheet.mergeCells(`A2:${lastColLetter}2`);
      }
      const dateCell = worksheet.getCell('A2');
      dateCell.value = sheet.subtitle
        ? `Date: ${dateFormatted}    |    ${sheet.subtitle}`
        : `Date: ${dateFormatted}    |    Records: ${sheet.rows.length}`;
      dateCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F3D30' } };
      dateCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF0FDF4' },
      };
      dateCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getRow(2).height = 20;

      // Row 3: Dark Green Column Headers
      const headerRow = worksheet.getRow(3);
      headerRow.height = 24;
      sheet.columns.forEach((col, cIdx) => {
        const cell = headerRow.getCell(cIdx + 1);
        cell.value = col.header;
        cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF0E382C' },
        };
        cell.alignment = { vertical: 'middle', horizontal: col.align || 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF0E382C' } },
          left: { style: 'thin', color: { argb: 'FF0E382C' } },
          bottom: { style: 'thin', color: { argb: 'FF0E382C' } },
          right: { style: 'thin', color: { argb: 'FF0E382C' } },
        };
      });

      if (sheet.autoFilter !== false) {
        const lastDataRow = 3 + Math.max(sheet.rows.length, 1);
        worksheet.autoFilter = `A3:${lastColLetter}${lastDataRow}`;
      }

      // Rows 4+: Data Rows
      if (sheet.rows.length === 0) {
        const emptyRow = worksheet.getRow(4);
        emptyRow.height = 22;
        if (colCount > 1) {
          worksheet.mergeCells(`A4:${lastColLetter}4`);
        }
        const cell = emptyRow.getCell(1);
        cell.value = 'No records match the current filters.';
        cell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        for (let c = 1; c <= colCount; c++) {
          emptyRow.getCell(c).border = thinBorder;
        }
      } else {
        sheet.rows.forEach((rowVals, rIdx) => {
          const row = worksheet.getRow(4 + rIdx);
          let maxLines = 1;

          sheet.columns.forEach((col, cIdx) => {
            const rawVal = rowVals[cIdx];
            const baseVal = rawVal === undefined || rawVal === null || rawVal === '' ? '—' : rawVal;
            const val = typeof baseVal === 'string' ? sanitizeSpreadsheetCell(baseVal) : baseVal;
            const cell = row.getCell(cIdx + 1);
            cell.value = val;
            cell.alignment = {
              vertical: 'middle',
              horizontal: col.align || 'left',
              wrapText: typeof val === 'string' && (val.includes('\n') || val.length > 42),
            };
            cell.border = thinBorder;

            if (col.numFmt && typeof val === 'number') {
              cell.numFmt = col.numFmt;
            }

            if (col.statusStyled && typeof val === 'string') {
              const semantic = getExcelSemanticFill(val);
              if (semantic) {
                cell.fill = {
                  type: 'pattern',
                  pattern: 'solid',
                  fgColor: { argb: semantic.fgColor },
                };
                cell.font = {
                  name: 'Calibri',
                  size: 10,
                  bold: true,
                  color: { argb: semantic.fontColor },
                };
              } else {
                cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
              }
            } else {
              cell.font = {
                name: 'Calibri',
                size: 10,
                bold: Boolean(col.bold),
                color: { argb: col.bold ? 'FF0F172A' : 'FF1E293B' },
              };
            }

            if (typeof val === 'string') {
              const lineCount = (val.match(/\n/g) || []).length + 1;
              if (lineCount > maxLines) maxLines = lineCount;
            }
          });

          row.height = Math.max(21, Math.min(84, maxLines * 16));
        });
      }

      // Optional Totals Row
      if (sheet.totalsRow && sheet.totalsRow.length > 0) {
        const totalsRowNum = 4 + Math.max(sheet.rows.length, 1);
        const tRow = worksheet.getRow(totalsRowNum);
        tRow.height = 24;

        for (let c = 1; c <= colCount; c++) {
          const cell = tRow.getCell(c);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
          cell.border = thinBorder;
        }

        sheet.totalsRow.forEach(tc => {
          if (tc.colEndIndex && tc.colEndIndex > tc.colIndex) {
            const startLetter = getExcelColLetter(tc.colIndex);
            const endLetter = getExcelColLetter(tc.colEndIndex);
            worksheet.mergeCells(`${startLetter}${totalsRowNum}:${endLetter}${totalsRowNum}`);
          }
          const cell = tRow.getCell(tc.colIndex);
          cell.value = tc.value;
          if (tc.numFmt && typeof tc.value === 'number') {
            cell.numFmt = tc.numFmt;
          }
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0E382C' } };
          cell.alignment = { vertical: 'middle', horizontal: tc.align || 'right' };
        });
      }

      // Apply column widths
      sheet.columns.forEach((col, cIdx) => {
        worksheet.getColumn(cIdx + 1).width = col.width;
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const dateSuffix = now.toISOString().split('T')[0];
    const cleanBase = filename.replace(/\.xlsx$/i, '');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanBase}-${dateSuffix}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('Failed to export Branded Excel:', err);
    return false;
  }
};

export interface ExpenditureExcelOptions {
  expenses: ExpenseRecord[];
  mortalities?: Array<{ date: string; goatTag: string; breed: string; cause: string; loss: number }>;
  currency?: string;
  farmName?: string;
  periodStr?: string;
  filename?: string;
}

/**
 * Branded ExcelJS Expenditure Report (Operating Expenses + optional Mortality Loss sheet)
 */
export const downloadExpenditureExcel = async (options: ExpenditureExcelOptions): Promise<boolean> => {
  const {
    expenses,
    mortalities = [],
    currency = 'KES',
    farmName = 'Lula Farm',
    periodStr,
    filename = 'expenditure_report',
  } = options;

  const operatingTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const mortalityTotal = mortalities.reduce((s, m) => s + (Number(m.loss) || 0), 0);

  const sheets: BrandedExcelSheet[] = [
    {
      sheetName: 'Operating Expenses',
      title: 'Expenditure Report',
      subtitle: periodStr ? `Period: ${periodStr}` : `Operating Expenses: ${expenses.length}`,
      columns: [
        { header: 'No', width: 7, align: 'center' },
        { header: 'Date', width: 15, align: 'center' },
        { header: 'Category', width: 18, align: 'left' },
        { header: 'Expense Title', width: 32, align: 'left', bold: true },
        { header: 'Receipt / Ref #', width: 18, align: 'left' },
        { header: 'Notes', width: 30, align: 'left' },
        { header: `Amount (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
      ],
      rows: expenses.map((e, idx) => [
        idx + 1,
        e.date || '—',
        e.category || 'Other',
        e.title || '—',
        e.receipt_number || '—',
        e.notes || '—',
        Number(e.amount) || 0,
      ]),
      totalsRow: [
        { colIndex: 1, colEndIndex: 6, value: 'TOTAL OPERATING OUTFLOWS', align: 'right' },
        { colIndex: 7, value: operatingTotal, align: 'right', numFmt: '#,##0' },
      ],
    },
  ];

  if (mortalities.length > 0) {
    sheets.push({
      sheetName: 'Mortality Losses',
      title: 'Livestock Mortality Loss Audit',
      subtitle: `${mortalities.length} recorded loss(es)`,
      columns: [
        { header: 'No', width: 7, align: 'center' },
        { header: 'Date', width: 15, align: 'center' },
        { header: 'Goat Tag', width: 16, align: 'left', bold: true },
        { header: 'Breed', width: 18, align: 'left' },
        { header: 'Cause of Death', width: 28, align: 'left', statusStyled: true },
        { header: `Recorded Loss (${currency})`, width: 22, align: 'right', numFmt: '#,##0', bold: true },
      ],
      rows: mortalities.map((m, idx) => [
        idx + 1,
        m.date || '—',
        m.goatTag || '—',
        m.breed || 'Goat',
        m.cause || 'Unspecified',
        Number(m.loss) || 0,
      ]),
      totalsRow: [
        { colIndex: 1, colEndIndex: 5, value: 'TOTAL MORTALITY LOSS', align: 'right' },
        { colIndex: 6, value: mortalityTotal, align: 'right', numFmt: '#,##0' },
      ],
    });
  }

  return downloadBrandedExcel({
    farmName,
    filename,
    sheets,
  });
};

