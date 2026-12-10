/**
 * Emerging "llms.txt" convention (https://llmstxt.org) — a plain-text
 * summary of the site that's friendly for LLM crawlers. Helps ChatGPT
 * search, Perplexity, Claude, etc. understand what this site does and
 * where the canonical pages live, without parsing the whole DOM.
 */

import { SITE_URL } from '@/lib/site-url';
import { BRAND, METHOD_CREDIT } from '@/lib/brand';

const BODY = `# ${BRAND.name}

> ${BRAND.category} for designers. ${BRAND.tagline}
> Also known as: ${BRAND.aliases.join(', ')}.
>
> ${BRAND.longDescription}

## The problem it addresses

Designers save links everywhere: browser bookmarks, screenshots, chat
messages, a dozen pinboards. When a project starts they cannot find the one
they need. des/toolkit is one place for all of them, with every reference in
exactly one of five boards and a short note on why it was kept.

## How it is organised

1. Save a link (its title and preview image are fetched) or drop in an image.
2. Give it one board: Colours, Typography, Layout & composition,
   Interaction & motion, or Components. Tags split a board once it gets crowded.
3. Optionally note what you noticed and why you saved it. The source stays
   with the reference.
4. Typefaces go in the Fontbook, and can be linked to the references that use them.

The five boards follow the guide "${METHOD_CREDIT.title}" by ${METHOD_CREDIT.author}.

## Pages

- [Library](${SITE_URL}/library): Saved links and images in five boards, each with a note. Per-user, sign-in required.
- [Fontbook](${SITE_URL}/fonts): Saved typefaces: Google Fonts, foundry links and uploaded .woff2/.woff/.ttf/.otf files, rendered live and linked to the references that use them. Per-user, sign-in required.
- [Sources](${SITE_URL}/sources): Public directory of places to find design references, grouped by board.
- [Settings](${SITE_URL}/settings): Keyboard shortcuts, right-click wheel, library tile density.

## Keyboard shortcuts

- \`Cmd/Ctrl + K\` — open command palette (search boards and pages).
- \`Alt\` (hold) — summon the radial wheel at the cursor.
- \`Shift + ?\` — open the cheatsheet of all shortcuts.
- \`g\` then \`h\`/\`l\`/\`f\`/\`o\`/\`s\` — jump to home, library, fontbook, sources, settings.

## Privacy

The library, fontbook and settings are per-user, stored against a Clerk-issued user id. Uploads are capped at 1 MB.

## Source

- GitHub: ${BRAND.repoUrl}
- Maintainer: ${BRAND.authorUrl}
`;

export async function GET() {
    return new Response(BODY, {
        headers: {
            'content-type': 'text/plain; charset=utf-8',
            // Static-ish content. Edge can cache aggressively, but a fresh
            // crawl every 10 minutes is fine for a site this size.
            'cache-control': 'public, max-age=600, s-maxage=600',
        },
    });
}
