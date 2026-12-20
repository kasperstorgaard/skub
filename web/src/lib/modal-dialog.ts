// Upgrades a server-rendered open dialog to modal; its action is the way out, so Escape is ignored.
export function openAsModal(dialog: HTMLDialogElement) {
  dialog.addEventListener("cancel", (e) => e.preventDefault());
  dialog.close();
  dialog.showModal();
}
