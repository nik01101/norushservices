const MAX_PRICE = 100_000;

/** "$1,200.50" is 1200.5, nothing is null, and what is not an amount is undefined. */
export function parsePrice(typed: string): number | null | undefined {
  const text = typed.replace(/[$,\s]/g, '');
  if (!text) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return undefined;
  const price = Number(text);
  return price <= MAX_PRICE ? price : undefined;
}

/** $120, or $85.50 when there are cents. */
export const money = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(Math.round(amount * 100) / 100) ? 0 : 2,
  }).format(amount);
