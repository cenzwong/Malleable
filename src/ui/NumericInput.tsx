import { useState, type ChangeEvent, type FocusEvent } from "react";

interface NumericInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  className?: string;
  onMouseDown?: (event: React.MouseEvent<HTMLInputElement>) => void;
}

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function NumericInput({ label, value, onChange, className, onMouseDown }: NumericInputProps) {
  const [draft, setDraft] = useState<string>();

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.currentTarget.value;
    setDraft(next);
    const normalized = next.replaceAll(",", "").trim();
    if (normalized === "" || normalized === "-" || normalized === "." || normalized === "-.") return;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) onChange(parsed);
  }

  function handleFocus() {
    setDraft(String(value));
  }

  function handleBlur(_event: FocusEvent<HTMLInputElement>) {
    setDraft(undefined);
  }

  return (
    <input
      className={className}
      type="text"
      inputMode="decimal"
      value={draft ?? numberFormatter.format(value)}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onMouseDown={onMouseDown}
      aria-label={label}
    />
  );
}
