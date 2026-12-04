/**
 * Integer-paise display formatters (en-IN).
 * HARD RULE: All monetary values in state and API payloads remain integer paise.
 * Convert to rupees strictly at display time.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Format integer paise as ₹1,23,456.78 (or whole rupees when showDecimals=false). */
export function formatPaise(paise: number, showDecimals = true): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const rupees = safePaise / 100;
  return showDecimals ? inrFormatter.format(rupees) : inrWholeFormatter.format(rupees);
}

/** Format integer paise with explicit +/- sign for cashflow deltas and ledger rows. */
export function formatSignedPaise(
  paise: number,
  direction?: 'credit' | 'debit' | null,
  showDecimals = true,
): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  if (direction === 'credit') {
    return `+${formatPaise(Math.abs(safePaise), showDecimals)}`;
  }
  if (direction === 'debit') {
    return `−${formatPaise(Math.abs(safePaise), showDecimals)}`;
  }
  if (safePaise > 0) {
    return `+${formatPaise(safePaise, showDecimals)}`;
  }
  if (safePaise < 0) {
    return `−${formatPaise(Math.abs(safePaise), showDecimals)}`;
  }
  return formatPaise(0, showDecimals);
}

/** Compact Indian notation (K / L / Cr) for chart axes and high-density summaries. */
export function formatPaiseCompact(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const sign = safePaise < 0 ? '−' : '';
  const absRupees = Math.abs(safePaise) / 100;

  if (absRupees >= 10_000_000) {
    return `${sign}₹${(absRupees / 10_000_000).toFixed(2)} Cr`;
  }
  if (absRupees >= 100_000) {
    return `${sign}₹${(absRupees / 100_000).toFixed(2)} L`;
  }
  if (absRupees >= 1_000) {
    return `${sign}₹${(absRupees / 1_000).toFixed(1)}K`;
  }
  return `${sign}₹${Math.round(absRupees)}`;
}

/** Parse a user-entered rupee string into integer paise without floating-point drift. */
export function rupeesToPaise(input: string | number): number {
  const raw = typeof input === 'number' ? String(input) : input.replace(/[₹,\s]/g, '').trim();
  if (!raw || !/^-?\d+(\.\d{0,2})?$/.test(raw)) {
    return NaN;
  }
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const paise = Number.parseInt(wholePart, 10) * 100 + Number.parseInt(paddedFrac, 10);
  return negative ? -paise : paise;
}
