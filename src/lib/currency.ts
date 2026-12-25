import type { CurrencyCode } from '../types';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
  rateFromUSD: number; // Approximate reference exchange rate per 1 USD
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2, rateFromUSD: 84.5 },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2, rateFromUSD: 1.0 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2, rateFromUSD: 0.92 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2, rateFromUSD: 0.79 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0, rateFromUSD: 152.0 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2, rateFromUSD: 1.54 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2, rateFromUSD: 1.39 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2, rateFromUSD: 1.34 },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', decimals: 2, rateFromUSD: 3.67 },
};

export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  shouldConvert: boolean,
): number {
  if (!Number.isFinite(amount)) return 0;
  if (!shouldConvert || from === to) return amount;
  const fromRate = CURRENCIES[from]?.rateFromUSD ?? 1;
  const toRate = CURRENCIES[to]?.rateFromUSD ?? 1;
  return (amount / fromRate) * toRate;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; hideDecimalsIfWhole?: boolean },
): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR;
  const safe = Number.isFinite(amount) ? amount : 0;
  if (options?.compact && Math.abs(safe) >= 1000) {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(safe);
  }
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  const decimals = options?.hideDecimalsIfWhole && isWhole ? 0 : meta.decimals;
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatMoneyPdf(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR;
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return `${meta.code} ${formatted}`;
}
