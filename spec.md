# Dialogs open as modals with JS

With JS on, dialogs were plain `open` non-modal elements. They now upgrade to
real modals on mount (`showModal()`), with a backdrop and focus trapping, as the
Deno dialog does.

`Dialog` stays server-rendered `open` for no-JS. Escape is ignored, as today: a
dialog's exit is its action link or form, which navigates, so page state stays
the source of truth.

Dialogs a page renders statically (Name, Flash, Celebration) are upgraded by a
page script, since only island-rendered ones run the component effect.

Known quirk: in Chrome, a second Escape on a modal whose `cancel` was prevented
closes it anyway.

Non-goal: the `data-js` attribute and the dialog entrance animation, which ship
separately.
