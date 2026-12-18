"use client";

import { useEffect, useRef } from "react";

/**
 * A quiet animated background: an isometric grid that drifts slowly, with a few
 * isometric cubes floating at the edges. The cubes lean gently toward the pointer.
 * Purely decorative and fixed behind the page; it stops moving under reduced motion.
 */
const CUBES: { x: number; y: number; size: number; tone: string; dur: number; delay: number; wide?: boolean; extra?: boolean }[] = [
  { x: 6, y: 18, size: 64, tone: "krillion", dur: 14, delay: 0 },
  { x: 88, y: 10, size: 44, tone: "sun", dur: 11, delay: -3 },
  { x: 93, y: 58, size: 80, tone: "chainle", dur: 17, delay: -6 },
  { x: 3, y: 72, size: 40, tone: "sun", dur: 12, delay: -8 },
  { x: 76, y: 88, size: 52, tone: "krillion", dur: 15, delay: -2, wide: true },
  { x: 18, y: 92, size: 30, tone: "chainle", dur: 10, delay: -5, wide: true },
  { x: 52, y: 4, size: 26, tone: "krillion", dur: 13, delay: -9, wide: true },
  // Extra cubes only show on the home, join and lobby screens.
  { x: 14, y: 44, size: 34, tone: "chainle", dur: 12, delay: -4, extra: true },
  { x: 84, y: 34, size: 30, tone: "krillion", dur: 14, delay: -7, extra: true },
  { x: 34, y: 82, size: 46, tone: "sun", dur: 16, delay: -1, extra: true },
  { x: 97, y: 86, size: 36, tone: "sun", dur: 13, delay: -10, extra: true },
  { x: 30, y: 8, size: 38, tone: "chainle", dur: 15, delay: -12, extra: true },
];

function Cube() {
  // Isometric cube in a 100 x 100 box: top, left and right faces.
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <path className="face top" d="M50 6 L90 28 L50 50 L10 28 Z" />
      <path className="face left" d="M10 28 L50 50 L50 94 L10 72 Z" />
      <path className="face right" d="M90 28 L50 50 L50 94 L90 72 Z" />
      <path className="edge" d="M50 6 L90 28 L90 72 L50 94 L10 72 L10 28 Z M10 28 L50 50 L90 28 M50 50 L50 94" />
    </svg>
  );
}

export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty("--px", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--py", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="backdrop" ref={ref} aria-hidden>
      <div className="iso-wrap">
        <div className="iso-grid" />
      </div>
      {CUBES.map((c, i) => (
        <div
          key={i}
          className={`cube tone-${c.tone}${c.extra ? " extra" : ""}${c.wide ? " wide-only" : ""}`}
          style={
            {
              left: `${c.x}%`,
              top: `${c.y}%`,
              width: c.size,
              height: c.size,
              "--depth": (c.size / 40).toFixed(2),
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
            } as React.CSSProperties
          }
        >
          <Cube />
        </div>
      ))}
    </div>
  );
}

/** Switches the backdrop to its calmer gameplay look while mounted. */
export function useCalmBackdrop() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scene = "game";
    return () => {
      delete root.dataset.scene;
    };
  }, []);
}
