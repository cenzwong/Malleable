import type { AnnualAmortisationRow } from "../runtime/mortgage";
import { currencyFormatter } from "./format";

export function BalanceChart({ rows, compact = false }: { rows: AnnualAmortisationRow[]; compact?: boolean }) {
  if (rows.length === 0) return <div className="chart-empty">Connect a schedule to preview the balance.</div>;
  const initialBalance = rows.reduce((sum, row) => sum + row.principal, 0);
  const maxBalance = Math.max(initialBalance, 1);
  const rawTickStep = maxBalance / 8;
  const tickMagnitude = 10 ** Math.floor(Math.log10(rawTickStep));
  const normalizedTickStep = rawTickStep / tickMagnitude;
  const tickMultiplier = normalizedTickStep <= 1 ? 1
    : normalizedTickStep <= 2 ? 2
      : normalizedTickStep <= 2.5 ? 2.5
        : normalizedTickStep <= 5 ? 5 : 10;
  const tickStep = tickMultiplier * tickMagnitude;
  const axisMaximum = Math.ceil(maxBalance / tickStep) * tickStep;
  const maxYear = rows.at(-1)?.year ?? 1;
  const width = compact ? 240 : 720;
  const height = compact ? 86 : 280;
  const left = compact ? 5 : 72;
  const right = width - (compact ? 5 : 8);
  const top = compact ? 7 : 20;
  const bottom = height - (compact ? 7 : 42);
  const points = [
    { year: 0, balance: initialBalance },
    ...rows.map((row) => ({ year: row.year, balance: row.balance })),
  ].map((point) => ({
    x: left + point.year / maxYear * (right - left),
    y: bottom - point.balance / axisMaximum * (bottom - top),
  }));
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${right},${bottom} L${left},${bottom} Z`;
  const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const ticks = compact ? [] : Array.from({ length: Math.floor(axisMaximum / tickStep) + 1 }, (_, index) => {
    const value = index * tickStep;
    return { fraction: value / axisMaximum, value, y: bottom - value / axisMaximum * (bottom - top) };
  });
  const yearTicks = compact ? [] : [0, 0.25, 0.5, 0.75, 1].map((fraction) => ({
    fraction,
    year: Math.round(maxYear * fraction),
    x: left + fraction * (right - left),
  }));

  return (
    <svg
      className={compact ? "balance-chart balance-chart--compact" : "balance-chart"}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Outstanding mortgage balance from ${currency.format(initialBalance)} to zero over ${maxYear} years`}
      preserveAspectRatio="none"
    >
      <title>Outstanding balance over time</title>
      {ticks.map((tick) => (
        <g key={tick.fraction}>
          <line x1={left} x2={right} y1={tick.y} y2={tick.y} className="chart-grid-line" />
          <text x={left - 8} y={tick.y + 4} textAnchor="end" className="chart-axis-label">{currency.format(tick.value)}</text>
        </g>
      ))}
      {yearTicks.map((tick) => (
        <g key={tick.fraction}>
          <line x1={tick.x} x2={tick.x} y1={top} y2={bottom} className="chart-grid-line chart-grid-line--vertical" />
          <text x={tick.x} y={bottom + 19} textAnchor="middle" className="chart-axis-label">{tick.year}</text>
        </g>
      ))}
      <path d={area} className="chart-area" />
      <path d={line} className="chart-line" />
      {!compact && <text x={(left + right) / 2} y={height - 7} textAnchor="middle" className="chart-axis-title">Years</text>}
    </svg>
  );
}
