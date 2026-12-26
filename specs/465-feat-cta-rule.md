# CTAs after content follow one rule

**Problem:** the "Rate it" nudge sat oddly under the solutions list, and every
nudge was placed and styled on its own.

**Rule:** CTAs after a page's main content use `Cta`, in `Main`, after the
content.

- Primary (the page's next step): a full `.btn` directly after the content.
- Secondary (a nudge): a quiet `.btn` under a short, centred divider that fades
  at both ends. The divider is a real `<hr>` (a mask fades it, no gradient fill).

| CTA | Where | Class |
| --- | --- | --- |
| Rate it | solutions page | secondary |
| Learn the basics | puzzle page | secondary |
| Try Flash mode | puzzle page (Flash is going away) | secondary |
| Send it in | editor | primary (owner decision) |
| Edit (dev only) | unreleased puzzle page | secondary |
| Dialog buttons, "All puzzles", profile buttons | dialogs / in-content | unchanged |

The editor's Send it in is the one primary; its lead line stacks above the button.

**Look change (owner request):** the faded divider, and nudges no longer carry their own padding.

**Non-goals:** copy, behaviour and flows (decision 58) stay; dialogs are not
touched; Flash gets the minimum.
