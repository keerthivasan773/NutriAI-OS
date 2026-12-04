'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface UnitNumberInputProps {
  id: string;
  label: string;
  canonicalValue: number | null;
  unitLabel: string;
  toDisplay: (canonical: number) => number;
  toCanonical: (display: number) => number;
  onChangeCanonical: (next: number | null) => void;
  minDisplay?: number;
  maxDisplay?: number;
  step?: string;
  placeholder?: string;
  required?: boolean;
  nullable?: boolean;
  error?: string | null;
  hint?: string;
}

export function UnitNumberInput({
  id,
  label,
  canonicalValue,
  unitLabel,
  toDisplay,
  toCanonical,
  onChangeCanonical,
  minDisplay,
  maxDisplay,
  step = '0.1',
  placeholder,
  required = false,
  nullable = false,
  error,
  hint,
}: UnitNumberInputProps) {
  const [focused, setFocused] = useState(false);
  const [rawText, setRawText] = useState('');

  const formattedCanonical =
    canonicalValue !== null && Number.isFinite(canonicalValue)
      ? String(toDisplay(canonicalValue))
      : '';

  const displayValue = focused ? rawText : formattedCanonical;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          {label}
          {required && <span className="text-[var(--status-danger)]"> *</span>}
        </label>
        <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
          {unitLabel}
        </span>
      </div>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={minDisplay}
        max={maxDisplay}
        required={required}
        placeholder={placeholder}
        value={displayValue}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        onFocus={() => {
          setFocused(true);
          setRawText(formattedCanonical);
        }}
        onBlur={() => {
          setFocused(false);
        }}
        onChange={(e) => {
          const text = e.target.value;
          setRawText(text);
          if (text.trim() === '') {
            if (nullable) {
              onChangeCanonical(null);
            }
            return;
          }
          const num = Number(text);
          if (Number.isFinite(num)) {
            onChangeCanonical(toCanonical(num));
          }
        }}
        className={cn(
          'tabular-nums min-h-[44px] w-full rounded-xl border bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none',
          error
            ? 'border-[var(--status-danger)] focus:border-[var(--status-danger)]'
            : 'border-[var(--border-strong)] focus:border-[var(--accent-primary)]',
        )}
      />
      {hint && !error && (
        <p id={hintId} className="text-[11px] text-[var(--text-muted)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-[var(--status-danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
