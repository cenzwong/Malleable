import type { ComponentRenderer } from "../registry/types";

export function ComponentGlyph({ kind, className = "" }: { kind: ComponentRenderer | "brand"; className?: string }) {
  if (kind === "brand") {
    return (
      <svg className={className} viewBox="0 0 36 24" aria-hidden="true">
        <path d="M7 12h22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <rect x="2" y="6" width="10" height="12" rx="3" fill="currentColor" />
        <rect x="13" y="6" width="10" height="12" rx="3" fill="currentColor" />
        <rect x="24" y="6" width="10" height="12" rx="3" fill="currentColor" />
      </svg>
    );
  }
  switch (kind) {
    case "number-input":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 5 20M17 4l-3 16M3 9h18M2 15h18" /></svg>;
    case "calculation":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 7h8M8 12h2m4 0h2M8 16h2m4 0h2" /></svg>;
    case "metric":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18" /></svg>;
    case "balance-chart":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V12m6 8V8m6 12V4m4 16V10" /></svg>;
    case "amortisation-table":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M3 14h18M9 4v16M15 4v16" /></svg>;
    case "markdown":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18V6l4 7 4-7v12m4-6 3 3 3-3m-3 3V6" /></svg>;
    case "media":
      return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8" cy="9" r="1.5" /><path d="m4 18 5-5 3 3 3-4 5 6" /></svg>;
  }
}
