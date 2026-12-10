export interface ValueFormat {
  format?: "number" | "currency" | "percent";
  currency?: string;
  unit?: string;
}

export function formatValue(value: unknown, options: ValueFormat = {}): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  let formatted: string;
  if (options.format === "currency") {
    formatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: options.currency ?? "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } else {
    formatted = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
    if (options.format === "percent") formatted += "%";
  }
  if (options.unit) formatted += ` ${options.unit}`;
  return formatted;
}

export function currencyFormatter(currency = "USD"): Intl.NumberFormat {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 });
}

export function numberFormatter(): Intl.NumberFormat {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
}
