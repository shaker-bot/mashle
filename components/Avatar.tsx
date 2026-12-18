/** A round initial badge whose colour is picked from the player's name, so each person stays recognisable. */
const HUES = 6;

function hueIndex(name: string) {
  let h = 2166136261;
  for (const ch of name.toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return (h >>> 8) % HUES;
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initial = [...name.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span className={`avatar avatar-${size} hue-${hueIndex(name)}`} aria-hidden>
      {initial}
    </span>
  );
}
