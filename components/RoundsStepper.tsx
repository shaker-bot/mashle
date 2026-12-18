"use client";

import { MAX_ROUNDS, MIN_ROUNDS } from "@/lib/game";

export function RoundsStepper({ value, onChange, disabled }: { value: number; onChange?: (n: number) => void; disabled?: boolean }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Fewer rounds" disabled={disabled || value <= MIN_ROUNDS} onClick={() => onChange?.(value - 1)}>
        −
      </button>
      <output aria-live="polite">
        <span key={value}>{value}</span>
      </output>
      <button type="button" aria-label="More rounds" disabled={disabled || value >= MAX_ROUNDS} onClick={() => onChange?.(value + 1)}>
        +
      </button>
    </div>
  );
}
