const SCRIPT = "document.currentScript.previousElementSibling.inert=true";

/** With JS the element before it can't act until its island lifts this (`useLiftInert`). */
export function InertUntilHydrated() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
