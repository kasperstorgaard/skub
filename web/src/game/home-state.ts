/** The launch letter shows through this day, UTC. */
export const LAUNCH_LETTER_LAST_DAY = "2027-01-07";

type Visitor = {
  /** The schedule's date, as `YYYY-MM-DD`. */
  today: string;
  /** The Deno app's `user_id` cookie: they played before the switch. */
  legacyUserId?: string;
  /** Unanswered, the cookie banner has the spot. */
  consent?: string;
  launchDismissed: boolean;
  /** The service worker's copy: a dismissal couldn't be sent from it. */
  offlineCopy: boolean;
};

/** Home's sub-state. */
export function getHomeState({
  today,
  legacyUserId,
  consent,
  launchDismissed,
  offlineCopy,
}: Visitor) {
  return {
    isLaunchNewsDue:
      today <= LAUNCH_LETTER_LAST_DAY &&
      !!legacyUserId &&
      !!consent &&
      !launchDismissed &&
      !offlineCopy,
  };
}
