// Reads the Ydrapoej boards in data/ydrapoej/*.txt. Also run by scripts/seed.ts under plain Node, so no "@/" imports.
//
//   # id | show or original | Title | One line about it
//   ## Category
//   (An optional note shown under the category name.)
//   - The clue => Answer | another accepted answer
//   ! Final category
//   - The final clue => Answer
//
// Each category has five clues, easiest first. The first answer is the one shown to players.

export interface Clue {
  text: string;
  /** Accepted answers; the first is the one shown. */
  answers: string[];
}

export interface Category {
  name: string;
  note?: string;
  clues: Clue[];
}

export interface Board {
  id: string;
  kind: "show" | "original";
  title: string;
  blurb: string;
  categories: Category[];
  final: { category: string; clue: Clue };
}

export const CATEGORIES_PER_BOARD = 6;
export const CLUES_PER_CATEGORY = 5;

export function parseBoards(text: string): Board[] {
  const boards: Board[] = [];
  let board: Board | null = null;
  let category: Category | null = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const fail = (why: string): never => {
      throw new Error(`Boards, line ${i + 1}: ${why}`);
    };
    if (!line || line.startsWith("//")) return;
    if (line.startsWith("## ")) {
      if (!board) return fail("a category before any board");
      category = { name: line.slice(3).trim(), clues: [] };
      board.categories.push(category);
    } else if (line.startsWith("# ")) {
      const [id, kind, title, blurb] = line.slice(2).split(" | ").map((s) => s.trim());
      if (!id || !title || !blurb || (kind !== "show" && kind !== "original")) return fail("a board needs id | show or original | title | blurb");
      board = { id, kind, title, blurb, categories: [], final: { category: "", clue: { text: "", answers: [] } } };
      category = null;
      boards.push(board);
    } else if (line.startsWith("! ")) {
      if (!board) return fail("a final before any board");
      board.final.category = line.slice(2).trim();
      category = null;
    } else if (line.startsWith("- ")) {
      const [clueText, answerText] = line.slice(2).split(" => ");
      const answers = (answerText ?? "").split(" | ").map((s) => s.trim()).filter(Boolean);
      if (!board || !clueText.trim() || answers.length === 0) return fail("a clue needs text => answer");
      const clue = { text: clueText.trim(), answers };
      if (category) category.clues.push(clue);
      else if (board.final.category && !board.final.clue.text) board.final.clue = clue;
      else return fail("a clue outside a category");
    } else if (line.startsWith("(") && category && category.clues.length === 0) {
      category.note = line.slice(1, -1);
    } else fail(`can't read "${line}"`);
  });
  for (const b of boards) {
    if (b.categories.length !== CATEGORIES_PER_BOARD) throw new Error(`Board ${b.id} has ${b.categories.length} categories`);
    for (const c of b.categories) if (c.clues.length !== CLUES_PER_CATEGORY) throw new Error(`Board ${b.id}, ${c.name} has ${c.clues.length} clues`);
    if (!b.final.clue.text) throw new Error(`Board ${b.id} has no final clue`);
  }
  return boards;
}
