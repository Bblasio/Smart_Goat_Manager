/**
 * Utility to export records tables as formatted PDF documents,
 * directly downloading binary .pdf files matching exact user specification.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GoatRecord, KidGrowthRecord, SaleRecord, ExpenseRecord, MortalityRecord } from '../types';
import {
  resolveGoatTag,
  resolveGoatGroup,
  resolveGoatBreed,
  resolveGoatGender,
  resolveGoatStatus,
  resolveGoatWeight,
  resolveGoatDOB,
  resolveGoatOrigin,
  resolveGoatPrice,
} from './excelExport';

/**
 * Utility to load an image from URL or path and convert it to a base64 Data URL
 * so that jsPDF can embed it reliably without blank boxes.
 */
export const loadImageAsDataUrl = (url?: string, timeoutMs = 3000): Promise<string | null> => {
  if (!url) return Promise.resolve(null);
  if (url.startsWith('data:image/')) return Promise.resolve(url);

  return new Promise((resolve) => {
    let finished = false;
    const finish = (result: string | null) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve(result);
      }
    };

    const timer = setTimeout(() => {
      finish(null);
    }, timeoutMs);

    try {
      const img = new Image();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        img.crossOrigin = 'anonymous';
      }

      const processImg = () => {
        try {
          const canvas = document.createElement('canvas');
          const width = img.naturalWidth || img.width || 300;
          const height = img.naturalHeight || img.height || 300;
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(null);
            return;
          }
          const isPng = url.toLowerCase().includes('.png');
          if (!isPng) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
          }
          ctx.drawImage(img, 0, 0, width, height);
          const mimeType = isPng ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(mimeType, 0.95);
          finish(dataUrl);
        } catch {
          finish(null);
        }
      };

      img.onload = processImg;
      img.onerror = () => finish(null);
      img.src = url;

      if (img.complete && img.naturalWidth > 0) {
        processImg();
      }
    } catch {
      finish(null);
    }
  });
};

export interface PDFExportOptions {
  title: string;
  subtitle?: string;
  records: Record<string, any>[];
  filename: string;
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  filtersApplied?: string;
}

export interface HerdRegistryPDFOptions {
  goats: GoatRecord[];
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  filename?: string;
  exportDateStr?: string;
}

/**
 * Directly downloads the official Herd Registry PDF document (.pdf)
 * matching exact template from user reference (image_0a954ac5.png):
 * - Direct file download (no HTML file, no print dialog)
 * - Header: [Logo] Lula Farm / farmlula7@gmail.com / Sidindi, Kenya | HERD REGISTRY / Date: ...
 * - Forest green dividing bar (#0e382c)
 * - 10 columns: NO | EAR TAG | GROUP | BREED | GENDER | STATUS | WEIGHT | DOB | ORIGIN | PRICE
 * - Pill badge styling for Group and Status, colored Gender
 * - Page X of Y footer
 */
export const exportHerdRegistryPDF = (options: HerdRegistryPDFOptions): boolean => {
  try {
    const {
      goats,
      farmName = 'Lula Farm',
      userEmail = 'farmlula7@gmail.com',
      farmLocation = 'Sidindi, Kenya',
      farmLogo,
      filename = 'herd_goats_registry',
      exportDateStr,
    } = options;

    if (!goats || goats.length === 0) return false;

    // Landscape A4: 297mm width x 210mm height
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 14;
    const rightMargin = 14;
    const contentWidth = pageWidth - leftMargin - rightMargin;

    const now = new Date();
    const formattedDate =
      exportDateStr ||
      now.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

    // Draw Header Box on Page 1 (and sub-pages handled via autoTable didDrawPage if multi-page)
    const drawHeader = () => {
      // 1. Logo box on left
      const logoBoxX = leftMargin;
      const logoBoxY = 10;
      const logoBoxW = 14;
      const logoBoxH = 14;

      doc.setDrawColor(203, 213, 225); // #cbd5e1
      doc.setFillColor(248, 250, 252); // #f8fafc
      doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2.5, 2.5, 'FD');

      if (farmLogo && farmLogo.startsWith('data:image')) {
        try {
          doc.addImage(farmLogo, 'PNG', logoBoxX + 1, logoBoxY + 1, logoBoxW - 2, logoBoxH - 2);
        } catch {
          doc.setTextColor(71, 85, 105);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
        }
      } else {
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
      }

      // 2. Farm Information
      const infoX = logoBoxX + logoBoxW + 4;
      doc.setTextColor(15, 23, 42); // #0f172a
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text(farmName, infoX, logoBoxY + 4.5);

      doc.setTextColor(13, 148, 136); // #0d9488
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.text(userEmail, infoX, logoBoxY + 9);

      doc.setTextColor(100, 116, 139); // #64748b
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(farmLocation, infoX, logoBoxY + 13);

      // 3. Document Title & Date on Right
      const rightX = pageWidth - rightMargin;
      doc.setTextColor(14, 56, 44); // #0e382c
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('HERD REGISTRY', rightX, logoBoxY + 5, { align: 'right' });

      doc.setTextColor(71, 85, 105); // #475569
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${formattedDate}`, rightX, logoBoxY + 10.5, { align: 'right' });

      // 4. Forest Green Divider Bar
      doc.setDrawColor(14, 56, 44); // #0e382c
      doc.setLineWidth(0.7);
      doc.line(leftMargin, 27, rightX, 27);
    };

    drawHeader();

    // Prepare table body rows
    const tableBody = goats.map((g, idx) => {
      const tagVal = resolveGoatTag(g);
      const grpVal = resolveGoatGroup(g);
      const breedVal = resolveGoatBreed(g);
      const genderVal = resolveGoatGender(g);
      const statusVal = resolveGoatStatus(g);
      const weightVal = resolveGoatWeight(g);
      const dobVal = resolveGoatDOB(g);
      const originVal = resolveGoatOrigin(g);
      const priceVal = resolveGoatPrice(g);

      return [
        String(idx + 1),
        tagVal,
        grpVal && grpVal !== '—' ? grpVal : '—',
        breedVal,
        genderVal,
        statusVal,
        weightVal || '',
        dobVal || '—',
        originVal !== '—' ? originVal : '—',
        priceVal || '',
      ];
    });

    // AutoTable generating the 10-column registry
    autoTable(doc, {
      startY: 30,
      head: [['NO', 'EAR TAG', 'GROUP', 'BREED', 'GENDER', 'STATUS', 'WEIGHT', 'DOB', 'ORIGIN', 'PRICE']],
      body: tableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 },
        lineColor: [203, 213, 225], // #cbd5e1
        lineWidth: 0.15,
        valign: 'middle',
        textColor: [15, 23, 42],
      },
      headStyles: {
        fillColor: [14, 56, 44], // Forest Green #0e382c
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        lineColor: [14, 56, 44],
        lineWidth: 0.15,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 }, // NO
        1: { halign: 'left', fontStyle: 'bold', cellWidth: 26 }, // EAR TAG
        2: { halign: 'center', cellWidth: 18 }, // GROUP
        3: { halign: 'left', cellWidth: 22 }, // BREED
        4: { halign: 'left', fontStyle: 'bold', cellWidth: 22 }, // GENDER
        5: { halign: 'left', cellWidth: 32 }, // STATUS
        6: { halign: 'right', cellWidth: 22 }, // WEIGHT
        7: { halign: 'center', cellWidth: 26 }, // DOB
        8: { halign: 'left', cellWidth: 64 }, // ORIGIN
        9: { halign: 'right', cellWidth: 27 }, // PRICE
      },
      didParseCell: (data) => {
        // Head row column alignments
        if (data.section === 'head') {
          if (data.column.index === 0 || data.column.index === 2 || data.column.index === 7) {
            data.cell.styles.halign = 'center';
          } else if (data.column.index === 6 || data.column.index === 9) {
            data.cell.styles.halign = 'right';
          }
        }
        // Body row gender color
        if (data.section === 'body' && data.column.index === 4) {
          const gStr = String(data.cell.raw || '');
          if (gStr.toLowerCase() === 'female') {
            data.cell.styles.textColor = [192, 38, 211]; // #c026d3
          } else if (gStr.toLowerCase() === 'male') {
            data.cell.styles.textColor = [37, 99, 235]; // #2563eb
          }
        }
      },
      didDrawCell: (data) => {
        if (data.section === 'body') {
          // 1. Group Pill Badge (e.g. A, B in soft purple pill)
          if (data.column.index === 2) {
            const grp = String(data.cell.raw || '');
            if (grp && grp !== '—') {
              const { x, y, width, height } = data.cell;
              const pillW = 10;
              const pillH = 4.5;
              const px = x + (width - pillW) / 2;
              const py = y + (height - pillH) / 2;

              doc.setFillColor(233, 213, 255); // #e9d5ff
              doc.setDrawColor(216, 180, 254); // #d8b4fe
              doc.roundedRect(px, py, pillW, pillH, 2, 2, 'FD');

              doc.setTextColor(88, 28, 135); // #581c87
              doc.setFontSize(7);
              doc.setFont('helvetica', 'bold');
              doc.text(grp, px + pillW / 2, py + pillH / 2 + 1, { align: 'center' });
            }
          }

          // 2. Status Pill Badge (Active, Awaiting vet, Quarantine)
          if (data.column.index === 5) {
            const st = String(data.cell.raw || '');
            if (st) {
              const stLower = st.toLowerCase();
              let bgR = 241, bgG = 245, bgB = 249;
              let textR = 71, textG = 85, textB = 105;

              if (stLower === 'active') {
                bgR = 220; bgG = 252; bgB = 231; // #dcfce7
                textR = 21; textG = 128; textB = 61; // #15803d
              } else if (stLower.includes('awaiting') || stLower.includes('vet')) {
                bgR = 224; bgG = 242; bgB = 254; // #e0f2fe
                textR = 3; textG = 105; textB = 161; // #0369a1
              } else if (stLower.includes('quarant')) {
                bgR = 254; bgG = 243; bgB = 199; // #fef3c7
                textR = 180; textG = 83; textB = 9; // #b45309
              }

              const { x, y, width, height } = data.cell;
              doc.setFontSize(7);
              doc.setFont('helvetica', 'bold');
              const textWidth = doc.getTextWidth(st);
              const pillW = Math.min(width - 3, textWidth + 5);
              const pillH = 4.5;
              const px = x + 1.5;
              const py = y + (height - pillH) / 2;

              doc.setFillColor(bgR, bgG, bgB);
              doc.roundedRect(px, py, pillW, pillH, 1.8, 1.8, 'F');

              doc.setTextColor(textR, textG, textB);
              doc.text(st, px + pillW / 2, py + pillH / 2 + 1, { align: 'center' });
            }
          }
        }
      },
      didDrawPage: (data) => {
        // Redraw header on subsequent pages if multi-page
        if (data.pageNumber > 1) {
          drawHeader();
        }

        // Footer: Page X of Y (centered)
        const totalPages = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `Page ${data.pageNumber} of ${totalPages}`,
          pageWidth / 2,
          pageHeight - 6,
          { align: 'center' }
        );
      },
      margin: { top: 30, left: leftMargin, right: rightMargin, bottom: 12 },
    });

    // Direct binary PDF download (no HTML file, no print dialog)
    const dateSuffix = new Date().toISOString().split('T')[0];
    const safeFilename = `${filename || 'herd_goats_registry'}-${dateSuffix}.pdf`;
    doc.save(safeFilename);
    return true;
  } catch (err) {
    console.error('Failed to export Herd Registry PDF directly:', err);
    return false;
  }
};

/**
 * Generic table PDF exporter for other tabs (Breeding, Health, Milk, Sales, Kids),
 * directly downloading binary .pdf files using jsPDF.
 */
export const exportTableToPDF = (options: PDFExportOptions): boolean => {
  try {
    const {
      title,
      subtitle,
      records,
      filename,
      farmName = 'Smart Goat Manager Farm',
      userEmail = '',
      farmLocation = '',
      farmLogo,
      filtersApplied,
    } = options;

    if (!records || records.length === 0) return false;

    const headers = Object.keys(records[0]);
    const isWide = headers.length > 6;

    // Create jsPDF instance
    const doc = new jsPDF({
      orientation: isWide ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 14;
    const rightMargin = 14;

    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    // Draw Top Header
    const drawHeader = () => {
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text(farmName, leftMargin, 14);

      if (userEmail || farmLocation) {
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        const contactStr = [userEmail, farmLocation].filter(Boolean).join(' • ');
        doc.text(contactStr, leftMargin, 18.5);
      }

      doc.setTextColor(14, 56, 44);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(title.toUpperCase(), pageWidth - rightMargin, 14, { align: 'right' });

      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${formattedDate}`, pageWidth - rightMargin, 18.5, { align: 'right' });

      // Divider line
      doc.setDrawColor(14, 56, 44);
      doc.setLineWidth(0.6);
      doc.line(leftMargin, 22, pageWidth - rightMargin, 22);

      if (subtitle || filtersApplied) {
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'italic');
        const subStr = [subtitle, filtersApplied ? `Filter: ${filtersApplied}` : ''].filter(Boolean).join(' | ');
        doc.text(subStr, leftMargin, 25.5);
      }
    };

    drawHeader();

    const tableRows = records.map(r => headers.map(h => String(r[h] ?? '—')));

    autoTable(doc, {
      startY: subtitle || filtersApplied ? 28 : 25,
      head: [headers],
      body: tableRows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 2,
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
        textColor: [30, 41, 59],
        valign: 'middle',
      },
      headStyles: {
        fillColor: [14, 56, 44],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          drawHeader();
        }
        const totalPages = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `Page ${data.pageNumber} of ${totalPages}`,
          pageWidth / 2,
          pageHeight - 6,
          { align: 'center' }
        );
      },
      margin: { top: 26, left: leftMargin, right: rightMargin, bottom: 12 },
    });

    const dateSuffix = new Date().toISOString().split('T')[0];
    const safeFilename = `${filename || 'document'}-${dateSuffix}.pdf`;
    doc.save(safeFilename);
    return true;
  } catch (err) {
    console.error('Failed to export table as PDF directly:', err);
    return false;
  }
};

export interface GoatInformationPDFOptions {
  goat: GoatRecord;
  weightRecords: Array<{
    no: number | string;
    date: string;
    weight: string;
    change: string;
    dailyGain: string;
  }>;
  healthRecords: Array<{
    no: number | string;
    date: string;
    type: string;
    details: string;
    dose: string;
    vet: string;
    nextDue: string;
  }>;
  breedingRecords: Array<{
    no: number | string;
    date: string;
    stage: string;
    partnerTag: string;
    details: string;
    expectedKidding: string;
  }>;
  kidsBorn: Array<{
    no: number | string;
    date: string;
    kidTag: string;
    sex: string;
    birthWeight: string;
    status: string;
  }>;
  saleRecord?: {
    date: string;
    buyer: string;
    price: string;
    weight?: string;
    notes?: string;
  } | null;
  mortalityRecord?: {
    date: string;
    cause: string;
    ageAtDeath: string;
    weight?: string;
    vet?: string;
    notes?: string;
  } | null;
  milkRecords?: Array<{
    no: number | string;
    date: string;
    morning: string;
    evening: string;
    total: string;
    recordedBy: string;
  }>;
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  goatPhoto?: string;
  exportDateStr?: string;
}

/**
 * Directly downloads the official GOAT INFORMATION PDF document (.pdf)
 * matching exact template from user reference (image_67feab13.png):
 * - Portrait A4
 * - Header: [Logo] Lula Farm / farmlula7@gmail.com / Sidindi, Kenya | GOAT INFORMATION / Date: ...
 * - Forest green dividing bar (#0e382c)
 * - | IDENTITY section with Photo placeholder box and 2-column key-value grid (Ear tag, Group, Breed, Gender, DOB, Age, Status, Origin, Dam, Sire)
 * - | SALE RECORD (if sold) / | MORTALITY RECORD (if deceased)
 * - | WEIGHT RECORD table (#0e382c head): NO | DATE | WEIGHT (KG) | CHANGE (KG) | DAILY GAIN (G)
 * - | HEALTH RECORDS table (#0e382c head): NO | DATE | TYPE | DETAILS / MEDICINE | DOSE | VET | NEXT DUE / END
 * - | BREEDING RECORDS table (#0e382c head): NO | DATE | STAGE | PARTNER TAG | DETAILS / RESULT | EXPECTED KIDDING
 * - Kids born sub-table (#0e382c head): NO | DATE | KID TAG | SEX | BIRTH WEIGHT | STATUS
 * - | MILK PRODUCTION RECORD (if doe has milk logs)
 */
export const exportGoatInformationPDF = async (options: GoatInformationPDFOptions): Promise<boolean> => {
  try {
    const {
      goat,
      weightRecords,
      healthRecords,
      breedingRecords,
      kidsBorn,
      saleRecord,
      mortalityRecord,
      milkRecords,
      farmName = 'Lula Farm',
      userEmail = 'farmlula7@gmail.com',
      farmLocation = 'Sidindi, Kenya',
      farmLogo,
      goatPhoto,
      exportDateStr,
    } = options;

    // 1. Resolve and preload Farm Logo
    let logoDataUrl = await loadImageAsDataUrl(farmLogo);
    if (!logoDataUrl) {
      logoDataUrl = await loadImageAsDataUrl('/images/nav/profile.jpg');
    }
    if (!logoDataUrl) {
      logoDataUrl = await loadImageAsDataUrl('/lula-goat.png');
    }

    const isKid = Boolean(
      (goat.dob && (Date.now() - new Date(goat.dob).getTime()) < 365 * 24 * 60 * 60 * 1000) ||
      (goat.tag_number || '').toUpperCase().startsWith('K-') ||
      (goat.tag_number || '').toUpperCase().startsWith('YG-') ||
      String(goat.group || '').toLowerCase() === 'nursery'
    );

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 12;
    const rightMargin = 12;

    const now = new Date();
    const formattedDate =
      exportDateStr ||
      now.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

    // 1. Header Box
    const drawHeader = (startY = 10) => {
      const logoBoxX = leftMargin;
      const logoBoxY = startY;
      const logoBoxW = 14;
      const logoBoxH = 14;

      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2, 2, 'FD');

      if (logoDataUrl) {
        try {
          const logoFormat = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
          doc.addImage(logoDataUrl, logoFormat, logoBoxX + 0.6, logoBoxY + 0.6, logoBoxW - 1.2, logoBoxH - 1.2);
        } catch {
          doc.setTextColor(71, 85, 105);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
        }
      } else {
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
      }

      const infoX = logoBoxX + logoBoxW + 3;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(farmName, infoX, logoBoxY + 4.2);

      doc.setTextColor(13, 148, 136);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(userEmail, infoX, logoBoxY + 8.2);

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.text(farmLocation, infoX, logoBoxY + 12);

      const rightX = pageWidth - rightMargin;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('GOAT INFORMATION', rightX, logoBoxY + 4.5, { align: 'right' });

      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${formattedDate}`, rightX, logoBoxY + 9, { align: 'right' });

      // Forest green divider (#0e382c)
      doc.setDrawColor(14, 56, 44);
      doc.setLineWidth(0.7);
      doc.line(leftMargin, logoBoxY + 16, pageWidth - rightMargin, logoBoxY + 16);
    };

    drawHeader(10);
    let currentY = 29;

    const drawSectionTitle = (title: string, y: number) => {
      doc.setTextColor(14, 56, 44);
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`| ${title}`, leftMargin, y);
    };

    // 2. IDENTITY Section (Full width, no photo ID box)
    drawSectionTitle('IDENTITY', currentY);
    currentY += 3;

    const identityBody = [
      ['Ear tag', goat.tag_number || '—', 'Group', String(goat.group || '—')],
      ['Breed', goat.breed || '—', 'Gender', goat.gender || '—'],
      ['Date of birth', goat.dob || '—', 'Age', goat.dob ? calculateAgeSimple(goat.dob) : '—'],
      ['Status', goat.status || 'Active', 'Origin', goat.seller_name || 'Born on farm'],
      ['Dam', goat.dam_tag || '—', 'Sire', goat.sire_tag || '—'],
    ];

    autoTable(doc, {
      startY: currentY,
      margin: { left: leftMargin, right: rightMargin },
      body: identityBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
      },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [51, 65, 85], cellWidth: 28, fillColor: [248, 250, 252] },
        1: { textColor: [15, 23, 42], cellWidth: 65 },
        2: { fontStyle: 'bold', textColor: [51, 65, 85], cellWidth: 28, fillColor: [248, 250, 252] },
        3: { textColor: [15, 23, 42] },
      },
    });

    currentY = (doc as any).lastAutoTable.finalY + 5;

    // Optional: SALE RECORD
    if (saleRecord) {
      drawSectionTitle('SALE RECORD', currentY);
      currentY += 2.5;
      autoTable(doc, {
        startY: currentY,
        margin: { left: leftMargin, right: rightMargin },
        head: [['SALE DATE', 'BUYER NAME', 'SALE PRICE', 'SALE WEIGHT', 'NOTES / RECEIPT']],
        body: [[
          saleRecord.date,
          saleRecord.buyer,
          saleRecord.price,
          saleRecord.weight || '—',
          saleRecord.notes || '—'
        ]],
        theme: 'grid',
        styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.15 },
        headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    // Optional: MORTALITY RECORD
    if (mortalityRecord) {
      drawSectionTitle('MORTALITY RECORD', currentY);
      currentY += 2.5;
      autoTable(doc, {
        startY: currentY,
        margin: { left: leftMargin, right: rightMargin },
        head: [['DEATH DATE', 'CAUSE OF DEATH', 'AGE AT DEATH', 'DEATH WEIGHT', 'ATTENDING VET', 'POST-MORTEM NOTES']],
        body: [[
          mortalityRecord.date,
          mortalityRecord.cause,
          mortalityRecord.ageAtDeath,
          mortalityRecord.weight || '—',
          mortalityRecord.vet || '—',
          mortalityRecord.notes || '—'
        ]],
        theme: 'grid',
        styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.15 },
        headStyles: { fillColor: [15, 110, 86], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    // 3. WEIGHT RECORD Section (only when weight records exist, no empty padded rows)
    if (weightRecords.length > 0) {
      drawSectionTitle('WEIGHT RECORD', currentY);
      currentY += 2.5;

      const weightRows = weightRecords.map(w => [
        String(w.no),
        w.date,
        w.weight,
        w.change,
        w.dailyGain,
      ]);

      autoTable(doc, {
        startY: currentY,
        margin: { left: leftMargin, right: rightMargin },
        head: [['NO', 'DATE', 'WEIGHT (KG)', 'CHANGE (KG)', 'DAILY GAIN (G)']],
        body: weightRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 1.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.15,
          textColor: [30, 41, 59],
        },
        headStyles: {
          fillColor: [15, 110, 86],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.2,
        },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 32 },
          2: { cellWidth: 42 },
          3: { cellWidth: 42 },
          4: { halign: 'left' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    // 4. HEALTH RECORDS Section (only when health records exist)
    if (healthRecords.length > 0) {
      if (currentY > pageHeight - 55) {
        doc.addPage();
        drawHeader(10);
        currentY = 29;
      }
      drawSectionTitle('HEALTH RECORDS', currentY);
      currentY += 2.5;

      const healthRows = healthRecords.map(h => [
        String(h.no),
        h.date,
        h.type,
        h.details,
        h.dose,
        h.vet,
        h.nextDue,
      ]);

      autoTable(doc, {
        startY: currentY,
        margin: { left: leftMargin, right: rightMargin },
        head: [['NO', 'DATE', 'TYPE', 'DETAILS / MEDICINE', 'DOSE', 'VET', 'NEXT DUE / END']],
        body: healthRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 6.8,
          cellPadding: 1.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.15,
          textColor: [30, 41, 59],
        },
        headStyles: {
          fillColor: [15, 110, 86],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7,
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 24 },
          2: { cellWidth: 26 },
          3: { cellWidth: 54 },
          4: { cellWidth: 20 },
          5: { cellWidth: 24 },
          6: { halign: 'left' },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    // 5. BREEDING RECORDS & KIDS BORN Sections (only for non-kids when factual records exist)
    if (!isKid && (breedingRecords.length > 0 || kidsBorn.length > 0)) {
      if (currentY > pageHeight - 60) {
        doc.addPage();
        drawHeader(10);
        currentY = 29;
      }

      drawSectionTitle('BREEDING RECORDS', currentY);
      currentY += 2.5;

      if (breedingRecords.length > 0) {
        const breedingRows = breedingRecords.map(b => [
          String(b.no),
          b.date,
          b.stage,
          b.partnerTag,
          b.details,
          b.expectedKidding,
        ]);

        autoTable(doc, {
          startY: currentY,
          margin: { left: leftMargin, right: rightMargin },
          head: [['NO', 'DATE', 'STAGE', 'PARTNER TAG', 'DETAILS / RESULT', 'EXPECTED KIDDING']],
          body: breedingRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 6.8,
            cellPadding: 1.5,
            lineColor: [203, 213, 225],
            lineWidth: 0.15,
            textColor: [30, 41, 59],
          },
          headStyles: {
            fillColor: [15, 110, 86],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7,
          },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            1: { cellWidth: 24 },
            2: { cellWidth: 26 },
            3: { cellWidth: 28 },
            4: { cellWidth: 56 },
            5: { halign: 'left' },
          },
        });

        currentY = (doc as any).lastAutoTable.finalY + 4;
      }

      if (kidsBorn.length > 0) {
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.text('Kids born', leftMargin, currentY);
        currentY += 2;

        const kidsRows = kidsBorn.map(k => [
          String(k.no),
          k.date,
          k.kidTag,
          k.sex,
          k.birthWeight,
          k.status,
        ]);

        autoTable(doc, {
          startY: currentY,
          margin: { left: leftMargin, right: rightMargin },
          head: [['NO', 'DATE', 'KID TAG', 'SEX', 'BIRTH WEIGHT', 'STATUS']],
          body: kidsRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 6.8,
            cellPadding: 1.5,
            lineColor: [203, 213, 225],
            lineWidth: 0.15,
            textColor: [30, 41, 59],
          },
          headStyles: {
            fillColor: [15, 110, 86],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7,
          },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            1: { cellWidth: 32 },
            2: { cellWidth: 36 },
            3: { cellWidth: 26 },
            4: { cellWidth: 36 },
            5: { halign: 'left' },
          },
        });

        currentY = (doc as any).lastAutoTable.finalY + 5;
      }
    }

    // 6. Optional MILK PRODUCTION RECORD Section (adult female with logs only)
    if (!isKid && goat.gender === 'Female' && milkRecords && milkRecords.length > 0) {
      if (currentY > pageHeight - 50) {
        doc.addPage();
        drawHeader(10);
        currentY = 29;
      }
      drawSectionTitle('MILK PRODUCTION RECORD', currentY);
      currentY += 2.5;

      const milkRows = milkRecords.map(m => [
        String(m.no),
        m.date,
        m.morning,
        m.evening,
        m.total,
        m.recordedBy,
      ]);

      autoTable(doc, {
        startY: currentY,
        margin: { left: leftMargin, right: rightMargin },
        head: [['NO', 'DATE', 'MORNING (L)', 'EVENING (L)', 'TOTAL (L)', 'RECORDED BY']],
        body: milkRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 6.8,
          cellPadding: 1.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.15,
          textColor: [30, 41, 59],
        },
        headStyles: {
          fillColor: [15, 110, 86],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7,
        },
      });
    }

    const safeFilename = `Goat-${goat.tag_number || 'Record'}-Information.pdf`;
    doc.save(safeFilename);
    return true;
  } catch (err) {
    console.error('Failed to export Goat Information PDF:', err);
    return false;
  }
};

const calculateAgeSimple = (dobString?: string): string => {
  if (!dobString) return '—';
  const birth = new Date(dobString);
  if (isNaN(birth.getTime())) return '—';
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months--;
  if (months < 0) return 'Newborn';
  if (months < 1) {
    const days = Math.floor((now.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
    return `${Math.max(1, days)} days`;
  }
  if (months < 12) return `${months} mos`;
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  return `${years} yrs${remainingMonths > 0 ? ` ${remainingMonths}m` : ''}`;
};

export interface SalesReportPDFOptions {
  sales: SaleRecord[];
  goats?: GoatRecord[];
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  dateStr?: string;
  periodStr?: string;
  filename?: string;
}

/**
 * Directly downloads the official Sales Report PDF document (.pdf)
 * matching exact template from user reference (image_a252565c.png):
 * - Direct file download (no HTML file, no print dialog)
 * - Header: [Logo] Lula Farm / farmlula7@gmail.com / Sidindi, Kenya | SALES REPORT / Date: ... / Period: ...
 * - Forest green dividing bar (#0e382c)
 * - 7 columns: NO | DATE | GOAT TAG | BUYER NAME | BUYING PRICE (KES) | SALE PRICE (KES) | PROFIT / LOSS (KES)
 * - Soft green fill for profit (#dcfce7), soft red fill for loss (#fee2e2)
 * - Blank grid rows padded up to at least 4 rows
 * - Totals footer row with pale green fill (#ecfdf5) and bold totals
 */
export const exportSalesReportPDF = (options: SalesReportPDFOptions): boolean => {
  try {
    const {
      sales,
      goats = [],
      farmName = 'Lula Farm',
      userEmail = 'farmlula7@gmail.com',
      farmLocation = 'Sidindi, Kenya',
      farmLogo,
      dateStr,
      periodStr,
      filename = 'sales_report',
    } = options;

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 14;
    const rightMargin = 14;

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

    const drawHeader = () => {
      // 1. Logo box on left
      const logoBoxX = leftMargin;
      const logoBoxY = 10;
      const logoBoxW = 14;
      const logoBoxH = 14;

      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2.5, 2.5, 'FD');

      if (farmLogo && farmLogo.startsWith('data:image')) {
        try {
          doc.addImage(farmLogo, 'PNG', logoBoxX + 1, logoBoxY + 1, logoBoxW - 2, logoBoxH - 2);
        } catch {
          doc.setTextColor(71, 85, 105);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
        }
      } else {
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
      }

      // 2. Farm Information
      const infoX = logoBoxX + logoBoxW + 4;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text(farmName, infoX, logoBoxY + 4.5);

      doc.setTextColor(13, 148, 136);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.text(userEmail, infoX, logoBoxY + 9);

      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(farmLocation, infoX, logoBoxY + 13);

      // 3. Document Title, Date & Period on Right
      const rightX = pageWidth - rightMargin;
      doc.setTextColor(14, 56, 44);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('SALES REPORT', rightX, logoBoxY + 4.5, { align: 'right' });

      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${formattedDate}`, rightX, logoBoxY + 9.2, { align: 'right' });

      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Period: ${formattedPeriod}`, rightX, logoBoxY + 13.5, { align: 'right' });

      // 4. Forest Green Divider Bar
      doc.setDrawColor(14, 56, 44);
      doc.setLineWidth(0.7);
      doc.line(leftMargin, 27, rightX, 27);
    };

    drawHeader();

    const goatMap = new Map(goats.map(g => [(g.tag_number || '').trim().toUpperCase(), g]));
    let totalBuying = 0;
    let totalSale = 0;

    const tableBody = sales.map((s, idx) => {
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

      const profitLossText = profitLoss >= 0 ? `+${profitLoss.toLocaleString()}` : `${profitLoss.toLocaleString()}`;

      return [
        String(idx + 1),
        dateText,
        cleanTag || s.goat_id,
        s.buyer_name || '—',
        buyingPrice > 0 ? buyingPrice.toLocaleString() : '0',
        salePrice.toLocaleString(),
        profitLossText,
      ];
    });

    // Pad blank rows up to at least 4 rows to match reference image template
    while (tableBody.length < 4) {
      tableBody.push(['', '', '', '', '', '', '']);
    }

    const totalProfitLoss = totalSale - totalBuying;
    const totalProfitLossText = totalProfitLoss >= 0 ? `+${totalProfitLoss.toLocaleString()}` : `${totalProfitLoss.toLocaleString()}`;

    autoTable(doc, {
      startY: 30,
      head: [['NO', 'DATE', 'GOAT TAG', 'BUYER NAME', 'BUYING PRICE\n(KES)', 'SALE PRICE\n(KES)', 'PROFIT / LOSS\n(KES)']],
      body: tableBody,
      foot: [[
        { content: 'TOTALS', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold', textColor: [14, 56, 44] } },
        { content: totalBuying.toLocaleString(), styles: { halign: 'right', fontStyle: 'bold', textColor: [14, 56, 44] } },
        { content: totalSale.toLocaleString(), styles: { halign: 'right', fontStyle: 'bold', textColor: [14, 56, 44] } },
        { content: totalProfitLossText, styles: { halign: 'right', fontStyle: 'bold', textColor: [14, 56, 44] } },
      ]],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: { top: 2.8, bottom: 2.8, left: 2.5, right: 2.5 },
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
        textColor: [15, 23, 42],
      },
      headStyles: {
        fillColor: [14, 56, 44],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        lineColor: [14, 56, 44],
        lineWidth: 0.15,
        valign: 'middle',
      },
      footStyles: {
        fillColor: [236, 253, 245], // #ecfdf5
        textColor: [14, 56, 44],
        fontStyle: 'bold',
        fontSize: 9,
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        valign: 'middle',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 }, // NO
        1: { halign: 'left', cellWidth: 32 }, // DATE
        2: { halign: 'left', fontStyle: 'bold', cellWidth: 32 }, // GOAT TAG
        3: { halign: 'left', cellWidth: 70 }, // BUYER NAME
        4: { halign: 'right', cellWidth: 41 }, // BUYING PRICE
        5: { halign: 'right', cellWidth: 41 }, // SALE PRICE
        6: { halign: 'right', fontStyle: 'bold', cellWidth: 41 }, // PROFIT / LOSS
      },
      didParseCell: (data) => {
        if (data.section === 'head') {
          if (data.column.index === 0) data.cell.styles.halign = 'center';
          else if (data.column.index >= 4) data.cell.styles.halign = 'right';
        }
        if (data.section === 'body') {
          if (data.column.index === 6) {
            const rawVal = String(data.cell.raw || '').trim();
            if (rawVal.startsWith('+')) {
              data.cell.styles.fillColor = [220, 252, 231]; // Soft green #dcfce7
              data.cell.styles.textColor = [21, 128, 61]; // #15803d
            } else if (rawVal.startsWith('-')) {
              data.cell.styles.fillColor = [254, 226, 226]; // Soft pink/red #fee2e2
              data.cell.styles.textColor = [185, 28, 28]; // #b91c1c
            }
          }
        }
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          drawHeader();
        }
        const totalPages = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `Page ${data.pageNumber} of ${totalPages}`,
          pageWidth / 2,
          pageHeight - 6,
          { align: 'center' }
        );
      },
      margin: { top: 30, left: leftMargin, right: rightMargin, bottom: 12 },
    });

    const dateSuffix = new Date().toISOString().split('T')[0];
    const safeFilename = `${filename || 'sales_report'}-${dateSuffix}.pdf`;
    doc.save(safeFilename);
    return true;
  } catch (err) {
    console.error('Failed to export Sales Report PDF directly:', err);
    return false;
  }
};

/**
 * Shared farm logo preloader matching Animal Profile export
 */
export const resolveFarmLogoDataUrl = async (farmLogo?: string): Promise<string | null> => {
  let logoDataUrl = await loadImageAsDataUrl(farmLogo);
  if (!logoDataUrl) {
    logoDataUrl = await loadImageAsDataUrl('/images/nav/profile.jpg');
  }
  if (!logoDataUrl) {
    logoDataUrl = await loadImageAsDataUrl('/lula-goat.png');
  }
  return logoDataUrl;
};

const drawBrandedDocumentHeader = (
  doc: jsPDF,
  opts: {
    farmName: string;
    userEmail: string;
    farmLocation: string;
    title: string;
    formattedDate: string;
    subtitle?: string;
    logoDataUrl: string | null;
    leftMargin: number;
    rightMargin: number;
  }
) => {
  const {
    farmName,
    userEmail,
    farmLocation,
    title,
    formattedDate,
    subtitle,
    logoDataUrl,
    leftMargin,
    rightMargin,
  } = opts;
  const pageWidth = doc.internal.pageSize.getWidth();
  const logoBoxX = leftMargin;
  const logoBoxY = 10;
  const logoBoxW = 14;
  const logoBoxH = 14;

  doc.setDrawColor(203, 213, 225); // #cbd5e1
  doc.setFillColor(248, 250, 252); // #f8fafc
  doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2.2, 2.2, 'FD');

  if (logoDataUrl && logoDataUrl.startsWith('data:image')) {
    try {
      const logoFormat = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoDataUrl, logoFormat, logoBoxX + 0.8, logoBoxY + 0.8, logoBoxW - 1.6, logoBoxH - 1.6);
    } catch {
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
    }
  } else {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('Logo', logoBoxX + logoBoxW / 2, logoBoxY + 8.5, { align: 'center' });
  }

  const infoX = logoBoxX + logoBoxW + 4;
  doc.setTextColor(15, 23, 42); // #0f172a
  doc.setFontSize(12.5);
  doc.setFont('helvetica', 'bold');
  doc.text(farmName || 'Lula Farm', infoX, logoBoxY + 4.5);

  doc.setTextColor(13, 148, 136); // #0d9488
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.text(userEmail || 'farmlula7@gmail.com', infoX, logoBoxY + 8.8);

  doc.setTextColor(100, 116, 139); // #64748b
  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.text(farmLocation || 'Sidindi, Kenya', infoX, logoBoxY + 12.8);

  const rightX = pageWidth - rightMargin;
  doc.setTextColor(14, 56, 44); // #0e382c
  doc.setFontSize(12.5);
  doc.setFont('helvetica', 'bold');
  doc.text(title.toUpperCase(), rightX, logoBoxY + 4.5, { align: 'right' });

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${formattedDate}`, rightX, logoBoxY + 9.2, { align: 'right' });

  if (subtitle) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.8);
    doc.text(subtitle, rightX, logoBoxY + 13.2, { align: 'right' });
  }

  // Forest green dividing bar (#0e382c)
  doc.setDrawColor(14, 56, 44);
  doc.setLineWidth(0.7);
  doc.line(leftMargin, 27, rightX, 27);
};

const stampDocumentFooters = (doc: jsPDF, farmName: string, leftMargin: number, rightMargin: number) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalPages = (doc as any).internal.getNumberOfPages();
  const year = new Date().getFullYear();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(leftMargin, pageHeight - 10, pageWidth - rightMargin, pageHeight - 10);

    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text(`© ${year} ${farmName || 'Lula Farm'}`, leftMargin, pageHeight - 5.5);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - rightMargin, pageHeight - 5.5, { align: 'right' });
  }
};

const getSemanticCellStyle = (raw: string): { fillColor: [number, number, number]; textColor: [number, number, number] } | null => {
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
    return { fillColor: [220, 252, 231], textColor: [21, 128, 61] }; // #dcfce7 / #15803d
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
    return { fillColor: [254, 226, 226], textColor: [185, 28, 28] }; // #fee2e2 / #b91c1c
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
    return { fillColor: [254, 243, 199], textColor: [146, 64, 14] }; // #fef3c7 / #92400e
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
    return { fillColor: [224, 242, 254], textColor: [3, 105, 161] }; // #e0f2fe / #0369a1
  }

  return null;
};

export interface BrandedPDFSection {
  sectionTitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  emptyMessage?: string;
  columnStyles?: Record<number, any>;
  totalsRow?: Array<string | { content: string; colSpan?: number; styles?: any }>;
  statusColumnIndexes?: number[];
  rightAlignColumnIndexes?: number[];
  centerAlignColumnIndexes?: number[];
}

export interface BrandedSectionPDFOptions {
  title: string;
  subtitle?: string;
  orientation?: 'portrait' | 'landscape';
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  filename: string;
  exportDateStr?: string;
  kpis?: Array<{ label: string; value: string }>;
  sections: BrandedPDFSection[];
}

/**
 * Branded multi-section or single-table PDF export matching Animal Profile & Herd Registry visual standards
 */
export const exportBrandedSectionPDF = async (options: BrandedSectionPDFOptions): Promise<boolean> => {
  try {
    const {
      title,
      subtitle,
      orientation = 'landscape',
      farmName = 'Lula Farm',
      userEmail = 'farmlula7@gmail.com',
      farmLocation = 'Sidindi, Kenya',
      farmLogo,
      filename,
      exportDateStr,
      kpis,
      sections,
    } = options;

    const logoDataUrl = await resolveFarmLogoDataUrl(farmLogo);

    const doc = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 14;
    const rightMargin = 14;
    const contentWidth = pageWidth - leftMargin - rightMargin;

    const now = new Date();
    const formattedDate =
      exportDateStr ||
      now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

    const headerOpts = {
      farmName,
      userEmail,
      farmLocation,
      title,
      formattedDate,
      subtitle,
      logoDataUrl,
      leftMargin,
      rightMargin,
    };

    drawBrandedDocumentHeader(doc, headerOpts);
    let currentY = 31;

    // Optional KPI strip matching crisp Animal Profile boxes
    if (kpis && kpis.length > 0) {
      const gap = 3;
      const boxCount = Math.min(kpis.length, 4);
      const boxWidth = (contentWidth - gap * (boxCount - 1)) / boxCount;
      const boxHeight = 13.5;

      kpis.slice(0, 4).forEach((kpi, idx) => {
        const bx = leftMargin + idx * (boxWidth + gap);
        doc.setDrawColor(203, 213, 225);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(bx, currentY, boxWidth, boxHeight, 1.8, 1.8, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(kpi.label.toUpperCase(), bx + 3, currentY + 4.8);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text(String(kpi.value), bx + 3, currentY + 10.6);
      });

      currentY += boxHeight + 5;
    }

    sections.forEach((sec, secIdx) => {
      if (currentY > pageHeight - 36 && secIdx > 0) {
        doc.addPage();
        drawBrandedDocumentHeader(doc, headerOpts);
        currentY = 31;
      }

      if (sec.sectionTitle) {
        doc.setTextColor(14, 56, 44);
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'bold');
        doc.text(`| ${sec.sectionTitle.toUpperCase()}`, leftMargin, currentY);
        currentY += 3;
      }

      const bodyRows =
        sec.rows.length > 0
          ? sec.rows.map(r => r.map(c => (c === undefined || c === null || c === '' ? '—' : String(c))))
          : [[sec.emptyMessage || 'No records match the current filters.', ...Array(Math.max(0, sec.headers.length - 1)).fill('')]];

      const colStyles: Record<number, any> = {
        0: { halign: 'center', cellWidth: sec.headers[0]?.toUpperCase() === 'NO' ? 11 : undefined },
        ...(sec.columnStyles || {}),
      };
      (sec.rightAlignColumnIndexes || []).forEach(cIdx => {
        colStyles[cIdx] = { ...(colStyles[cIdx] || {}), halign: 'right' };
      });
      (sec.centerAlignColumnIndexes || []).forEach(cIdx => {
        colStyles[cIdx] = { ...(colStyles[cIdx] || {}), halign: 'center' };
      });

      autoTable(doc, {
        startY: currentY,
        margin: { top: 31, left: leftMargin, right: rightMargin, bottom: 14 },
        head: [sec.headers.map(h => h.toUpperCase())],
        body: bodyRows,
        foot: sec.totalsRow ? [sec.totalsRow as any] : undefined,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: orientation === 'portrait' ? 7.4 : 7.8,
          cellPadding: { top: 2.1, bottom: 2.1, left: 2.2, right: 2.2 },
          lineColor: [203, 213, 225],
          lineWidth: 0.15,
          valign: 'middle',
          textColor: [15, 23, 42],
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [14, 56, 44],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: orientation === 'portrait' ? 7.4 : 7.8,
          lineColor: [14, 56, 44],
          lineWidth: 0.15,
          valign: 'middle',
        },
        footStyles: {
          fillColor: [236, 253, 245], // #ecfdf5
          textColor: [14, 56, 44],
          fontStyle: 'bold',
          fontSize: 8.2,
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          valign: 'middle',
        },
        columnStyles: colStyles,
        didParseCell: (data) => {
          if (data.section === 'head') {
            if ((sec.rightAlignColumnIndexes || []).includes(data.column.index)) {
              data.cell.styles.halign = 'right';
            } else if (
              data.column.index === 0 && sec.headers[0]?.toUpperCase() === 'NO' ||
              (sec.centerAlignColumnIndexes || []).includes(data.column.index)
            ) {
              data.cell.styles.halign = 'center';
            }
          }
          if (data.section === 'body' && sec.rows.length > 0) {
            if ((sec.statusColumnIndexes || []).includes(data.column.index)) {
              const rawVal = String(data.cell.raw || '');
              const semantic = getSemanticCellStyle(rawVal);
              if (semantic) {
                data.cell.styles.fillColor = semantic.fillColor;
                data.cell.styles.textColor = semantic.textColor;
                data.cell.styles.fontStyle = 'bold';
              }
            }
          }
        },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) {
            drawBrandedDocumentHeader(doc, headerOpts);
          }
        },
      });

      currentY = ((doc as any).lastAutoTable?.finalY || currentY + 25) + 6;
    });

    stampDocumentFooters(doc, farmName, leftMargin, rightMargin);

    const dateSuffix = now.toISOString().split('T')[0];
    const cleanBase = filename.replace(/\.pdf$/i, '');
    doc.save(`${cleanBase}-${dateSuffix}.pdf`);
    return true;
  } catch (err) {
    console.error('Failed to export Branded Section PDF:', err);
    return false;
  }
};

export interface MortalityPDFOptions {
  mortalities: Array<MortalityRecord | any>;
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  filename?: string;
  exportDateStr?: string;
}

/**
 * Branded Landscape PDF matching downloadMortalityExcel columns & coral Cause highlights
 */
export const exportMortalityPDF = async (options: MortalityPDFOptions): Promise<boolean> => {
  const {
    mortalities,
    farmName = 'Lula Farm',
    userEmail = 'farmlula7@gmail.com',
    farmLocation = 'Sidindi, Kenya',
    farmLogo,
    filename = 'mortality_registry',
    exportDateStr,
  } = options;

  if (!mortalities || mortalities.length === 0) return false;

  const rows = mortalities.map((m, idx) => {
    const rawTag = String(m.goat_id || m.tag_number || '').replace(/^#+/, '').trim() || '—';
    const causeVal = m.death_cause || m.cause || 'Unknown';
    const ageVal = m.death_age || m.age_at_death || '—';
    const wNum = m.death_weight_kg ?? m.weight_kg ?? m.weight;
    const wVal = wNum !== undefined && wNum !== null && Number(wNum) > 0 ? `${wNum} kg` : '—';
    const vetVal = m.death_examiner || m.vet_name || m.examiner || '—';
    const notesVal = m.post_mortem_notes || m.death_notes || m.sighting_notes || '—';
    return [
      idx + 1,
      rawTag,
      m.breed || '—',
      m.gender || '—',
      m.death_date || '—',
      causeVal,
      ageVal,
      wVal,
      vetVal,
      notesVal,
    ];
  });

  return exportBrandedSectionPDF({
    title: 'MORTALITY REGISTRY',
    subtitle: `${mortalities.length} recorded case(s)`,
    orientation: 'landscape',
    farmName,
    userEmail,
    farmLocation,
    farmLogo,
    filename,
    exportDateStr,
    sections: [
      {
        headers: ['NO', 'EAR TAG', 'BREED', 'GENDER', 'DATE', 'CAUSE', 'AGE AT DEATH', 'WEIGHT', 'VET', 'POST-MORTEM NOTES'],
        rows,
        statusColumnIndexes: [5],
        centerAlignColumnIndexes: [0, 4],
        rightAlignColumnIndexes: [7],
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 22, fontStyle: 'bold' },
          2: { cellWidth: 22 },
          3: { cellWidth: 18 },
          4: { cellWidth: 24, halign: 'center' },
          5: { cellWidth: 42 },
          6: { cellWidth: 24 },
          7: { cellWidth: 18, halign: 'right' },
          8: { cellWidth: 28 },
          9: { cellWidth: 'auto' },
        },
      },
    ],
  });
};

export interface ExpenditurePDFOptions {
  expenses: ExpenseRecord[];
  mortalities?: Array<{ date: string; goatTag: string; breed: string; cause: string; loss: number }>;
  currency?: string;
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmLogo?: string;
  periodStr?: string;
  filename?: string;
  exportDateStr?: string;
}

/**
 * Branded Portrait/Landscape PDF matching FarmReportModal Expenditure Audit & Animal Profile styling
 */
export const exportExpenditurePDF = async (options: ExpenditurePDFOptions): Promise<boolean> => {
  const {
    expenses,
    mortalities = [],
    currency = 'KES',
    farmName = 'Lula Farm',
    userEmail = 'farmlula7@gmail.com',
    farmLocation = 'Sidindi, Kenya',
    farmLogo,
    periodStr,
    filename = 'expenditure_report',
    exportDateStr,
  } = options;

  const operatingTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const mortalityTotal = mortalities.reduce((s, m) => s + (Number(m.loss) || 0), 0);
  const combinedTotal = operatingTotal + mortalityTotal;

  const expRows = expenses.map((e, idx) => [
    idx + 1,
    e.date || '—',
    e.category || 'Other',
    e.title || '—',
    e.receipt_number || '—',
    e.notes || '—',
    Number(e.amount || 0).toLocaleString(),
  ]);

  const sections: BrandedPDFSection[] = [
    {
      sectionTitle: 'OPERATING EXPENSES',
      headers: ['NO', 'DATE', 'CATEGORY', 'EXPENSE TITLE', 'RECEIPT / REF #', 'NOTES', `AMOUNT (${currency})`],
      rows: expRows,
      emptyMessage: 'No operating expenditure records logged.',
      rightAlignColumnIndexes: [6],
      centerAlignColumnIndexes: [0, 1],
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 25, halign: 'center' },
        2: { cellWidth: 28 },
        3: { cellWidth: 52, fontStyle: 'bold' },
        4: { cellWidth: 28 },
        5: { cellWidth: 'auto' },
        6: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      },
      totalsRow: [
        { content: 'TOTAL OPERATING OUTFLOWS', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: `${currency} ${operatingTotal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
      ],
    },
  ];

  if (mortalities.length > 0) {
    sections.push({
      sectionTitle: 'LIVESTOCK MORTALITY LOSS AUDIT',
      headers: ['NO', 'DATE', 'GOAT TAG', 'BREED', 'CAUSE OF DEATH', `RECORDED LOSS (${currency})`],
      rows: mortalities.map((m, idx) => [
        idx + 1,
        m.date || '—',
        m.goatTag || '—',
        m.breed || 'Goat',
        m.cause || 'Unspecified',
        Number(m.loss || 0).toLocaleString(),
      ]),
      statusColumnIndexes: [4],
      rightAlignColumnIndexes: [5],
      centerAlignColumnIndexes: [0, 1],
      totalsRow: [
        { content: 'TOTAL MORTALITY LOSS', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: `${currency} ${mortalityTotal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
      ],
    });
  }

  return exportBrandedSectionPDF({
    title: 'EXPENDITURE REPORT',
    subtitle: periodStr ? `Period: ${periodStr}` : `${expenses.length} operating expense(s)`,
    orientation: 'landscape',
    farmName,
    userEmail,
    farmLocation,
    farmLogo,
    filename,
    exportDateStr,
    kpis: [
      { label: 'Operating Expenses', value: `${currency} ${operatingTotal.toLocaleString()}` },
      { label: 'Mortality Losses', value: `${currency} ${mortalityTotal.toLocaleString()}` },
      { label: 'Total Outflows', value: `${currency} ${combinedTotal.toLocaleString()}` },
      { label: 'Entries Logged', value: String(expenses.length + mortalities.length) },
    ],
    sections,
  });
};

export interface SaleInvoicePDFOptions {
  sales: SaleRecord[];
  goats?: GoatRecord[];
  kids?: KidGrowthRecord[];
  invoiceNumber: string;
  invoiceDate: string;
  paymentStatus?: 'Paid' | 'Pending' | 'Partial';
  paymentMethod?: string;
  buyerName: string;
  buyerPhone?: string;
  buyerEmail?: string;
  buyerLocation?: string;
  notes?: string;
  currency?: string;
  farmName?: string;
  userEmail?: string;
  farmLocation?: string;
  farmPhone?: string;
  farmLogo?: string;
  filename?: string;
}

/**
 * Generates a buyer-facing branded PDF invoice (excludes internal purchase price / profit).
 */
export const exportSaleInvoicePDF = async (options: SaleInvoicePDFOptions): Promise<boolean> => {
  try {
    const {
      sales,
      goats = [],
      kids = [],
      invoiceNumber,
      invoiceDate,
      paymentStatus = 'Paid',
      paymentMethod = 'Cash',
      buyerName,
      buyerPhone,
      buyerEmail,
      buyerLocation,
      notes,
      currency = 'KES',
      farmName = 'Lula Farm',
      userEmail = '',
      farmLocation = '',
      farmPhone = '',
      farmLogo,
      filename,
    } = options;

    if (!sales || sales.length === 0) return false;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const leftMargin = 14;
    const rightMargin = 14;
    const pageWidth = doc.internal.pageSize.getWidth();
    const contentWidth = pageWidth - leftMargin - rightMargin;
    const rightX = pageWidth - rightMargin;

    const logoDataUrl = await resolveFarmLogoDataUrl(farmLogo);

    // Custom header matching reference invoice: logo + farm info on left, INVOICE only on right
    const headerTopY = 12;
    const logoSize = 16;
    let textStartX = leftMargin;
    if (logoDataUrl) {
      try {
        const format = logoDataUrl.includes('image/png') ? 'PNG' : logoDataUrl.includes('image/webp') ? 'WEBP' : 'JPEG';
        doc.addImage(logoDataUrl, format, leftMargin, headerTopY, logoSize, logoSize);
        textStartX = leftMargin + logoSize + 4;
      } catch {
        // Ignore invalid logo format
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(14, 56, 44);
    doc.text(farmName || 'Lula Farm', textStartX, headerTopY + 5.5);

    const contactLine = [userEmail, farmPhone].filter(Boolean).join('  |  ');
    if (contactLine) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 110, 86);
      doc.text(contactLine, textStartX, headerTopY + 10.5);
    }

    if (farmLocation) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(farmLocation, textStartX, headerTopY + 15);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(14, 56, 44);
    doc.text('INVOICE', rightX, headerTopY + 8, { align: 'right' });

    const dividerY = headerTopY + logoSize + 5;
    doc.setDrawColor(14, 56, 44);
    doc.setLineWidth(0.5);
    doc.line(leftMargin, dividerY, rightX, dividerY);

    // Two rounded meta cards: BILL TO (left) and Invoice No. / Invoice Date (right)
    const metaTopY = dividerY + 6;
    const billBoxW = contentWidth * 0.56;
    const metaBoxX = leftMargin + billBoxW + 6;
    const metaBoxW = contentWidth - billBoxW - 6;

    const extraBuyerLines: string[] = [];
    if (buyerPhone?.trim()) extraBuyerLines.push(buyerPhone.trim());
    if (buyerEmail?.trim()) extraBuyerLines.push(buyerEmail.trim());
    if (buyerLocation?.trim()) extraBuyerLines.push(buyerLocation.trim());
    const boxHeight = Math.max(24, 18 + extraBuyerLines.length * 4.5);

    doc.setFillColor(246, 250, 248);
    doc.setDrawColor(209, 229, 221);
    doc.setLineWidth(0.35);
    doc.roundedRect(leftMargin, metaTopY, billBoxW, boxHeight, 2.2, 2.2, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 110, 86);
    doc.text('BILL TO', leftMargin + 4.5, metaTopY + 6);

    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(buyerName || 'Customer', leftMargin + 4.5, metaTopY + 13);

    if (extraBuyerLines.length > 0) {
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      extraBuyerLines.forEach((line, i) => {
        doc.text(line, leftMargin + 4.5, metaTopY + 18 + i * 4.4);
      });
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(metaBoxX, metaTopY, metaBoxW, boxHeight, 2.2, 2.2, 'FD');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Invoice No.', metaBoxX + 4.5, metaTopY + 8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(invoiceNumber, metaBoxX + metaBoxW - 4.5, metaTopY + 8, { align: 'right' });

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('Invoice Date', metaBoxX + 4.5, metaTopY + 15);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(invoiceDate, metaBoxX + metaBoxW - 4.5, metaTopY + 15, { align: 'right' });

    const findGoat = (ref: string) => {
      const clean = (ref || '').trim().toUpperCase();
      return goats.find(
        g =>
          (g.tag_number || '').trim().toUpperCase() === clean ||
          g.id === ref ||
          (g.name && g.name.trim().toUpperCase() === clean)
      );
    };

    const findKid = (ref: string) => {
      const clean = (ref || '').trim().replace(/^#+/, '').toUpperCase();
      return kids.find(
        k =>
          (k.kid_tag || '').trim().replace(/^#+/, '').toUpperCase() === clean ||
          k.id === ref ||
          (k.kid_name && k.kid_name.trim().toUpperCase() === clean)
      );
    };

    const tableRows = sales.map((s, idx) => {
      const goat = findGoat(s.goat_id);
      const kid = !goat ? findKid(s.goat_id) : undefined;
      const tag = goat?.tag_number || kid?.kid_tag || s.goat_id || '—';
      const desc = goat?.name
        ? `${goat.name} (${s.sale_date || invoiceDate})`
        : kid
        ? `${kid.kid_name || 'Kid'} (${s.sale_date || invoiceDate})`
        : `Livestock Sale (${s.sale_date || invoiceDate})`;
      const breedSex = goat
        ? [goat.breed, goat.gender].filter(Boolean).join(' / ') || 'Goat'
        : kid
        ? [kid.breed, kid.gender].filter(Boolean).join(' / ') || 'Kid'
        : s.group || 'Goat';
      const price = Number(s.price) || 0;
      const formattedPrice = price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return [
        String(idx + 1),
        tag,
        desc,
        breedSex,
        '1',
        formattedPrice,
        formattedPrice,
      ];
    });

    const subtotal = sales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const formattedSubtotal = subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    autoTable(doc, {
      startY: metaTopY + boxHeight + 7,
      margin: { left: leftMargin, right: rightMargin },
      head: [['NO', 'TAG / ID', 'DESCRIPTION', 'BREED / SEX', 'QTY', `UNIT PRICE (${currency})`, `AMOUNT (${currency})`]],
      body: tableRows,
      theme: 'grid',
      headStyles: {
        fillColor: [14, 56, 44],
        textColor: [255, 255, 255],
        fontSize: 7.4,
        fontStyle: 'bold',
        halign: 'left',
        cellPadding: 3,
        lineColor: [14, 56, 44],
        lineWidth: 0.2,
      },
      bodyStyles: {
        fillColor: [255, 255, 255],
        fontSize: 8.2,
        textColor: [30, 41, 59],
        cellPadding: 3.3,
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'left' },
        1: { cellWidth: 23, fontStyle: 'bold' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 33 },
        4: { cellWidth: 12, halign: 'left' },
        5: { cellWidth: 32, halign: 'right' },
        6: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'head' && (data.column.index === 5 || data.column.index === 6)) {
          data.cell.styles.halign = 'right';
        }
      },
    });

    const cursorY = ((doc as any).lastAutoTable?.finalY || metaTopY + boxHeight + 25) + 7;

    const totalsBoxW = 78;
    const totalsX = rightX - totalsBoxW;

    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Subtotal', totalsX + 3, cursorY + 4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${currency} ${formattedSubtotal}`, rightX - 3, cursorY + 4, { align: 'right' });

    doc.setFillColor(14, 56, 44);
    doc.roundedRect(totalsX, cursorY + 8, totalsBoxW, 11, 2, 2, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('TOTAL', totalsX + 4, cursorY + 15);
    doc.text(`${currency} ${formattedSubtotal}`, rightX - 4, cursorY + 15, { align: 'right' });

    const safeInv = (invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
    doc.save(`${filename || safeInv}.pdf`);
    return true;
  } catch (err) {
    console.error('Failed to export sale invoice PDF:', err);
    return false;
  }
};



