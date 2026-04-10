import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtCurrency } from '@/lib/currency';

interface InvoiceData {
  invoiceNumber: string;
  date: string;
  shopName: string;
  shopAddress?: string;
  shopPhone?: string;
  shopGst?: string;
  shopLogo?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
    taxRate?: number;
    taxAmount?: number;
    total: number;
  }>;
  subtotal: number;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  notes?: string;
}

export const generateInvoicePDF = async (data: InvoiceData): Promise<void> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  let headerY = 20;
  
  // Shop Logo
  if (data.shopLogo) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject();
        img.src = data.shopLogo!;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', pageWidth / 2 - 10, 10, 20, 20);
      headerY = 35;
    } catch {
      // Skip logo if loading fails
    }
  }
  
  // Header
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text(data.shopName, pageWidth / 2, headerY, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  if (data.shopAddress) {
    doc.text(data.shopAddress, pageWidth / 2, headerY + 8, { align: 'center' });
  }
  if (data.shopPhone) {
    doc.text(`Phone: ${data.shopPhone}`, pageWidth / 2, headerY + 14, { align: 'center' });
  }
  if (data.shopGst) {
    doc.text(`GST: ${data.shopGst}`, pageWidth / 2, headerY + 20, { align: 'center' });
  }
  
  // Invoice Title
  const titleY = headerY + (data.shopGst ? 32 : data.shopPhone ? 26 : data.shopAddress ? 20 : 12);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', pageWidth / 2, titleY, { align: 'center' });
  
  // Invoice Details
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  
  const startY = titleY + 10;
  
  // Left side - Invoice details
  doc.text(`Invoice No: ${data.invoiceNumber}`, 14, startY);
  doc.text(`Date: ${data.date}`, 14, startY + 6);
  doc.text(`Payment: ${data.paymentMethod}`, 14, startY + 12);
  doc.text(`Status: ${data.paymentStatus}`, 14, startY + 18);
  
  // Right side - Customer details
  if (data.customerName) {
    doc.text('Bill To:', pageWidth - 80, startY);
    doc.setFont('helvetica', 'bold');
    doc.text(data.customerName, pageWidth - 80, startY + 6);
    doc.setFont('helvetica', 'normal');
    if (data.customerPhone) {
      doc.text(data.customerPhone, pageWidth - 80, startY + 12);
    }
    if (data.customerAddress) {
      const addressLines = doc.splitTextToSize(data.customerAddress, 60);
      doc.text(addressLines, pageWidth - 80, startY + 18);
    }
  }
  
  // Items Table
  const tableStartY = startY + 30;
  
  autoTable(doc, {
    startY: tableStartY,
    head: [['#', 'Item', 'Qty', 'Price', 'GST', 'Total']],
    body: data.items.map((item, index) => [
      (index + 1).toString(),
      item.name,
      item.quantity.toString(),
      fmtCurrency(item.unitPrice),
      item.taxRate ? `${item.taxRate}%` : '0%',
      fmtCurrency(item.total),
    ]),
    theme: 'striped',
    headStyles: {
      fillColor: [59, 130, 246],
      textColor: 255,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 9,
      cellPadding: 4,
    },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 35, halign: 'right' },
    },
  });
  
  // Get the final Y position after the table
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  
  // Summary
  const summaryX = pageWidth - 70;
  
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal:', summaryX, finalY);
  doc.text(fmtCurrency(data.subtotal), pageWidth - 14, finalY, { align: 'right' });
  
  if (data.discountAmount && data.discountAmount > 0) {
    doc.text('Discount:', summaryX, finalY + 6);
    doc.text(`-${fmtCurrency(data.discountAmount)}`, pageWidth - 14, finalY + 6, { align: 'right' });
  }
  
  if (data.taxAmount && data.taxAmount > 0) {
    doc.text('Tax:', summaryX, finalY + 12);
    doc.text(fmtCurrency(data.taxAmount), pageWidth - 14, finalY + 12, { align: 'right' });
  }
  
  // Total
  const totalY = finalY + (data.discountAmount ? 6 : 0) + (data.taxAmount ? 6 : 0) + 12;
  doc.setDrawColor(200);
  doc.line(summaryX - 5, totalY - 3, pageWidth - 14, totalY - 3);
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Total:', summaryX, totalY + 3);
  doc.text(fmtCurrency(data.totalAmount), pageWidth - 14, totalY + 3, { align: 'right' });
  
  // Notes
  if (data.notes) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Notes:', 14, totalY + 15);
    doc.text(data.notes, 14, totalY + 21);
  }
  
  // Footer
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.text('Thank you for your business!', pageWidth / 2, doc.internal.pageSize.getHeight() - 20, { align: 'center' });
  doc.text('This is a computer generated invoice.', pageWidth / 2, doc.internal.pageSize.getHeight() - 14, { align: 'center' });
  
  // Save the PDF
  doc.save(`Invoice_${data.invoiceNumber}.pdf`);
};

export const shareInvoiceWhatsApp = (data: InvoiceData, phoneNumber?: string): void => {
  const itemsList = data.items
    .map((item, i) => `${i + 1}. ${item.name} x${item.quantity} - ₹${item.total.toLocaleString()}`)
    .join('\n');
  
  const message = `
*${data.shopName}*
Invoice: ${data.invoiceNumber}
Date: ${data.date}

${data.customerName ? `Customer: ${data.customerName}\n` : ''}
*Items:*
${itemsList}

Subtotal: ₹${data.subtotal.toLocaleString()}
${data.discountAmount ? `Discount: -₹${data.discountAmount.toLocaleString()}\n` : ''}${data.taxAmount ? `Tax: ₹${data.taxAmount.toLocaleString()}\n` : ''}*Total: ₹${data.totalAmount.toLocaleString()}*

Payment: ${data.paymentMethod} (${data.paymentStatus})

Thank you for your business! 🙏
`.trim();

  const encodedMessage = encodeURIComponent(message);
  const phone = phoneNumber?.replace(/\D/g, '') || '';
  const whatsappUrl = phone 
    ? `https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${encodedMessage}`
    : `https://wa.me/?text=${encodedMessage}`;
  
  window.open(whatsappUrl, '_blank');
};
