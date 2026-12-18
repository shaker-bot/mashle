"use client";

import { useRef } from "react";
import { MODE_NAMES, RULES, type Mode } from "@/lib/game";

export function Rules({ mode }: { mode: Mode }) {
  return (
    <div className="rules">
      {RULES[mode].map((s) => (
        <section key={s.heading}>
          <h3>{s.heading}</h3>
          <ul>
            {s.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** A "Rules" link that opens the rules in a sheet, for use mid-game. */
export function RulesButton({ mode }: { mode: Mode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => ref.current?.showModal()}>
        Rules
      </button>
      <dialog ref={ref} className={`sheet mode-${mode}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="panel-head">
          <h2>How {MODE_NAMES[mode]} works</h2>
          <button type="button" className="btn-link" onClick={() => ref.current?.close()}>
            Close
          </button>
        </div>
        <Rules mode={mode} />
      </dialog>
    </>
  );
}
