// Centralized invoice settings with localStorage persistence

export interface InvoiceSettings {
  // Prefix / Postfix
  invoicePrefix: string;
  invoicePostfix: string;

  // Defaults
  defaultInvoiceType: string;
  defaultPaymentTerms: string;
  defaultTermsTitle: string;
  defaultTermsDetail: string;
  defaultBankHolderName: string;
  defaultBankName: string;
  defaultBankIfsc: string;
  defaultBankAccount: string;
  defaultUpiId: string;
  defaultDueDays: number;

  // Display options
  showLogo: boolean;
  showGstin: boolean;
  showHsnCode: boolean;
  showSignatureLine: boolean;
  signatureLabel: string;
  signatureImageUrl: string;
  showAmountInWords: boolean;
  showShipTo: boolean;
  footerNote: string;

  // Color accent (hex)
  accentColor: string;
}

const STORAGE_KEY = 'invoice_settings';
const getScopedStorageKey = (shopId?: string | null) =>
  shopId ? `${STORAGE_KEY}:${shopId}` : STORAGE_KEY;

export const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = {
  invoicePrefix: 'INV',
  invoicePostfix: '',
  defaultInvoiceType: 'Tax Invoice',
  defaultPaymentTerms: '',
  defaultTermsTitle: 'Terms and Conditions',
  defaultTermsDetail: '',
  defaultBankHolderName: '',
  defaultBankName: '',
  defaultBankIfsc: '',
  defaultBankAccount: '',
  defaultUpiId: '',
  defaultDueDays: 0,
  showLogo: true,
  showGstin: true,
  showHsnCode: true,
  showSignatureLine: true,
  signatureLabel: 'Authorized Signatory',
  signatureImageUrl: '',
  showAmountInWords: true,
  showShipTo: true,
  footerNote: 'This is a computer generated invoice.',
  accentColor: '#3b82f6',
};

const parseStoredSettings = (raw: string | null): InvoiceSettings | null => {
  if (!raw) return null;
  try {
    return { ...DEFAULT_INVOICE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return null;
  }
};

export const getInvoiceSettings = (shopId?: string | null): InvoiceSettings => {
  const scoped = parseStoredSettings(localStorage.getItem(getScopedStorageKey(shopId)));
  if (scoped) return scoped;

  const legacy = parseStoredSettings(localStorage.getItem(STORAGE_KEY));
  if (legacy) return legacy;

  return { ...DEFAULT_INVOICE_SETTINGS };
};

export const saveInvoiceSettings = (settings: InvoiceSettings, shopId?: string | null): void => {
  const normalized = { ...DEFAULT_INVOICE_SETTINGS, ...settings };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  if (shopId) {
    localStorage.setItem(getScopedStorageKey(shopId), JSON.stringify(normalized));
  }
};
