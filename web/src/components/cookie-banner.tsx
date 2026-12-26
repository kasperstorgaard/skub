import { clsx } from "clsx/lite";

/** Asks once, at the bottom of the page; the choice posts to /api/consent. */
export function CookieBanner() {
  return (
    <div
      className={clsx(
        "cookie-banner fixed top-auto bottom-1 left-0 max-w-screen right-0 p-5 m-0 z-5",
        "grid gap-5 rounded-cond-2 overflow-hidden bg-surface-2",
        "sm:max-w-88 max-lg:shadow-3",
        "md:bottom-fl-2 md:left-fl-2 md:right-auto",
        // Without JS it arrives with the page: a moving banner stalls a click
        "js:motion-safe:animate-slide-in-bottom js:motion-safe:md:animate-slide-in-left",
      )}
    >
      <div className="grid gap-3">
        <h2 className="type-title text-balance">Okay if I track?</h2>

        <p className="type-body text-balance">
          It's just me building this thing, so a little peek shows me what to
          fix.{" "}
          <a href="/cookie-policy" className="text-current">
            Cookie policy
          </a>
        </p>
      </div>

      <form action="/api/consent" method="POST" className="flex gap-fl-1">
        <button
          type="submit"
          name="action"
          value="decline"
          className="btn text-1"
        >
          No thanks
        </button>

        <button
          type="submit"
          name="action"
          value="accept"
          className="btn text-1"
        >
          Sure
        </button>
      </form>
    </div>
  );
}
