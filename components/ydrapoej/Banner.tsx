const FRONT = "YDRAPOEJ";
const BACK = [...FRONT].reverse().join("");

/** The way in from the home page: game-board tiles that flip to spell the name forwards on hover or focus. */
export function YdraBanner() {
  return (
    <a href="/ydrapoej" className="ydra-banner mode-ydra enter enter-3">
      <span className="ydra-banner-text">
        <strong>Try out Ydrapoej</strong>
        <span>A quiz board with buzzers, bets and a big final clue.</span>
      </span>
      <YdraTiles />
      <span className="ydra-banner-go" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </a>
  );
}

export function YdraTiles() {
  return (
    <span className="ydra-tiles" aria-hidden>
      {[...FRONT].map((ch, i) => (
        <span key={i} className="ydra-tile" style={{ "--i": i } as React.CSSProperties}>
          <span>{ch}</span>
          <span>{BACK[i]}</span>
        </span>
      ))}
    </span>
  );
}
