# Dialogs open as modals with JS

With JS on, dialogs were plain `open` non-modal elements. They now upgrade to
real modals on mount (`showModal()`), with a backdrop and focus trapping, as the
Deno dialog does.

`Dialog` stays server-rendered `open` for no-JS. Escape is ignored, as today: a
dialog's exit is its action link or form, which navigates, so page state stays
the source of truth.

Non-goal: the `data-js` attribute and the dialog entrance animation, which ship
separately.
