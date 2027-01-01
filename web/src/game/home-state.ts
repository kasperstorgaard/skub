type Visitor = {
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
  legacyUserId,
  consent,
  launchDismissed,
  offlineCopy,
}: Visitor) {
  return {
    isLaunchNewsDue:
      !!legacyUserId && !!consent && !launchDismissed && !offlineCopy,
  };
}
