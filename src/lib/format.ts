/**
 * Money formatting shared by every page so amounts always render in the
 * workspace's own `Organization.currency` instead of a hardcoded one.
 *
 * `Organization.currency` is a free-form string in the schema, so an invalid or
 * empty code must never throw at render time. Both helpers degrade to plain
 * number formatting instead.
 */
export function formatMoney(
  currency: string,
  value: unknown,
  options: { maximumFractionDigits?: number; minimumFractionDigits?: number } = {},
): string {
  // Accepts numbers, strings and Prisma.Decimal values.
  const amount = value == null ? 0 : Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const maximumFractionDigits = options.maximumFractionDigits ?? 0;
  // Only set a minimum when the caller asked for one, so the currency's own
  // default (2 for USD, 0 for NGN) still applies.
  const fraction =
    options.minimumFractionDigits === undefined
      ? { maximumFractionDigits }
      : {
          maximumFractionDigits,
          minimumFractionDigits: Math.min(
            options.minimumFractionDigits,
            maximumFractionDigits,
          ),
        };

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      ...fraction,
    }).format(safeAmount);
  } catch {
    return new Intl.NumberFormat("en-NG", fraction).format(safeAmount);
  }
}

/** The bare symbol for a currency code, e.g. "₦" for NGN, falling back to the code. */
export function currencySymbol(currency: string): string {
  try {
    const part = new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
    })
      .formatToParts(0)
      .find((piece) => piece.type === "currency");
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}
