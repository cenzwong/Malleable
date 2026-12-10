import { useState } from "react";
import type { AnnualAmortisationRow } from "../runtime/mortgage";
import { formatValue } from "./format";

export function AmortisationTable({ rows, compact = false }: { rows: AnnualAmortisationRow[]; compact?: boolean }) {
  const [showAll, setShowAll] = useState(false);
  if (rows.length === 0) return <div className="table-empty">Connect a schedule to preview the table.</div>;
  const visibleRows = compact ? rows.slice(0, 2) : showAll ? rows : rows.slice(0, 5);
  return (
    <>
      <div className="table-scroll" role="region" aria-label="Amortisation schedule" tabIndex={compact ? -1 : 0}>
        <table className={compact ? "amortisation-table amortisation-table--compact" : "amortisation-table"}>
          <thead>
            <tr><th scope="col">Year</th><th scope="col">Paid</th><th scope="col">Interest</th><th scope="col">Balance</th></tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.year}>
                <th scope="row">{row.year}</th>
                <td>{formatValue(row.paid, { format: "currency" })}</td>
                <td>{formatValue(row.interest, { format: "currency" })}</td>
                <td>{formatValue(row.balance, { format: "currency" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!compact && rows.length > 5 && (
        <button className="text-button table-toggle" type="button" onClick={() => setShowAll((value) => !value)}>
          {showAll ? "Show fewer years" : `Show all ${rows.length} years`}
        </button>
      )}
    </>
  );
}
