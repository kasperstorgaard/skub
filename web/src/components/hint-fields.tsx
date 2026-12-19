import { useEffect, useState } from "preact/hooks";

/** False on the server and until hydrated: what JS adds over the no-JS page. */
function useIsHydrated() {
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => setIsHydrated(true), []);
  return isHydrated;
}

/** A hint form's fields: the board it is for, and `client` once hydrated: the Worker solves, not the server. */
export function HintFields({ href }: { href: string }) {
  const { searchParams } = new URL(href);
  const moves = searchParams.get("moves");
  const cursor = searchParams.get("cursor");
  const isHydrated = useIsHydrated();

  return (
    <>
      {moves && <input type="hidden" name="moves" value={moves} />}
      {cursor && <input type="hidden" name="cursor" value={cursor} />}
      {isHydrated && <input type="hidden" name="client" value="1" />}
    </>
  );
}
