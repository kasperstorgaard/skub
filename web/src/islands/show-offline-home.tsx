// Offline Home: the next puzzle on the device, and links the device can't open off until it is back online.
import { clsx } from "clsx/lite";
import { render } from "preact";
import { useState } from "preact/hooks";

import { Icon } from "@/components/icon.tsx";
import { Shuffle } from "@/components/icons/shuffle.ts";
import { PuzzleCard } from "@/components/puzzle-card.tsx";
import { getOnboardingLabel } from "@/game/recommendation.ts";
import { readDevice } from "@/lib/next-puzzle.ts";
import {
  canOpenOffline,
  type Device,
  getDeviceText,
  getOfflineTarget,
  getPuzzleFileHref,
  getPuzzleSlug,
  pickNextSlug,
  type PuzzleFile,
} from "@/lib/offline.ts";
import { getSendingText, sendOutbox } from "@/lib/outbox.ts";

// Not the service worker's, so only the network answers it
const PING = "/favicon-light.svg";
const PING_INTERVAL = 5000;

type Next = { slug: string; puzzle: PuzzleFile };

async function findNext(device: Device, excluded: string[]) {
  const slug = pickNextSlug(device, { excluded });
  if (!slug) return;
  const response = await fetch(getPuzzleFileHref(slug));
  const puzzle: PuzzleFile = await response.json();
  return { slug, puzzle };
}

type NextPuzzleProps = { first: Next; device: Device; daily: string };

/** Home's second card, with a button for another random puzzle. */
function NextPuzzle({ first, device, daily }: NextPuzzleProps) {
  const [{ slug, puzzle }, setNext] = useState(first);
  const isOnboarding = device.list.onboarding.includes(slug);

  const onShuffle = async () => {
    const next = await findNext(device, [daily, slug]);
    if (next) setNext(next);
  };

  return (
    <div className="relative">
      <PuzzleCard
        puzzle={{ ...puzzle, slug }}
        tagline={
          isOnboarding
            ? getOnboardingLabel(puzzle.onboardingLevel!)
            : "Random puzzle"
        }
        score={device.list.solved[slug]}
      />

      {!isOnboarding && (
        <button
          type="button"
          onClick={onShuffle}
          className={clsx(
            "absolute -bottom-2.5 right-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px]",
            "border-0 bg-transparent cursor-pointer",
            // The icon, not its tap box, lines up with the card's edge and the name
            "translate-x-[calc((44px_-_1em)/2)] text-4 text-link",
          )}
          aria-label="Another random puzzle"
          title="Another random puzzle"
        >
          <Icon icon={Shuffle} />
        </button>
      )}
    </div>
  );
}

export async function showOfflineHome(status: HTMLElement) {
  const device = await readDevice();
  const { saved, waiting } = device;
  const text = status.querySelector("span")!;
  if (waiting.length) text.append(` ${getSendingText(waiting.length)}`);
  document.getElementById("device-text")!.textContent = getDeviceText(device);

  const card = document.querySelector<HTMLAnchorElement>("a.puzzle-card")!;
  const daily = getPuzzleSlug(card.pathname)!;
  const first = await findNext(device, [daily]);
  if (first) {
    render(
      <NextPuzzle {...{ first, device, daily }} />,
      document.getElementById("offline-next")!,
    );
  }

  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (link.origin !== location.origin) continue;
    if (canOpenOffline(link.pathname, saved)) continue;
    link.dataset.href = link.getAttribute("href")!;
    link.removeAttribute("href");
    link.setAttribute("role", "link");
    link.setAttribute("aria-disabled", "true");
  }

  const listeners = new AbortController();
  const check = async () => {
    if (document.hidden || !(await isOnline())) return;
    // Another check got through first
    if (listeners.signal.aborted) return;
    listeners.abort();
    clearInterval(timer);
    showOnline(status);
  };
  // After a hang nothing says the connection is back
  const timer = setInterval(check, PING_INTERVAL);
  addEventListener("online", check, listeners);
  // iOS may not fire `online`
  document.addEventListener("visibilitychange", check, listeners);
  await check();
}

/** Whether a request gets through; `onLine` alone lies in tunnels. */
async function isOnline() {
  try {
    const { ok } = await fetch(PING, {
      cache: "no-store",
      signal: AbortSignal.timeout(PING_INTERVAL),
    });
    return ok;
  } catch {
    return false;
  }
}

function showOnline(status: HTMLElement) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "a[data-href]",
  )) {
    link.setAttribute("href", link.dataset.href!);
    link.removeAttribute("role");
    link.removeAttribute("aria-disabled");
  }

  const text = status.querySelector("span")!;
  text.textContent = "You're back online. ";
  status.querySelector("svg")!.remove();

  const target = getOfflineTarget(location.href);
  if (!target) return showHome();
  const back = document.createElement("a");
  back.href = target;
  back.textContent = "Continue where you were going";
  back.addEventListener("click", (event) => {
    event.preventDefault();
    leave(target);
  });
  text.appendChild(back);
}

/** The real Home, with what was waiting; not when a link was followed meanwhile. */
async function showHome() {
  let isLeaving = false;
  document.addEventListener("click", ({ target }) => {
    if ((target as Element).closest("a[href]")) isLeaving = true;
  });
  await sendOutbox(AbortSignal.timeout(5000));
  if (!isLeaving) leave("/");
}

/** Leaves as offline Home, whatever address it stood in for: the worker then waits as long as it takes. */
function leave(target: string) {
  const from = `/?offline&return=${encodeURIComponent(target)}`;
  history.replaceState(null, "", from);
  location.replace(target);
}
