import { BannerCard } from "@/components/banner-card.tsx";

/** Asks once, at the bottom of the page; the choice posts to /api/consent. */
export function CookieBanner() {
  return (
    <BannerCard>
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
    </BannerCard>
  );
}
