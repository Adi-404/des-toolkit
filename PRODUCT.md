# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Designers who collect references on Pinterest, Dribbble, Behance and similar
sites: students, early-career and self-taught designers, and working designers.
Their saved links are scattered across bookmarks, screenshots, chats and
pinboards, and they cannot find a reference again when a project needs it.

## Product Purpose

des/toolkit is one place to save all your design links. That is the whole
product:

1. **Save.** Paste a link (preview fetched) or drop in an image.
2. **Sort.** Every reference has one home in five boards: Colours, Typography,
   Layout & composition, Interaction & motion, Components. Tags split a board
   when it gets crowded.
3. **Say why.** Every reference can carry a short note: what was noticed and why
   it was saved. The source stays attached.
4. **Keep the typefaces.** The Fontbook stores faces from Google Fonts, foundry
   links or uploaded files, linked to the references that use them.

Success is a library that gets used: the designer saves here instead of
elsewhere, references sit in a board, and a reference can be found again.

## Positioning

"One place for all your design links", divided into the five kinds of thing a
designer collects. Pinterest and bookmark tools are general; this is sorted for
design work from the first save. The product only stores and organises. It does
not coach, schedule or run exercises.

## Operating Context

- References arrive as pasted links (preview fetched from Open Graph data) or
  uploaded images, from any site.
- The five boards and the sources directory follow the guide "Build Your Personal
  Reference Library" by Molades / designwithrajatpatel. The product uses its own
  words; it does not reproduce the guide's text or visual identity.

## Capabilities and Constraints

- Next.js App Router, React 19, libSQL (Turso in production), Clerk auth.
- Library and fontbook need sign-in. The home page and the sources directory are
  public.
- Schema changes are additive only. Existing saved references and tags are kept.
- Uploads are capped at 1 MB and stored as data URLs.
- The five boards are fixed. Tags are user-defined and act as sections inside
  boards. The Fontbook has its own, separate set of tags for typefaces.
- Navigation is three pages: Library, Fontbook, Sources.
- The former "moodboard" lives at `/library`; `/moodboard` redirects there.
- Removed on 2026-12-11 at the owner's direction: the practice session, the
  monthly review, the Bench and Utilities menus, and every design and developer
  tool page from the earlier toolkit (contrast, palette, bezier, tokens, SVG,
  image kit, compare, diff, JSON, markdown, CSV, JWT, clipboard, download, notes,
  pomodoro). `/practice` and `/review` redirect to `/library`; the tool URLs
  now return 404.
- Terminology: "reference" (not pin), "board", "tag", "note", "fontbook".
- Spelling follows British English in product copy (colour, organise).

## Brand Commitments

- Name stays **des/toolkit**, domain destoolkit.com. Brand strings live in
  `lib/brand.ts`.
- The existing "Clay" visual system (cream canvas, Inter, saturated single-colour
  cards) stays.
- Voice: warm, plain, direct. It never shames the user for a messy library.

## Evidence on Hand

- No user research, testimonials, usage numbers or press exist. Do not invent any.
- The sources directory links only to real, named sites.

## Product Principles

1. One place. Saving here has to be easier than saving anywhere else.
2. One home per reference. Finding it again matters more than rich taxonomy.
3. A reference earns its place with a reason. Ask for it at save time, never
   block on it.
4. Store and organise only. Features that teach, schedule or analyse stay out.
