import { BannerCard } from "@/components/banner-card.tsx";

// Needs inbound mail on skub.app before the switch
const ADDRESS = "hello@skub.app";

/** Tells a returning player what changed; closing it posts to /api/launch-banner. */
export function LaunchBanner() {
  return (
    <BannerCard>
      <div className="grid gap-3">
        <h2 className="type-title text-balance">I rebuilt Skub</h2>

        <ul className="type-body text-balance list-disc pl-5">
          <li>Levels replace Flash: easy, medium and hard.</li>
          <li>One high score for everyone. Harder levels give more.</li>
          <li>The retro themes are gone.</li>
          <li>A few puzzles play offline.</li>
        </ul>

        <p className="type-body text-balance">
          Something off? Write to{" "}
          <a href={`mailto:${ADDRESS}`} className="text-current">
            {ADDRESS}
          </a>
          .
        </p>
      </div>

      <form action="/api/launch-banner" method="POST" className="flex">
        <button type="submit" className="btn text-1">
          Got it
        </button>
      </form>
    </BannerCard>
  );
}
