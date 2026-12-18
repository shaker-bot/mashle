"use client";

import { useEffect, useMemo, useState } from "react";

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Counts from 0 up to `target` over `ms`, after `delay`. Jumps straight there when motion is reduced. */
export function useCountUp(target: number, ms = 900, delay = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, delay]);
  return value;
}

export function CountUp({ value, delay = 0, format }: { value: number; delay?: number; format?: boolean }) {
  const n = useCountUp(value, 900, delay);
  return <>{format ? n.toLocaleString() : n}</>;
}

/** A one-off shower of paper confetti for the winner screen. Purely decorative. */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: (i * 97) % 100,
        delay: ((i * 37) % 60) / 100,
        drift: ((i * 53) % 80) - 40,
        spin: ((i * 71) % 540) + 180,
        hue: i % 4,
        dur: 2.2 + ((i * 29) % 12) / 10,
      })),
    [pieces],
  );
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className={`bit c${b.hue}`}
          style={
            {
              left: `${b.left}%`,
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.dur}s`,
              "--drift": `${b.drift}px`,
              "--spin": `${b.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
