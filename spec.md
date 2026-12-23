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
| Send it in | editor | secondary (open question) |
| Edit (dev only) | unreleased puzzle page | secondary |
| Dialog buttons, "All puzzles", profile buttons | dialogs / in-content | unchanged |

No page has a primary CTA after content yet, so only the secondary treatment
ships in use; `kind="primary"` is there for the next one.

**Look change (owner request):** the faded divider, and nudges no longer carry their own padding.

**Non-goals:** copy, behaviour and flows (decision 58) stay; dialogs are not
touched; Flash gets the minimum.
