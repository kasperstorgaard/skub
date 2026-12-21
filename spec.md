# An edit made right after the editor loads is saved

Autosave skipped the first debounced save to avoid writing back what the page
loaded. It skipped by count, so an edit landing within the first 600ms was
coalesced with the load and swallowed: the draft was never stored.

Now it skips by value: a save is skipped only when the markdown equals what is
already stored (initially, what the page loaded with), and the last stored
markdown is tracked, so reverting an edit still saves.

## Non-goals

- A click before the page hydrates (no-JS and hydration timing are a separate
  matter).
- A unit test: no pure function is extracted; the editor e2e autosave test
  (single attempt, right after load) is the coverage.
