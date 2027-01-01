import { BannerCard } from "@/components/banner-card.tsx";

// Needs inbound mail on skub.app before the switch
const ADDRESS = "hello@skub.app";

/** Tells a returning player what changed; closing it posts to /api/launch-banner. */
export function LaunchBanner() {
  return (
    // Scrolls inside on a short screen
    <BannerCard className="max-h-9/10 overflow-y-auto">
      <div className="grid gap-3">
        <h2 className="type-title text-balance">
          New year, new version of skub!
        </h2>

        <p className="type-body">
          Finally finished a couple features, among them difficulty switching.
          Also, pioneer is now pathfinder, region based, and separate from
          stars. That means a daily max of 200 pts. for a hard difficulty,
          perfect solve with pathfinder.
        </p>

        <p className="type-body">
          I also made a few UI tweaks and moved hosting provider, which should
          be invisible, but if you encounter any issues, please email me at{" "}
          <a href={`mailto:${ADDRESS}`} className="text-current">
            {ADDRESS}
          </a>
        </p>

        <p className="type-body">- Kasper</p>
      </div>

      <form action="/api/launch-banner" method="POST" className="flex">
        <button type="submit" className="btn text-1">
          Got it
        </button>
      </form>
    </BannerCard>
  );
}
