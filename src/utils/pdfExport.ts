/**
 * Utility to export records tables as formatted PDF documents,
 * directly downloading binary .pdf files matching exact user specification.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GoatRecord, SaleRecord } from '../types';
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

    // 2. Resolve and preload Goat/Breed Photo
    const isKid = Boolean(goat.dob && (Date.now() - new Date(goat.dob).getTime()) < 180 * 24 * 60 * 60 * 1000);
    const defaultPhoto = isKid
      ? '/images/nav/breeding.jpg'
      : goat.gender === 'Female'
      ? '/images/nav/doe.jpg'
      : '/images/landing_hero_goat.jpg';
    let photoDataUrl = await loadImageAsDataUrl(goatPhoto || goat.photo_url);
    if (!photoDataUrl) {
      photoDataUrl = await loadImageAsDataUrl(defaultPhoto);
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const leftMargin = 12;
    const rightMargin = 12;
    const contentWidth = pageWidth - leftMargin - rightMargin;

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

    // 2. IDENTITY Section
    drawSectionTitle('IDENTITY', currentY);
    currentY += 3;

    // Photo Box (Left)
    const photoBoxW = 28;
    const photoBoxH = 34;
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);

    if (photoDataUrl) {
      try {
        doc.roundedRect(leftMargin, currentY, photoBoxW, photoBoxH, 1.5, 1.5, 'FD');
        const photoFormat = photoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(photoDataUrl, photoFormat, leftMargin + 0.6, currentY + 0.6, photoBoxW - 1.2, photoBoxH - 1.2);
      } catch {
        doc.setLineDashPattern([1.5, 1], 0);
        doc.rect(leftMargin, currentY, photoBoxW, photoBoxH, 'FD');
        doc.setLineDashPattern([], 0);
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.text('Photo', leftMargin + photoBoxW / 2, currentY + photoBoxH / 2, { align: 'center' });
      }
    } else {
      doc.setLineDashPattern([1.5, 1], 0);
      doc.rect(leftMargin, currentY, photoBoxW, photoBoxH, 'FD');
      doc.setLineDashPattern([], 0);
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Photo', leftMargin + photoBoxW / 2, currentY + photoBoxH / 2, { align: 'center' });
    }

    // Key-Value Grid (Right)
    const gridX = leftMargin + photoBoxW + 3;
    const identityBody = [
      ['Ear tag', goat.tag_number || '—', 'Group', String(goat.group || '—')],
      ['Breed', goat.breed || '—', 'Gender', goat.gender || '—'],
      ['Date of birth', goat.dob || '—', 'Age', goat.dob ? calculateAgeSimple(goat.dob) : '—'],
      ['Status', goat.status || 'Active', 'Origin', goat.seller_name || 'Born on farm'],
      ['Dam', goat.dam_tag || '—', 'Sire', goat.sire_tag || '—'],
    ];

    autoTable(doc, {
      startY: currentY,
      margin: { left: gridX, right: rightMargin },
      body: identityBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.6,
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        valign: 'middle',
      },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [51, 65, 85], cellWidth: 24, fillColor: [248, 250, 252] },
        1: { textColor: [15, 23, 42], cellWidth: 52 },
        2: { fontStyle: 'bold', textColor: [51, 65, 85], cellWidth: 24, fillColor: [248, 250, 252] },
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
        headStyles: { fillColor: [14, 56, 44], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2 },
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
        headStyles: { fillColor: [14, 56, 44], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    // 3. WEIGHT RECORD Section
    drawSectionTitle('WEIGHT RECORD', currentY);
    currentY += 2.5;

    const weightRows = weightRecords.map(w => [
      String(w.no),
      w.date,
      w.weight,
      w.change,
      w.dailyGain,
    ]);
    while (weightRows.length < 4) {
      weightRows.push(['', '', '', '', '']);
    }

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
        fillColor: [14, 56, 44],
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

    // 4. HEALTH RECORDS Section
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
    while (healthRows.length < 5) {
      healthRows.push(['', '', '', '', '', '', '']);
    }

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
        fillColor: [14, 56, 44],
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

    // Page break check for BREEDING RECORDS
    if (currentY > pageHeight - 75) {
      doc.addPage();
      drawHeader(10);
      currentY = 29;
    }

    // 5. BREEDING RECORDS Section
    drawSectionTitle('BREEDING RECORDS', currentY);
    currentY += 2.5;

    const breedingRows = breedingRecords.map(b => [
      String(b.no),
      b.date,
      b.stage,
      b.partnerTag,
      b.details,
      b.expectedKidding,
    ]);
    while (breedingRows.length < 3) {
      breedingRows.push(['', '', '', '', '', '']);
    }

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
        fillColor: [14, 56, 44],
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

    currentY = (doc as any).lastAutoTable.finalY + 3.5;

    // Sub-title: Kids born
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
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
    while (kidsRows.length < 3) {
      kidsRows.push(['', '', '', '', '', '']);
    }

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
        fillColor: [14, 56, 44],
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

    // 6. Optional MILK PRODUCTION RECORD Section
    if (milkRecords && milkRecords.length > 0) {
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
          fillColor: [14, 56, 44],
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


