// Browser only.
import { openAsModal } from "@/lib/modal-dialog.ts";
import {
  type Device,
  getDeviceText,
  getPuzzleSlug,
  pickNextSlug,
} from "@/lib/offline.ts";
import { getSendingText } from "@/lib/outbox.ts";

/** Fills in the layout's offline dialog and opens it over the page. */
export function showOfflineDialog(device: Device) {
  const template = document.querySelector<HTMLTemplateElement>(
    "template#offline-dialog",
  )!;
  const dialog = template.content.firstElementChild!.cloneNode(
    true,
  ) as HTMLDialogElement;
  const find = <T extends HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!;

  find("#offline-device").textContent = getDeviceText(device);
  const sending = find("#offline-sending");
  const { length } = device.waiting;
  if (length) sending.textContent = getSendingText(length);
  else sending.remove();

  const current = getPuzzleSlug(location.pathname) ?? "";
  const next = pickNextSlug(device, { excluded: [current] });
  const play = find<HTMLAnchorElement>("[data-play]");
  if (next) play.href = `/puzzles/${next}`;
  // Its row goes too
  else play.parentElement!.remove();

  document.body.appendChild(dialog);
  openAsModal(dialog);

  return { dialog, dismiss: find<HTMLButtonElement>("[data-dismiss]") };
}
