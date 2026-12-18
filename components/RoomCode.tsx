/** The room code as a row of letter tiles that settle into place one after another. */
export function RoomCode({ code }: { code: string }) {
  return (
    <div className="room-code" aria-label={`Room code ${code.split("").join(" ")}`}>
      {code.split("").map((ch, i) => (
        <span key={`${i}-${ch}`} style={{ "--i": i } as React.CSSProperties} aria-hidden>
          {ch}
        </span>
      ))}
    </div>
  );
}
