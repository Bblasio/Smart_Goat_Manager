/**
 * Utility to export records tables as formatted PDF documents,
 * directly downloading binary .pdf files matching exact user specification.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GoatRecord } from '../types';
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
