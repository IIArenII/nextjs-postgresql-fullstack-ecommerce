/** The price a customer pays: discounted prices are rounded to whole dollars. */
export function getFinalPrice(price: unknown, discountPercent?: number | null): number {
  const original = Number(price);
  return discountPercent && discountPercent > 0
    ? Math.round(original * (1 - discountPercent / 100))
    : original;
}

export function formatCurrencyUSD(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(n);
}

