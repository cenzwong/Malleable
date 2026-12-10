import type { JsonValue } from "../graph/types";
import type { AnnualAmortisationRow } from "../runtime/mortgage";

export function readSchedule(value: JsonValue | undefined): AnnualAmortisationRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || Array.isArray(entry) || typeof entry !== "object") return [];
    const row = entry as Record<string, JsonValue>;
    if ([row.year, row.paid, row.principal, row.interest, row.balance].some((field) => typeof field !== "number")) return [];
    return [{
      year: row.year as number,
      paid: row.paid as number,
      principal: row.principal as number,
      interest: row.interest as number,
      balance: row.balance as number,
    }];
  });
}
