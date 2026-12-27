// Pages that move on by themselves once back online. Browser only.

/** Leaves as offline Home, whatever the page: the worker then waits as long as it takes. */
export function leave(target: string) {
  const from = `/?offline&return=${encodeURIComponent(target)}`;
  history.replaceState(null, "", from);
  location.replace(target);
}

/** A `leave` that does nothing once the player has taken a way on themselves; call it as the page is shown. */
export function watchLeave(): typeof leave {
  let isLeaving = false;
  document.addEventListener("click", ({ target }) => {
    const element = target as Element;
    // A click outside a dialog lands on the dialog itself, and closes it
    if (element.closest("a[href]") || element.matches("dialog")) {
      isLeaving = true;
    }
  });
  return (target) => {
    if (!isLeaving) leave(target);
  };
}
