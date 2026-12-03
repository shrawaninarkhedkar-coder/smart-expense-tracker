// Static reference rates relative to 1 USD (swap with live FX provider in production)
const RATES_PER_USD: Record<string, number> = {
  USD: 1,
  INR: 83.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 151.0,
  CAD: 1.38,
  AUD: 1.53,
  SGD: 1.34,
};

export const SUPPORTED_CURRENCIES = Object.keys(RATES_PER_USD);

export function convertCurrency(amount: number, fromCurrency: string, toCurrency: string): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return Number(amount.toFixed(2));

  const fromRate = RATES_PER_USD[from] ?? 1;
  const toRate = RATES_PER_USD[to] ?? 1;
  const inUsd = amount / fromRate;
  return Number((inUsd * toRate).toFixed(2));
}

export function getFxRates(): Record<string, number> {
  return { ...RATES_PER_USD };
}
