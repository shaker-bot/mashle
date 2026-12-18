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
          <span className="mode-check" aria-hidden>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </span>
        </button>
      ))}
    </div>
  );
}
