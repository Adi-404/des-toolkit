# des/toolkit

**One place for all your design links.** A personal reference library for designers.

Design references end up everywhere: browser bookmarks, screenshots, links you
sent yourself, a dozen pinboards. des/toolkit is the one place to save them,
sorted so you can find them again:

1. **Five boards.** Colours, Typography, Layout & Composition, Interaction &
   Motion, Components. Every reference has exactly one home. Tags split a board
   once it gets crowded.
2. **A reason on every save.** Each reference can carry a short note: what you
   noticed and why you saved it. Its source stays attached.
3. **Typefaces too.** The Fontbook keeps the faces you spot, linked to the
   references that use them.

The five boards follow the guide *Build Your Personal Reference Library* by
Molades (designwithrajatpatel). The copy and the implementation here are this
project's own.

```
des/toolkit
├── Library   every saved link and image, in five boards
├── Fontbook  the typefaces, linked to the references that use them
└── Sources   where to look, grouped by board
```

Built on Next.js with libSQL persistence and one design system ("Clay") across
every screen. Product positioning lives in [PRODUCT.md](./PRODUCT.md); the name,
tagline and descriptions used across the app live in `lib/brand.ts`.

## Quick start

```bash
cp .env.local.example .env.local
# Fill in the Clerk keys at minimum; everything else can be left blank for local dev.
npm install
npm run dev
```

Open <http://localhost:3000>. The dev DB lives at `data/des-toolkit.db`
(gitignored, libSQL file backend, created on first run).

### Required environment

| Variable | Where to get it | Notes |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | [Clerk dashboard → API keys](https://dashboard.clerk.com/last-active?path=api-keys) | Public, safe to ship to the browser |
| `CLERK_SECRET_KEY` | Same page, "Show secret" | **Server-only** — never paste in chat or commit |
| `TURSO_DATABASE_URL` | Optional in dev (defaults to a local file) — required in prod | `libsql://…` for prod, `file:…` locally |
| `TURSO_AUTH_TOKEN` | Required when `TURSO_DATABASE_URL` is a remote `libsql://` URL | |

Auth scope: only the routes that store your data (`/library`, `/fonts`)
require sign-in. `/` and `/sources` stay public.

If you set the Clerk fallback redirect variables, point them at `/library`
(see `.env.local.example`). The old `/moodboard`, `/practice` and `/review`
URLs redirect there.

## Deploying to Vercel

1. **Create the Turso database**
   ```bash
   curl -sSfL https://get.tur.so/install.sh | bash   # one-time install
   turso auth signup
   turso db create des-toolkit
   turso db show des-toolkit --url     # → TURSO_DATABASE_URL
   turso db tokens create des-toolkit  # → TURSO_AUTH_TOKEN
   ```
2. **Push the repo to GitHub**, then **import it on Vercel** (Add New → Project).
3. **Set environment variables** in Vercel project settings:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
   - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`
   - Optional: the four `NEXT_PUBLIC_CLERK_*_URL` vars from
     `.env.local.example` (recommended so sign-in stays on your domain).
4. **Configure Clerk for your prod domain** — in the Clerk dashboard under
   "Domains", add your Vercel URL (and your custom domain if any).
5. Push to `main` — Vercel will build and deploy. The libSQL schema applies
   itself on the first request via a top-of-module migration.

## What's inside

### The library

| Path | What it does |
|---|---|
| **/library** | Your references. Paste a URL (we fetch og:image / og:title / og:description) or drop an image, choose one of the five boards, and add a line on why you saved it. Filter by board (`/library?board=typography`) and by tag. Opening a reference shows its note (what I noticed, why I saved it), its typefaces, its tags and its source. |
| **/fonts** | **Fontbook** — the typefaces behind your references. Add from a curated catalog of ~65 Google Fonts, paste a Google Fonts URL or a foundry link, or upload `.woff2` / `.woff` / `.ttf` / `.otf` (registered via `@font-face` against `/api/fonts/[id]`). Every card renders the family live. A face can be added and linked from a reference's sheet in one step, and each font card shows how many references use it. The Fontbook has its own tags (separate from the library's) to label faces and filter the grid. |
| **/sources** | A public directory of places to find references, grouped by board, including Indian craft and design archives. |

## Keyboard shortcuts

- **⌘K / Ctrl-K** — open the command palette to search boards and pages
- **g l** Library · **g f** Fontbook · **g o** Sources · **g s** Settings
- **Esc** — close the palette
- **↑ ↓** — navigate palette results
- **↵** — open the highlighted result

## Stack

- **Next.js 16** (App Router, Turbopack)
- **React 19** with Server Actions
- **TypeScript**
- **Tailwind CSS v4** (PostCSS) + CSS Modules
- **Clerk** (`@clerk/nextjs`) for auth — only the persistence routes
  (`/library`, `/fonts`) are gated; everything else stays public.
- **libSQL** via `@libsql/client` for persistence — local dev uses a `file:`
  URL (`data/des-toolkit.db`); production points at Turso.
- **motion** for the home/sign-in animated demo + sign-up marquee

## Design system — "Clay"

Every screen reads on a cream `#fffaf0` canvas, with Inter for
text and a six-colour saturated palette for feature cards (pink, teal,
lavender, peach, ochre, cream). See [Design.md](./Design.md) for the
full token spec.

## Project layout

```
app/                     Next.js routes (library, fonts, sources, settings)
  api/fonts/             Serves uploaded font files
  actions/               'use server' RPC wrappers around the DAL
components/              Page components + .module.css siblings
lib/
  db.ts                  SQLite open + schema
  brand.ts               Name, tagline and descriptions (one place to rename)
  boards.ts              The five boards: what to collect, where to look, starter searches
  sources.ts             The /sources directory
  dal/                   Data access for settings, fonts and references
                         (moodboard.ts)
  og.ts                  Server-side OpenGraph metadata fetcher
data/                    SQLite database (gitignored)
```

## Scripts

```bash
npm run dev      # local dev with hot reload
npm run build    # production build
npm run start    # run production build
npm run lint     # eslint
```

## License

MIT — see [LICENSE](./LICENSE).
