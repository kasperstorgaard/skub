# Skub

A sliding-piece puzzle game inspired by
[Ricochet Robots](https://en.wikipedia.org/wiki/Ricochet_Robots).

Guide the puck to its destination - but pieces continue until they hit
something.

**[Play it now](https://skub.app/)**

## Demo

https://github.com/user-attachments/assets/aeda00d9-e2a5-4814-830c-f34db20361cc

## Features

- **Progressive enhancement** — full server-side state management and, works
  without JavaScript
- **Touch & keyboard** — swipe on mobile, arrow-keys or `u`/`r`/`h` shortcuts on
  desktop
- **CSS-only replays** — animated solution playback, no JS animation libraries
- **Smart solver** — BFS-based solver finds optimal solutions and powers the
  hint system
- **Dark/light theme** — follows system preference
- **Puzzle editor** — build or remix puzzles with a live-solving minimum moves
  badge, and send them in
- **High score and solutions** — compare your solution against others

## Editor

https://github.com/user-attachments/assets/c1c1c2fd-defb-48a7-9622-1df74779787e

The built-in editor builds puzzles from scratch or from an existing one. A
debounced solver runs on every edit, showing the optimal solution length.

## Tech Stack

| Layer     | Tech                                                                                          |
| --------- | --------------------------------------------------------------------------------------------- |
| Runtime   | [Cloudflare Workers](https://workers.cloudflare.com)                                          |
| Framework | [Astro](https://astro.build)                                                                  |
| UI        | [Preact](https://preactjs.com) + [Signals](https://preactjs.com/guide/v10/signals/)           |
| Styling   | [Tailwind CSS v4](https://tailwindcss.com) + [Open Props](https://open-props.style/)          |
| Storage   | SQLite in [Durable Objects](https://developers.cloudflare.com/durable-objects/)               |
| Toolchain | [Bun](https://bun.sh), [Vite](https://vite.dev), [Oxlint and Oxfmt](https://oxc.rs)           |

## Getting Started

Requires [Bun](https://bun.sh) and Node 22.18 or newer. The app lives in `web/`;
run these from there.

```bash
cd web
bun install --frozen-lockfile

# Start the dev server
bun run dev

# Formatting, lint, types and unit tests
bun run check

# Build for production
bun run build
```

[web/CLAUDE.md](web/CLAUDE.md) has the rest of the commands.

## Project Structure

Inside `web/`:

```
src/pages/       Astro routes (pages + API)
src/islands/     Interactive Preact components (hydrated client-side)
src/components/  Static server-rendered components
src/game/        Core game logic (board, solver, parser, types)
src/client/      Browser-only code (signals, touch, keyboard)
src/lib/         Portable utilities
src/server/      Env, cookies, auth
src/db/          Durable Object stores
puzzles/         Puzzle definitions in Markdown + ASCII
candidates/      Unreleased boards under review in the dev-only authoring tool
```

## Puzzle Format

Puzzles are Markdown files with YAML frontmatter and an ASCII board:

```markdown
---
name: My Puzzle
slug: my-puzzle
createdAt: 2025-06-15T00:00:00.000Z
---

+ A B C D E F G H +
1 #     #         |
2   X             |
3    |            |
4                 |
5                 |
6         @       |
7                 |
8 #               |
+-----------------+
```

Symbols: `@` = puck (player piece), `X` = destination, `#` = blocker,
`|` = vertical wall, `_` = horizontal wall.

The easiest way to create a puzzle is via the in-app editor at `/puzzles/new`,
which can send it in. To add one by hand, place the file in `web/puzzles/` and
run `bun run backfill:starts` in `web/` to give it its easy and medium starts.

## Privacy

This site uses [PostHog](https://posthog.com) for product analytics.
Tracking is **opt-in** — no data is collected until you accept via the cookie banner.
Data is processed by posthog in the eu, and not shared with other third parties.

## License

MIT
