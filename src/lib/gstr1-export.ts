// GSTR-1 Export Utility
// Generates CSV files in GSTR-1 format sections: B2B, B2CS, B2CL, and Document Summary

import { format } from 'date-fns';

interface SaleRecord {
  id: string;
  invoice_number?: string | null;
  created_at: string;
  customer_id?: string | null;
  subtotal: number;
  tax_amount?: number | null;
  total_amount: number;
  payment_status?: string | null;
  sale_items?: Array<{
    product_name: string;
    product_id: string;
    quantity: number;
    unit_price: number;
    total: number;
    tax_amount?: number | null;
  }>;
}

interface ProductRecord {
  id: string;
  name: string;
  hsn_code?: string | null;
  tax_rate?: number | null;
  unit?: string | null;
}

interface CustomerRecord {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  state?: string | null;
  gst_number?: string | null;
}

interface GSTR1ExportOptions {
  sales: SaleRecord[];
  customers: CustomerRecord[];
  shopState: string | null;
  shopGst: string | null;
  shopName: string | null;
  products: ProductRecord[];
  period: string;
}

// State code mapping for GSTR-1
const STATE_CODES: Record<string, string> = {
  'Andhra Pradesh': '37',
  'Arunachal Pradesh': '12',
  'Assam': '18',
  'Bihar': '10',
  'Chhattisgarh': '22',
  'Goa': '30',
  'Gujarat': '24',
  'Haryana': '06',
  'Himachal Pradesh': '02',
  'Jharkhand': '20',
  'Karnataka': '29',
  'Kerala': '32',
  'Madhya Pradesh': '23',
  'Maharashtra': '27',
  'Manipur': '14',
  'Meghalaya': '17',
  'Mizoram': '15',
  'Nagaland': '13',
  'Odisha': '21',
  'Punjab': '03',
  'Rajasthan': '08',
  'Sikkim': '11',
  'Tamil Nadu': '33',
  'Telangana': '36',
  'Tripura': '16',
  'Uttar Pradesh': '09',
  'Uttarakhand': '05',
  'West Bengal': '19',
  'Andaman & Nicobar Islands': '35',
  'Chandigarh': '04',
  'Dadra & Nagar Haveli and Daman & Diu': '26',
  'Delhi': '07',
  'Jammu & Kashmir': '01',
  'Ladakh': '38',
  'Lakshadweep': '31',
  'Puducherry': '34',
};

function getStateCode(stateName: string | null | undefined): string {
  if (!stateName) return '';
  return STATE_CODES[stateName] || '';
}

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// B2B: Business-to-Business invoices (customer has GSTIN)
function generateB2B(options: GSTR1ExportOptions): string {
  const { sales, customers, shopState } = options;
  const customerMap = new Map(customers.map(c => [c.id, c]));

  const headers = [
    'GSTIN/UIN of Recipient',
    'Receiver Name',
    'Invoice Number',
    'Invoice Date',
    'Invoice Value',
    'Place of Supply',
    'Reverse Charge',
    'Applicable % of Tax Rate',
    'Invoice Type',
    'E-Commerce GSTIN',
    'Rate',
    'Taxable Value',
    'Cess Amount',
  ].join(',');

  const rows: string[] = [];

  sales.forEach(sale => {
    if (!sale.customer_id) return;
    const customer = customerMap.get(sale.customer_id);
    if (!customer) return;
    // B2B requires GSTIN — skip if no GST number
    // For now include all customers with state info as placeholder
    const customerGst = (customer as any).gst_number || '';
    if (!customerGst) return;

    const invoiceDate = format(new Date(sale.created_at), 'dd-MMM-yy');
    const placeOfSupply = customer.state
      ? `${getStateCode(customer.state)}-${customer.state}`
      : '';
    const isInterState = shopState && customer.state && customer.state !== shopState;
    const taxAmount = Number(sale.tax_amount || 0);
    const subtotal = Number(sale.subtotal || 0);
    const taxRate = subtotal > 0 ? ((taxAmount / subtotal) * 100).toFixed(0) : '0';

    rows.push([
      escapeCSV(customerGst),
      escapeCSV(customer.name),
      escapeCSV(sale.invoice_number || sale.id.slice(0, 8)),
      invoiceDate,
      Number(sale.total_amount).toFixed(2),
      escapeCSV(placeOfSupply),
      'N',
      '',
      'Regular',
      '',
      taxRate,
      subtotal.toFixed(2),
      '0',
    ].join(','));
  });

  return `${headers}\n${rows.join('\n')}`;
}

// B2CS: B2C Small (intra-state supplies, value ≤ ₹2.5 lakh)
function generateB2CS(options: GSTR1ExportOptions): string {
  const { sales, customers, shopState } = options;
  const customerMap = new Map(customers.map(c => [c.id, c]));

  const headers = [
    'Type',
    'Place of Supply',
    'Applicable % of Tax Rate',
    'Rate',
    'Taxable Value',
    'Cess Amount',
    'E-Commerce GSTIN',
  ].join(',');

  // Aggregate by state + rate
  const aggregated: Record<string, { taxable: number; rate: string; state: string; type: string }> = {};

  sales.forEach(sale => {
    const customer = sale.customer_id ? customerMap.get(sale.customer_id) : null;
    const customerGst = customer ? (customer as any).gst_number : null;
    if (customerGst) return; // Skip B2B sales

    const customerState = customer?.state || shopState || 'Unknown';
    const isInterState = shopState && customer?.state && customer.state !== shopState;
    
    // B2CS = intra-state OR inter-state ≤ ₹2.5 lakh
    if (isInterState && Number(sale.total_amount) > 250000) return; // This goes to B2CL

    const taxAmount = Number(sale.tax_amount || 0);
    const subtotal = Number(sale.subtotal || 0);
    const taxRate = subtotal > 0 ? ((taxAmount / subtotal) * 100).toFixed(0) : '0';
    const type = isInterState ? 'Inter-State' : 'Intra-State';
    const key = `${customerState}_${taxRate}_${type}`;

    if (!aggregated[key]) {
      aggregated[key] = { taxable: 0, rate: taxRate, state: customerState, type };
    }
    aggregated[key].taxable += subtotal;
  });

  const rows = Object.values(aggregated).map(row => {
    const placeOfSupply = `${getStateCode(row.state)}-${row.state}`;
    return [
      row.type === 'Inter-State' ? 'OE' : 'E',
      escapeCSV(placeOfSupply),
      '',
      row.rate,
      row.taxable.toFixed(2),
      '0',
      '',
    ].join(',');
  });

  return `${headers}\n${rows.join('\n')}`;
}

// B2CL: B2C Large (inter-state supplies > ₹2.5 lakh)
function generateB2CL(options: GSTR1ExportOptions): string {
  const { sales, customers, shopState } = options;
  const customerMap = new Map(customers.map(c => [c.id, c]));

  const headers = [
    'Invoice Number',
    'Invoice Date',
    'Invoice Value',
    'Place of Supply',
    'Applicable % of Tax Rate',
    'Rate',
    'Taxable Value',
    'Cess Amount',
    'E-Commerce GSTIN',
  ].join(',');

  const rows: string[] = [];

  sales.forEach(sale => {
    const customer = sale.customer_id ? customerMap.get(sale.customer_id) : null;
    const customerGst = customer ? (customer as any).gst_number : null;
    if (customerGst) return; // B2B
    if (!customer?.state || !shopState || customer.state === shopState) return; // Not inter-state
    if (Number(sale.total_amount) <= 250000) return; // Below threshold

    const invoiceDate = format(new Date(sale.created_at), 'dd-MMM-yy');
    const placeOfSupply = `${getStateCode(customer.state)}-${customer.state}`;
    const taxAmount = Number(sale.tax_amount || 0);
    const subtotal = Number(sale.subtotal || 0);
    const taxRate = subtotal > 0 ? ((taxAmount / subtotal) * 100).toFixed(0) : '0';

    rows.push([
      escapeCSV(sale.invoice_number || sale.id.slice(0, 8)),
      invoiceDate,
      Number(sale.total_amount).toFixed(2),
      escapeCSV(placeOfSupply),
      '',
      taxRate,
      subtotal.toFixed(2),
      '0',
      '',
    ].join(','));
  });

  return `${headers}\n${rows.join('\n')}`;
}

// Document Summary
function generateDocSummary(options: GSTR1ExportOptions): string {
  const { sales } = options;

  const headers = [
    'Nature of Document',
    'Sr. No. From',
    'Sr. No. To',
    'Total Number',
    'Cancelled',
  ].join(',');

  const invoiceNumbers = sales
    .map(s => s.invoice_number || s.id.slice(0, 8))
    .sort();

  const rows = [
    [
      'Invoices for outward supply',
      escapeCSV(invoiceNumbers[0] || ''),
      escapeCSV(invoiceNumbers[invoiceNumbers.length - 1] || ''),
      sales.length.toString(),
      '0',
    ].join(','),
  ];

  return `${headers}\n${rows.join('\n')}`;
}

// HSN Summary
function generateHSNSummary(options: GSTR1ExportOptions): string {
  const { sales, products } = options;
  const productMap = new Map(products.map(p => [p.id, p]));

  const headers = [
    'HSN',
    'Description',
    'UQC',
    'Total Quantity',
    'Total Value',
    'Taxable Value',
    'Integrated Tax Amount',
    'Central Tax Amount',
    'State/UT Tax Amount',
    'Cess Amount',
  ].join(',');

  // Aggregate by HSN code
  const hsnData: Record<string, {
    description: string;
    uqc: string;
    quantity: number;
    totalValue: number;
    taxableValue: number;
    taxAmount: number;
  }> = {};

  sales.forEach(sale => {
    (sale.sale_items as any[])?.forEach(item => {
      const product = productMap.get(item.product_id);
      const hsnCode = product?.hsn_code || 'NA';
      
      if (!hsnData[hsnCode]) {
        hsnData[hsnCode] = {
          description: item.product_name,
          uqc: product?.unit?.toUpperCase() || 'PCS',
          quantity: 0,
          totalValue: 0,
          taxableValue: 0,
          taxAmount: 0,
        };
      }

      hsnData[hsnCode].quantity += Number(item.quantity);
      hsnData[hsnCode].totalValue += Number(item.total);
      hsnData[hsnCode].taxableValue += Number(item.total) - Number(item.tax_amount || 0);
      hsnData[hsnCode].taxAmount += Number(item.tax_amount || 0);
    });
  });

  const rows = Object.entries(hsnData).map(([hsn, data]) => {
    const halfTax = data.taxAmount / 2;
    return [
      escapeCSV(hsn),
      escapeCSV(data.description),
      data.uqc,
      data.quantity.toString(),
      data.totalValue.toFixed(2),
      data.taxableValue.toFixed(2),
      '0', // IGST - simplified
      halfTax.toFixed(2),
      halfTax.toFixed(2),
      '0',
    ].join(',');
  });

  return `${headers}\n${rows.join('\n')}`;
}

export function exportGSTR1(options: GSTR1ExportOptions) {
  const sections = [
    { name: 'B2B', content: generateB2B(options) },
    { name: 'B2CS', content: generateB2CS(options) },
    { name: 'B2CL', content: generateB2CL(options) },
    { name: 'HSN_SUMMARY', content: generateHSNSummary(options) },
    { name: 'DOC_SUMMARY', content: generateDocSummary(options) },
  ];

  // Combine all sections into one CSV with section headers
  const combined = sections
    .map(s => {
      const sectionHeader = `\n--- ${s.name} ---`;
      return `${sectionHeader}\n${s.content}`;
    })
    .join('\n\n');

  const header = [
    `GSTR-1 Export`,
    `Generated: ${format(new Date(), 'dd-MMM-yyyy HH:mm')}`,
    `GSTIN: ${options.shopGst || 'Not Set'}`,
    `Business Name: ${options.shopName || 'Not Set'}`,
    `Period: ${options.period}`,
    '',
  ].join('\n');

  downloadCSV(header + combined, 'GSTR1_Report');
}

// Export individual sections as separate files
export function exportGSTR1Sections(options: GSTR1ExportOptions) {
  const timestamp = new Date().toISOString().split('T')[0];
  
  downloadCSV(generateB2B(options), `GSTR1_B2B_${timestamp}`);

  setTimeout(() => {
    downloadCSV(generateB2CS(options), `GSTR1_B2CS_${timestamp}`);
  }, 200);

  setTimeout(() => {
    downloadCSV(generateB2CL(options), `GSTR1_B2CL_${timestamp}`);
  }, 400);

  setTimeout(() => {
    downloadCSV(generateHSNSummary(options), `GSTR1_HSN_${timestamp}`);
  }, 600);

  setTimeout(() => {
    downloadCSV(generateDocSummary(options), `GSTR1_DOC_SUMMARY_${timestamp}`);
  }, 800);
}
