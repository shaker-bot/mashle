"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { MODE_NAMES, type Mode } from "@/lib/game";
import type { QuestionCount } from "@/lib/deal";

/** Tells the host how many questions are left before any repeat, and lets them start the list over. */
export function QuestionsLeft({ code, mode, token }: { code: string; mode: Mode; token: string }) {
  const [count, setCount] = useState<QuestionCount | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/rooms/${code}/questions`;

  useEffect(() => {
    let stale = false;
    api<QuestionCount>(path, { token }).then((c) => !stale && setCount(c), () => {}); // Only a nicety, so it stays hidden if it fails.
    return () => {
      stale = true;
    };
  }, [path, token]);

  async function reset() {
    setBusy(true);
    setError("");
    try {
      setCount(await api<QuestionCount>(path, { method: "POST", token }));
      setConfirming(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!count || count.total === 0) return null;

  return (
    <div>
      {confirming ? (
        <div className="row">
          <span className="hint">Let every {MODE_NAMES[mode]} question come up again, in all rooms?</span>
          <button type="button" className="btn-link" disabled={busy} onClick={reset}>Yes, start over</button>
          <button type="button" className="btn-link" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <div className="row">
          <span className="hint">
            {count.unused.toLocaleString("en-US")} of {count.total.toLocaleString("en-US")} questions left before any repeat
          </span>
          {count.unused < count.total && (
            <button type="button" className="btn-link" onClick={() => setConfirming(true)}>Start over</button>
          )}
        </div>
      )}
      {error && <p className="error" role="alert" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  );
}
