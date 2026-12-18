"use client";

import { MODES, MODE_NAMES, MODE_TAGLINES, SECONDS_PER_ROUND, type Mode } from "@/lib/game";

export function ModePicker({ value, onChange, disabled }: { value: Mode; onChange?: (m: Mode) => void; disabled?: boolean }) {
  return (
    <div className="mode-options" role="radiogroup" aria-label="Game mode">
      {MODES.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          className={`mode-option mode-${m}`}
          disabled={disabled}
          onClick={() => onChange?.(m)}
        >
          <div className="mode-name">{MODE_NAMES[m]}</div>
          <div className="mode-desc">{MODE_TAGLINES[m]}</div>
          <div className="mode-meta">{SECONDS_PER_ROUND[m]} seconds a round</div>
        </button>
      ))}
    </div>
  );
}
