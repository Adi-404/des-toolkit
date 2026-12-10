// Shared types + the TAG_COLORS palette. Imported by both server (DAL,
// actions) and client (library components) so it MUST NOT pull in
// any Node-only deps — keep this file free of `fs`, `better-sqlite3`,
// and anything from `lib/db.ts`.

import type { BoardId } from './boards';

export const TAG_COLORS = [
    'pink', 'teal', 'lavender', 'peach', 'ochre', 'mint', 'coral', 'slate',
] as const;

export type TagColor = (typeof TAG_COLORS)[number];

/** The library and the fontbook each have their own set of tags. */
export type TagScope = 'reference' | 'font';

export interface Tag {
    id: string;
    name: string;
    color: TagColor;
    ord: number;
    createdAt: string;
}

/** Longest note the UI accepts. Notes are one observation, not an essay. */
export const NOTE_MAX = 600;

/**
 * A saved reference. Still called PinItem in code and stored in
 * `moodboard_items`; the product calls it a reference.
 */
export interface PinItem {
    id: string;
    url: string;
    title: string;
    description: string;
    imageUrl: string;
    siteName: string;
    addedAt: string;
    tagIds: string[];
    /** Fontbook faces this reference uses, by font id. */
    fontIds: string[];
    /** The one board this reference lives in. Empty string = unsorted. */
    board: BoardId | '';
    /** What I noticed. */
    noticed: string;
    /** Why I saved it. */
    why: string;
}

/** The fields a person edits on a reference after saving it. */
export interface ReferencePatch {
    board?: BoardId | '';
    noticed?: string;
    why?: string;
}

export function hasNote(item: Pick<PinItem, 'noticed' | 'why'>): boolean {
    return Boolean(item.noticed.trim() || item.why.trim());
}

/** Uploaded pictures are stored as data URLs and have no outside source. */
export function isUpload(item: Pick<PinItem, 'url'>): boolean {
    return item.url.startsWith('data:');
}
