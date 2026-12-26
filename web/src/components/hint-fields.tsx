/** A hint form's fields: the board it is for. */
export function HintFields({ href }: { href: string }) {
  const { searchParams } = new URL(href);
  const moves = searchParams.get("moves");
  const cursor = searchParams.get("cursor");

  return (
    <>
      {moves && <input type="hidden" name="moves" value={moves} />}
      {cursor && <input type="hidden" name="cursor" value={cursor} />}
    </>
  );
}
