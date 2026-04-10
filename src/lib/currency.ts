/**
 * Centralized currency formatting utility.
 * Use `fmtCurrency` for PDF exports (avoids ₹ symbol which doesn't render in jsPDF).
 * Use `fmtCurrencyUI` for on-screen display (uses ₹ symbol).
 */

const CURRENCY_PREFIX = 'Rs.';

const indiaFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const indiaFormatterDecimal = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format for PDF output – e.g. "Rs. 1,23,456" */
export const fmtCurrency = (n: number): string =>
  `${CURRENCY_PREFIX} ${indiaFormatter.format(Number.isFinite(n) ? n : 0)}`;

/** Format for PDF output with decimals – e.g. "Rs. 1,23,456.00" */
export const fmtCurrencyDecimal = (n: number): string =>
  `${CURRENCY_PREFIX} ${indiaFormatterDecimal.format(Number.isFinite(n) ? n : 0)}`;

/** Format for UI display – e.g. "₹1,23,456" */
export const fmtCurrencyUI = (n: number): string =>
  `₹${indiaFormatter.format(Number.isFinite(n) ? n : 0)}`;

/** Sanitize text for PDF (replace ₹ with Rs.) */
export const sanitizePdfCurrency = (value: string): string =>
  value
    .replace(/₹/g, `${CURRENCY_PREFIX} `)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();

export { CURRENCY_PREFIX };
