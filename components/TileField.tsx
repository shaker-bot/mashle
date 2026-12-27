/**
 * The home page's one picture: letter tiles laid out like a crossword, made of real answers
 * from the games. Each word takes its game's colour. It sits beside the join form and runs
 * off the right and bottom edges of the opening on wide screens, and is a short band on phones.
 */
type Word = { text: string; col: number; row: number; down?: boolean; mode: string };

// Crossing points are checked: shared squares hold the same letter in both words.
const WORDS: Word[] = [
  { text: "SEASONING", col: 0, row: 2, mode: "chainle" }, // salt + pepper
  { text: "PLATYPUS", col: 2, row: 0, down: true, mode: "krillion" }, // a mammal, Deep cut
  { text: "DOG", col: 4, row: 1, down: true, mode: "hotcold" }, // Burning when the word is cat
  { text: "APPLE", col: 1, row: 5, mode: "herd" }, // a red fruit
  { text: "WARM", col: 7, row: 4, down: true, mode: "ladder" }, // cold to warm
];

type Tile = { col: number; row: number; letter: string; mode: string; order: number };

function layout(): { tiles: Tile[]; cols: number; rows: number } {
  const cells = new Map<string, Tile>();
  let order = 0;
  for (const w of WORDS) {
    [...w.text].forEach((letter, i) => {
      const col = w.col + (w.down ? 0 : i);
      const row = w.row + (w.down ? i : 0);
      const key = `${col},${row}`;
      const existing = cells.get(key);
      if (existing) {
        if (existing.letter !== letter) throw new Error(`Tile clash at ${key}`);
        return;
      }
      cells.set(key, { col, row, letter, mode: w.mode, order: order++ });
    });
  }
  const tiles = [...cells.values()];
  return {
    tiles,
    cols: Math.max(...tiles.map((t) => t.col)) + 1,
    rows: Math.max(...tiles.map((t) => t.row)) + 1,
  };
}

const { tiles, cols, rows } = layout();

export function TileField() {
  return (
    <div
      className="tile-field"
      role="img"
      aria-label="Letter tiles crossing like a crossword, spelling answers from the games: seasoning, platypus, dog, apple and warm."
    >
      <div className="tile-grid" style={{ "--cols": cols, "--rows": rows } as React.CSSProperties}>
        {tiles.map((t) => (
          <span
            key={`${t.col},${t.row}`}
            className={`tile mode-${t.mode}`}
            style={{ gridColumn: t.col + 1, gridRow: t.row + 1, "--o": t.order } as React.CSSProperties}
          >
            {t.letter}
          </span>
        ))}
      </div>
    </div>
  );
}
