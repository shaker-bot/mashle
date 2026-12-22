const RULES = [
  {
    heading: "The board",
    points: [
      "Six categories with five clues each. Harder clues are worth more.",
      "One player picks a clue. Whoever answers correctly picks next.",
    ],
  },
  {
    heading: "Buzzing in",
    points: [
      "Everyone reads the clue. When the buzzer lights up, press it (or the space bar) first to answer.",
      "You have 15 seconds to type. Right adds the clue's value, wrong or blank takes it away, and then the others can buzz.",
      "You don't need to write \u201cWhat is\u201d. Small typos are fine, and the host can overrule a miss.",
    ],
  },
  {
    heading: "Daily Double",
    points: ["Hidden behind one or two clues. Only the player who finds it answers, after betting up to their whole score (or the board's top value, if that's more)."],
  },
  {
    heading: "The Final",
    points: ["Everyone sees the category and bets in secret, then answers the same clue. Anyone can bet up to 1,000, even with a low score. The highest score wins."],
  },
];

export function YdraRules() {
  return (
    <div className="rules">
      {RULES.map((s) => (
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
