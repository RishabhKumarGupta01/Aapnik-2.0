import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getInvoiceSettings } from '@/lib/invoice-settings';
import QRCode from 'qrcode';

export interface DetailedInvoiceData {
  // Shop
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  shopGst?: string;
  shopLogo?: string;
  shopState?: string;
  shopEmail?: string;
  shopPan?: string;
  shopUpiId?: string;

  // Customer
  customerName?: string;
  customerAddress?: string;
  contactPerson?: string;
  customerPhone?: string;
  customerGstin?: string;
  reverseCharge?: boolean;
  shipTo?: string;
  placeOfSupply?: string;

  // Invoice details
  invoiceType?: string;
  invoiceNumber: string;
  invoiceDate: string;
  challanNo?: string;
  challanDate?: string;
  poNo?: string;
  poDate?: string;
  lrNo?: string;
  ewayNo?: string;
  deliveryMode?: string;

  // Items
  items: Array<{
    name: string;
    hsnCode?: string;
    quantity: number;
    uom?: string;
    price: number;
    discount: number;
    discountType: '%' | 'Rs';
    taxRate: number;
    total: number;
  }>;

  // Totals
  totalTaxable: number;
  totalTax: number;
  tcsAmount?: number;
  extraDiscount?: number;
  roundOff?: number;
  grandTotal: number;
  totalInWords?: string;

  // Footer
  dueDate?: string;
  bankName?: string;
  bankIfsc?: string;
  bankAccount?: string;
  bankHolderName?: string;
  termsTitle?: string;
  termsDetail?: string;
  paymentType: string;
  paymentStatus: string;

  // Balance tracking
  receivedAmount?: number;
  previousBalance?: number;
  currentBalance?: number;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
};

import { CURRENCY_PREFIX, fmtCurrencyDecimal, sanitizePdfCurrency } from '@/lib/currency';

const INR = CURRENCY_PREFIX;
const currencyFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const sanitizePdfText = sanitizePdfCurrency;

const fmtCur = (n: number) => fmtCurrencyDecimal(n);

const generateQRCodeDataUrl = async (text: string): Promise<string | null> => {
  try {
    return await QRCode.toDataURL(text, { width: 200, margin: 1, errorCorrectionLevel: 'M' });
  } catch {
    return null;
  }
};

const loadImageAsDataUrl = async (url: string): Promise<{ dataUrl: string; width: number; height: number } | null> => {
  try {
    // Use fetch API to avoid CORS issues with Image element
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    // Get dimensions using Image element from the data URL (no CORS issue since it's a data URL)
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
      img.src = dataUrl;
    });
    return { dataUrl, width: img.width, height: img.height };
  } catch {
    return null;
  }
};

export const generateDetailedInvoicePDF = async (data: DetailedInvoiceData): Promise<void> => {
  const settings = getInvoiceSettings();
  // Apply defaults from settings if not provided in data
  const bankHolderName = data.bankHolderName || settings.defaultBankHolderName || undefined;
  const bankName = data.bankName || settings.defaultBankName || undefined;
  const bankIfsc = data.bankIfsc || settings.defaultBankIfsc || undefined;
  const bankAccount = data.bankAccount || settings.defaultBankAccount || undefined;
  const upiId = data.shopUpiId || settings.defaultUpiId || undefined;
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const halfWidth = contentWidth / 2;
  const accent = hexToRgb(settings.accentColor || '#7c3aed');
  let y = 12;

  // ─── TOP LINE: "TAX INVOICE" left, tagline right ───
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(data.invoiceType?.toUpperCase() || 'TAX INVOICE', margin, y);

  if (settings.footerNote) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(settings.footerNote, pageWidth - margin, y, { align: 'right' });
  }

  y += 6;
  // Accent line
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // ─── HEADER: Logo + Shop Info (left) | Invoice Details (right) ───
  const headerStartY = y;

  // Logo
  let logoEndX = margin;
  if (data.shopLogo && settings.showLogo) {
    const logoImg = await loadImageAsDataUrl(data.shopLogo);
    if (logoImg) {
      const logoH = 16;
      const logoW = (logoImg.width / logoImg.height) * logoH;
      doc.addImage(logoImg.dataUrl, 'PNG', margin, y, logoW, logoH);
      logoEndX = margin + logoW + 4;
    }
  }

  // Shop name & details
  const shopInfoX = logoEndX;
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(accent[0], accent[1], accent[2]);
  doc.text(data.shopName, shopInfoX, y + 5);
  doc.setTextColor(0);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  let shopY = y + 10;
  if (data.shopAddress) { doc.text(data.shopAddress, shopInfoX, shopY); shopY += 3.5; }
  if (data.shopGst && settings.showGstin) {
    doc.setFont('helvetica', 'bold'); doc.text('GSTIN: ', shopInfoX, shopY);
    const gstW = doc.getTextWidth('GSTIN: ');
    doc.setFont('helvetica', 'normal'); doc.text(data.shopGst, shopInfoX + gstW, shopY);
    shopY += 3.5;
  }
  if (data.shopPan) {
    doc.setFont('helvetica', 'bold'); doc.text('PAN: ', shopInfoX, shopY);
    doc.setFont('helvetica', 'normal'); doc.text(data.shopPan, shopInfoX + doc.getTextWidth('PAN: '), shopY);
    shopY += 3.5;
  }
  if (data.shopPhone) {
    doc.setFont('helvetica', 'bold'); doc.text('Mobile: ', shopInfoX, shopY);
    doc.setFont('helvetica', 'normal'); doc.text(data.shopPhone, shopInfoX + doc.getTextWidth('Mobile: '), shopY);
    shopY += 3.5;
  }
  if (data.shopEmail) {
    doc.setFont('helvetica', 'bold'); doc.text('Email: ', shopInfoX, shopY);
    doc.setFont('helvetica', 'normal'); doc.text(data.shopEmail, shopInfoX + doc.getTextWidth('Email: '), shopY);
    shopY += 3.5;
  }
  if (data.shopState) {
    doc.text(`State: ${data.shopState}`, shopInfoX, shopY);
    shopY += 3.5;
  }

  // Invoice details (right side) - table style
  const rightColX = margin + halfWidth + 10;
  const rightColWidth = halfWidth - 10;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', rightColX, headerStartY + 5);

  doc.setFontSize(7.5);
  let detY = headerStartY + 12;
  const detailPairs: [string, string][] = [
    ['Invoice No.', data.invoiceNumber],
    ['Invoice Date', data.invoiceDate],
  ];
  if (data.dueDate) detailPairs.push(['Due Date', data.dueDate]);
  if (data.poNo) detailPairs.push(['P.O. No.', data.poNo]);
  if (data.ewayNo) detailPairs.push(['E-way Bill No.', data.ewayNo]);
  if (data.lrNo) detailPairs.push(['Vehicle No.', data.lrNo]);
  if (data.challanNo) detailPairs.push(['Challan No.', data.challanNo]);
  if (data.deliveryMode) detailPairs.push(['Delivery Mode', data.deliveryMode]);

  detailPairs.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, rightColX, detY);
    doc.text(':', rightColX + 30, detY);
    doc.setFont('helvetica', 'bold');
    doc.text(value, pageWidth - margin, detY, { align: 'right' });
    detY += 4.5;
  });

  y = Math.max(shopY, detY) + 4;

  // Accent line
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 2;

  // ─── BILL TO / SHIP TO ───
  const billShipY = y;

  // Bill To header
  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.rect(margin, y, halfWidth - 2, 5, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255);
  doc.text('BILL TO', margin + 3, y + 3.5);
  doc.setTextColor(0);

  // Ship To header
  if (settings.showShipTo) {
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(margin + halfWidth + 2, y, halfWidth - 2, 5, 'F');
    doc.setTextColor(255);
    doc.text('SHIP TO', margin + halfWidth + 5, y + 3.5);
    doc.setTextColor(0);
  }

  y += 8;
  doc.setFontSize(8);
  
  // Bill To content
  let billY = y;
  if (data.customerName) {
    doc.setFont('helvetica', 'bold');
    doc.text(data.customerName, margin + 3, billY);
    billY += 4;
  }
  doc.setFont('helvetica', 'normal');
  if (data.customerAddress) {
    const addrLines = doc.splitTextToSize(data.customerAddress, halfWidth - 8);
    doc.text(addrLines, margin + 3, billY);
    billY += addrLines.length * 3.5;
  }
  if (data.customerPhone) { doc.text(`Mobile: ${data.customerPhone}`, margin + 3, billY); billY += 3.5; }
  if (data.customerGstin && settings.showGstin) { doc.text(`GSTIN: ${data.customerGstin}`, margin + 3, billY); billY += 3.5; }
  if (data.placeOfSupply) { doc.text(`State: ${data.placeOfSupply}`, margin + 3, billY); billY += 3.5; }

  // Ship To content
  let shipY = y;
  if (settings.showShipTo) {
    const shipToName = data.customerName || '';
    const shipToAddr = data.shipTo || data.customerAddress || '';
    if (shipToName) {
      doc.setFont('helvetica', 'bold');
      doc.text(shipToName, margin + halfWidth + 5, shipY);
      shipY += 4;
    }
    doc.setFont('helvetica', 'normal');
    if (shipToAddr) {
      const shipLines = doc.splitTextToSize(shipToAddr, halfWidth - 8);
      doc.text(shipLines, margin + halfWidth + 5, shipY);
      shipY += shipLines.length * 3.5;
    }
  }

  y = Math.max(billY, shipY) + 4;

  // ─── ITEMS TABLE ───
  const isInterState = data.shopState && data.placeOfSupply && data.shopState !== data.placeOfSupply;
  const showHsn = settings.showHsnCode;
  const hasDiscount = data.items.some(item => item.discount > 0);

  const headColumns = ['S.NO.', 'ITEMS'];
  if (showHsn) headColumns.push('HSN');
  headColumns.push('QTY', 'RATE');
  if (hasDiscount) headColumns.push('DISC.');
  headColumns.push('TAX', 'AMOUNT');
  const head = [headColumns];

  const body = data.items.map((item, i) => {
    const subtotal = item.price * item.quantity;
    const discAmt = item.discountType === '%' ? subtotal * item.discount / 100 : item.discount;
    const taxable = subtotal - discAmt;
    const taxAmt = taxable * (item.taxRate / 100);

    const taxDisplay = taxAmt > 0 ? `${item.taxRate}% | ${fmtCur(taxAmt)}` : '-';

    const discDisplay = item.discount > 0
      ? (item.discountType === '%'
        ? `${item.discount}% | ${fmtCur(discAmt)}`
        : fmtCur(item.discount))
      : '-';

    const row: string[] = [
      String(i + 1),
      sanitizePdfText(item.name),
    ];

    if (showHsn) row.push(sanitizePdfText(item.hsnCode || '-'));
    row.push(
      `${item.quantity} ${sanitizePdfText(item.uom || 'PCS')}`,
      fmtCur(item.price),
    );
    if (hasDiscount) row.push(discDisplay);
    row.push(
      taxDisplay,
      fmtCur(item.total),
    );

    return row;
  });

  // Subtotal row - calculate total discount
  const totalQty = data.items.reduce((s, i) => s + i.quantity, 0);
  const totalDiscount = data.items.reduce((s, item) => {
    const subtotal = item.price * item.quantity;
    return s + (item.discountType === '%' ? subtotal * item.discount / 100 : item.discount);
  }, 0);

  const subtotalRow: string[] = ['', 'SUBTOTAL'];
  if (showHsn) subtotalRow.push('');
  subtotalRow.push(String(totalQty), '');
  if (hasDiscount) subtotalRow.push(fmtCur(totalDiscount));
  subtotalRow.push(fmtCur(data.totalTax), fmtCur(data.grandTotal));

  // Calculate column indices for alignment
  let colIdx = 2;
  if (showHsn) colIdx++;
  const qtyCol = colIdx++;
  const rateCol = colIdx++;
  const discCol = hasDiscount ? colIdx++ : -1;
  const taxCol = colIdx++;
  const amtCol = colIdx++;

  const numericCellWidth = hasDiscount ? 22 : 24;
  const fixedWidth =
    10 + // S.No.
    (showHsn ? 14 : 0) +
    16 + // Qty
    numericCellWidth + // Rate
    (hasDiscount ? numericCellWidth : 0) +
    numericCellWidth + // Tax
    numericCellWidth; // Amount
  const itemCellWidth = Math.max(36, contentWidth - fixedWidth);

  const colStyles: Record<number, any> = {
    0: { cellWidth: 10, halign: 'center' },
    1: { cellWidth: itemCellWidth, overflow: 'linebreak' },
    [qtyCol]: { halign: 'center', cellWidth: 16 },
    [rateCol]: { halign: 'right', cellWidth: numericCellWidth },
    [taxCol]: { halign: 'right', cellWidth: numericCellWidth },
    [amtCol]: { halign: 'right', cellWidth: numericCellWidth },
  };

  if (showHsn) {
    colStyles[2] = { cellWidth: 14, halign: 'center' };
  }
  if (hasDiscount) {
    colStyles[discCol] = { halign: 'right', cellWidth: numericCellWidth };
  }

  const numericColumns = [qtyCol, rateCol, taxCol, amtCol, ...(hasDiscount ? [discCol] : [])];

  autoTable(doc, {
    startY: y,
    head,
    body: [...body, subtotalRow],
    theme: 'plain',
    tableWidth: contentWidth,
    margin: { left: margin, right: margin },
    headStyles: {
      fillColor: [245, 245, 245],
      textColor: [30, 30, 30],
      fontStyle: 'bold',
      fontSize: 8,
      lineWidth: 0.3,
      lineColor: [200, 200, 200],
      cellPadding: { top: 2.5, right: 2, bottom: 2.5, left: 2 },
    },
    styles: {
      fontSize: 8,
      cellPadding: { top: 2.5, right: 2, bottom: 2.5, left: 2 },
      lineColor: [220, 220, 220],
      lineWidth: 0.2,
      textColor: [25, 25, 25],
      valign: 'middle',
    },
    columnStyles: colStyles,
    didParseCell: (hookData) => {
      if (numericColumns.includes(hookData.column.index)) {
        hookData.cell.styles.font = 'courier';
      }

      if (hookData.row.index === body.length) {
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.fillColor = [245, 245, 245];
      }
    },
    didDrawPage: () => {
      doc.setDrawColor(accent[0], accent[1], accent[2]);
      doc.setLineWidth(0.8);
      doc.line(margin, y, pageWidth - margin, y);
    },
  });

  y = (doc as any).lastAutoTable.finalY;

  // Accent line after table
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // ─── BOTTOM SECTION: Left (Terms + Bank) | Right (Summary) ───
  const bottomStartY = y;
  const leftX = margin;
  const rightX = margin + halfWidth + 4;

  // === RIGHT SIDE: Tax Summary ===
  let rY = bottomStartY;
  doc.setFontSize(8);

  const summaryRow = (label: string, value: string, bold = false, drawLine = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(sanitizePdfText(label), rightX, rY);

    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.text(sanitizePdfText(value), pageWidth - margin, rY, { align: 'right' });

    if (drawLine) {
      rY += 1.5;
      doc.setDrawColor(180);
      doc.setLineWidth(0.3);
      doc.line(rightX, rY, pageWidth - margin, rY);
      rY += 3;
    } else {
      rY += 4.5;
    }
  };

  summaryRow('TAXABLE AMOUNT', fmtCur(data.totalTaxable));

  if (isInterState) {
    // Aggregate IGST by rate
    const taxByRate: Record<number, number> = {};
    data.items.forEach(item => {
      const sub = item.price * item.quantity;
      const disc = item.discountType === '%' ? sub * item.discount / 100 : item.discount;
      const taxable = sub - disc;
      const tax = taxable * (item.taxRate / 100);
      taxByRate[item.taxRate] = (taxByRate[item.taxRate] || 0) + tax;
    });
    Object.entries(taxByRate).forEach(([rate, amt]) => {
      if (Number(rate) > 0) summaryRow(`IGST @${rate}%`, fmtCur(amt as number));
    });
  } else {
    // CGST + SGST
    const taxByRate: Record<number, number> = {};
    data.items.forEach(item => {
      const sub = item.price * item.quantity;
      const disc = item.discountType === '%' ? sub * item.discount / 100 : item.discount;
      const taxable = sub - disc;
      const tax = taxable * (item.taxRate / 100);
      taxByRate[item.taxRate] = (taxByRate[item.taxRate] || 0) + tax;
    });
    Object.entries(taxByRate).forEach(([rate, amt]) => {
      if (Number(rate) > 0) {
        const halfRate = Number(rate) / 2;
        const halfAmt = (amt as number) / 2;
        summaryRow(`CGST @${halfRate}%`, fmtCur(halfAmt));
        summaryRow(`SGST @${halfRate}%`, fmtCur(halfAmt));
      }
    });
  }

  if (data.tcsAmount && data.tcsAmount !== 0) summaryRow('TCS', fmtCur(data.tcsAmount));
  if (data.extraDiscount && data.extraDiscount !== 0) summaryRow('Discount', `-${fmtCur(Math.abs(data.extraDiscount))}`);
  if (data.roundOff && data.roundOff !== 0) summaryRow('Round Off', `${INR} ${data.roundOff.toFixed(2)}`);

  summaryRow('TOTAL AMOUNT', fmtCur(data.grandTotal), true, true);

  // Received / Balance
  const received = data.receivedAmount ?? (data.paymentStatus === 'paid' ? data.grandTotal : 0);
  summaryRow('Received Amount', fmtCur(received));

  if (data.previousBalance !== undefined) {
    summaryRow('Previous Balance', fmtCur(data.previousBalance));
  }
  if (data.currentBalance !== undefined) {
    summaryRow('Current Balance', fmtCur(data.currentBalance));
  }

  // Amount in words
  if (data.totalInWords && settings.showAmountInWords) {
    rY += 2;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Total Amount (in words)', rightX + (halfWidth - 4) / 2, rY, { align: 'center' });
    rY += 4;
    doc.setFont('helvetica', 'normal');
    const wordLines = doc.splitTextToSize(data.totalInWords, halfWidth - 8);
    doc.text(wordLines, rightX + (halfWidth - 4) / 2, rY, { align: 'center' });
    rY += wordLines.length * 3.5 + 2;
  }

  // === LEFT SIDE: Bank Details + Terms ===
  let lY = bottomStartY;
  doc.setFontSize(8);

  // Bank Details (shown first for prominence)
  if (bankName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('BANK DETAILS', leftX, lY);
    lY += 5;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');

    const bankPairs: [string, string][] = [];
    if (bankHolderName) bankPairs.push(['A/C Holder:', bankHolderName]);
    bankPairs.push(['Bank:', bankName]);
    if (bankIfsc) bankPairs.push(['IFSC Code:', bankIfsc]);
    if (bankAccount) bankPairs.push(['Account No:', bankAccount]);

    bankPairs.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(label, leftX, lY);
      doc.setFont('helvetica', 'normal');
      doc.text(value, leftX + 22, lY);
      lY += 4;
    });
    lY += 2;
  }

  // UPI section with QR code (right after bank details)
  if (upiId) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('PAYMENT QR CODE', leftX, lY);
    lY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`UPI ID: ${upiId}`, leftX, lY);
    lY += 5;

    const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(data.shopName)}&am=${data.grandTotal.toFixed(2)}&cu=INR`;
    const qrDataUrl = await generateQRCodeDataUrl(upiUrl);
    if (qrDataUrl) {
      const qrSize = 28;
      doc.addImage(qrDataUrl, 'PNG', leftX, lY, qrSize, qrSize);
      lY += qrSize + 2;
      doc.setFontSize(6.5);
      doc.text('Scan to pay via UPI', leftX, lY);
      lY += 5;
    }
  }

  // Terms & Conditions (below bank + UPI)
  if (data.termsTitle || data.termsDetail) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(data.termsTitle || 'TERMS AND CONDITIONS', leftX, lY);
    lY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    if (data.termsDetail) {
      const termLines = doc.splitTextToSize(data.termsDetail, halfWidth - 4);
      doc.text(termLines, leftX, lY);
      lY += termLines.length * 3.5 + 2;
    }
  }

  y = Math.max(lY, rY) + 8;

  // ─── SIGNATURE ───
  if (settings.showSignatureLine) {
    if (y > pageHeight - 35) { doc.addPage(); y = 20; }

    if (settings.signatureImageUrl) {
      const sigImg = await loadImageAsDataUrl(settings.signatureImageUrl);
      if (sigImg) {
        const sigW = 35;
        const sigH = (sigImg.height / sigImg.width) * sigW;
        doc.addImage(sigImg.dataUrl, 'PNG', pageWidth - margin - 40, y - sigH + 5, sigW, sigH);
      }
    }

    doc.setDrawColor(150);
    doc.line(pageWidth - margin - 45, y + 8, pageWidth - margin, y + 8);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text(settings.signatureLabel || 'Authorized Signatory', pageWidth - margin - 22, y + 13, { align: 'center' });
  }

  doc.save(`Invoice_${data.invoiceNumber}.pdf`);
};
