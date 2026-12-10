/**
 * The five boards every reference lives in.
 *
 * The set is fixed on purpose: a reference has exactly one home, so it can be
 * found again. Tags do the finer splitting inside a board.
 *
 * Client-safe: imported by server actions and client components alike.
 */

export const BOARD_IDS = ['colours', 'typography', 'layout', 'motion', 'components'] as const;

export type BoardId = (typeof BOARD_IDS)[number];

/** Reuses the tag colour tokens (`data-tag-color`) defined in globals.css. */
export type BoardColor = 'pink' | 'lavender' | 'peach' | 'teal' | 'ochre';

export interface Board {
    id: BoardId;
    name: string;
    /** Compact label for chips and tabs. */
    short: string;
    color: BoardColor;
    /** What belongs on this board. */
    collect: string;
    /** Where to look outside the usual design sites. */
    lookBeyond: string;
    /** Search terms to start a thin board. */
    searches: string[];
}

export const BOARDS: Board[] = [
    {
        id: 'colours',
        name: 'Colours',
        short: 'Colours',
        color: 'pink',
        collect: 'Palettes, pairings and the way a colour is used, including ones you would never pick yourself.',
        lookBeyond: 'Packaging, interiors, film stills, fashion, landscapes.',
        searches: ['earthy palettes', 'duotone posters', 'colour blocking', 'dark mode colour systems', 'brand colour systems', 'data visualisation palettes'],
    },
    {
        id: 'typography',
        name: 'Typography',
        short: 'Type',
        color: 'lavender',
        collect: 'Type in use: pairings, hierarchy, spacing and compositions, more than pictures of nice fonts.',
        lookBeyond: 'Book covers, newspapers, signboards, film posters, album sleeves.',
        searches: ['editorial type hierarchy', 'serif and sans pairing', 'type specimens', 'oversized headlines', 'book cover lettering', 'Devanagari typography'],
    },
    {
        id: 'layout',
        name: 'Layout & composition',
        short: 'Layout',
        color: 'peach',
        collect: 'How things are arranged: grids, spacing, alignment, proportion, negative space and balance.',
        lookBeyond: 'Magazine spreads, exhibition walls, architecture, wayfinding, infographics.',
        searches: ['Swiss grid posters', 'bento layouts', 'magazine spreads', 'asymmetric compositions', 'landing page heroes', 'dashboard layouts'],
    },
    {
        id: 'motion',
        name: 'Interaction & motion',
        short: 'Motion',
        color: 'teal',
        collect: 'How an interface responds: hovers, transitions, scroll behaviour, loading, feedback.',
        lookBeyond: 'Games, installations, title sequences, product demos, showreels.',
        searches: ['microinteractions', 'page transitions', 'scroll-triggered animation', 'loading states', 'spring animation', 'onboarding flows'],
    },
    {
        id: 'components',
        name: 'Components',
        short: 'Components',
        color: 'ochre',
        collect: 'The building blocks: buttons, forms, navigation, cards, feedback, and every state they pass through.',
        lookBeyond: 'Design systems, ticket machines, car dashboards, appliance controls.',
        searches: ['button states', 'form validation', 'empty states', 'navigation bars', 'toast notifications', 'date pickers'],
    },
];

const BY_ID = new Map<string, Board>(BOARDS.map((b) => [b.id, b]));

export function isBoardId(value: unknown): value is BoardId {
    return typeof value === 'string' && BY_ID.has(value);
}

export function getBoard(id: string | null | undefined): Board | null {
    return id ? BY_ID.get(id) ?? null : null;
}

/** A board this full is hard to scan; suggest splitting it with tags. */
export const CROWDED_BOARD_SIZE = 24;
