import { db } from '../db';
import type { PinItem, ReferencePatch, Tag, TagColor, TagScope } from '../moodboard-types';
import { isBoardId, type BoardId } from '../boards';

// Re-export so existing server-side callers (actions) keep their import paths.
export type { PinItem, ReferencePatch, Tag, TagColor, TagScope };
export { TAG_COLORS } from '../moodboard-types';

interface NewPinInput {
    id: string;
    userId: string;
    url: string;
    title: string;
    description: string;
    imageUrl: string;
    siteName: string;
    addedAt: string;
    board?: BoardId | '';
    noticed?: string;
}

// ── Items ──────────────────────────────────────────────────────────────────

const ITEM_COLUMNS = `id, url, title, description, image_url AS imageUrl,
                     site_name AS siteName, added_at AS addedAt,
                     board, noticed, why`;

type Row = Record<string, unknown>;

function toItem(r: Row, tagIds: string[], fontIds: string[]): PinItem {
    const board = String(r.board ?? '');
    return {
        id: String(r.id),
        url: String(r.url),
        title: String(r.title ?? ''),
        description: String(r.description ?? ''),
        imageUrl: String(r.imageUrl ?? ''),
        siteName: String(r.siteName ?? ''),
        addedAt: String(r.addedAt),
        tagIds,
        fontIds,
        // A value written by an older or newer build falls back to unsorted
        // rather than breaking the board rail.
        board: isBoardId(board) ? board : '',
        noticed: String(r.noticed ?? ''),
        why: String(r.why ?? ''),
    };
}

export async function listAllItems(userId: string): Promise<PinItem[]> {
    const client = await db();

    const itemRes = await client.execute({
        sql: `SELECT ${ITEM_COLUMNS}
              FROM moodboard_items
              WHERE user_id = ?
              ORDER BY added_at DESC`,
        args: [userId],
    });
    if (itemRes.rows.length === 0) return [];

    // Tag links and typeface links for all of this user's items, one query each.
    const [linkRes, fontRes] = await Promise.all([
        client.execute({
            sql: `SELECT l.item_id AS itemId, l.tag_id AS tagId
                  FROM moodboard_item_tags l
                  JOIN moodboard_items i ON i.id = l.item_id
                  WHERE i.user_id = ?`,
            args: [userId],
        }),
        client.execute({
            sql: `SELECT l.item_id AS itemId, l.font_id AS fontId
                  FROM moodboard_item_fonts l
                  JOIN moodboard_items i ON i.id = l.item_id
                  JOIN fonts f ON f.id = l.font_id AND f.user_id = i.user_id
                  WHERE i.user_id = ?
                  ORDER BY f.family`,
            args: [userId],
        }),
    ]);

    const tagMap = new Map<string, string[]>();
    for (const row of linkRes.rows) {
        const itemId = String(row.itemId);
        const arr = tagMap.get(itemId) ?? [];
        arr.push(String(row.tagId));
        tagMap.set(itemId, arr);
    }
    const fontMap = new Map<string, string[]>();
    for (const row of fontRes.rows) {
        const itemId = String(row.itemId);
        const arr = fontMap.get(itemId) ?? [];
        arr.push(String(row.fontId));
        fontMap.set(itemId, arr);
    }

    return itemRes.rows.map((r) => {
        const id = String(r.id);
        return toItem(r, tagMap.get(id) ?? [], fontMap.get(id) ?? []);
    });
}

export async function addItem(input: NewPinInput): Promise<void> {
    const client = await db();
    await client.execute({
        sql: `INSERT INTO moodboard_items
                (id, user_id, url, title, description, image_url, site_name, added_at, board, noticed)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
            input.id, input.userId, input.url, input.title, input.description,
            input.imageUrl, input.siteName, input.addedAt,
            input.board ?? '', input.noticed ?? '',
        ],
    });
}

export async function getItem(userId: string, id: string): Promise<PinItem | null> {
    const client = await db();
    const res = await client.execute({
        sql: `SELECT ${ITEM_COLUMNS}
              FROM moodboard_items
              WHERE id = ? AND user_id = ?`,
        args: [id, userId],
    });
    if (res.rows.length === 0) return null;

    const [linkRes, fontRes] = await Promise.all([
        client.execute({
            sql: 'SELECT tag_id AS tagId FROM moodboard_item_tags WHERE item_id = ?',
            args: [id],
        }),
        client.execute({
            sql: `SELECT l.font_id AS fontId
                  FROM moodboard_item_fonts l
                  JOIN fonts f ON f.id = l.font_id AND f.user_id = ?
                  WHERE l.item_id = ?
                  ORDER BY f.family`,
            args: [userId, id],
        }),
    ]);

    return toItem(
        res.rows[0],
        linkRes.rows.map((row) => String(row.tagId)),
        fontRes.rows.map((row) => String(row.fontId)),
    );
}

export async function updateItemMetadata(
    userId: string,
    id: string,
    patch: Partial<Pick<PinItem, 'title' | 'description' | 'imageUrl' | 'siteName'>>,
): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];
    if (patch.title !== undefined) { fields.push('title = ?'); values.push(patch.title); }
    if (patch.description !== undefined) { fields.push('description = ?'); values.push(patch.description); }
    if (patch.imageUrl !== undefined) { fields.push('image_url = ?'); values.push(patch.imageUrl); }
    if (patch.siteName !== undefined) { fields.push('site_name = ?'); values.push(patch.siteName); }
    if (fields.length === 0) return;
    values.push(id, userId);

    const client = await db();
    await client.execute({
        sql: `UPDATE moodboard_items SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        args: values as (string | number | bigint | ArrayBuffer | null)[],
    });
}

/** Board and note fields: the part of a reference its owner writes. */
export async function updateItemReference(
    userId: string,
    id: string,
    patch: ReferencePatch,
): Promise<void> {
    const fields: string[] = [];
    const values: string[] = [];
    if (patch.board !== undefined) { fields.push('board = ?'); values.push(patch.board); }
    if (patch.noticed !== undefined) { fields.push('noticed = ?'); values.push(patch.noticed); }
    if (patch.why !== undefined) { fields.push('why = ?'); values.push(patch.why); }
    if (fields.length === 0) return;
    values.push(id, userId);

    const client = await db();
    await client.execute({
        sql: `UPDATE moodboard_items SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        args: values,
    });
}

export async function deleteItem(userId: string, id: string): Promise<void> {
    const client = await db();
    // Remove dependent rows explicitly: the FK cascades only fire when the
    // connection has foreign_keys on, which a pooled remote connection may not.
    await client.batch([
        {
            sql: `DELETE FROM moodboard_item_tags
                  WHERE item_id IN (SELECT id FROM moodboard_items WHERE id = ? AND user_id = ?)`,
            args: [id, userId],
        },
        {
            sql: `DELETE FROM moodboard_item_fonts
                  WHERE item_id IN (SELECT id FROM moodboard_items WHERE id = ? AND user_id = ?)`,
            args: [id, userId],
        },
        {
            sql: 'DELETE FROM moodboard_items WHERE id = ? AND user_id = ?',
            args: [id, userId],
        },
    ], 'write');
}

// ── Tags ───────────────────────────────────────────────────────────────────

export async function listTags(userId: string, scope: TagScope = 'reference'): Promise<Tag[]> {
    const client = await db();
    const res = await client.execute({
        sql: `SELECT id, name, color, ord, created_at AS createdAt
              FROM moodboard_tags
              WHERE user_id = ? AND scope = ?
              ORDER BY ord ASC, created_at ASC`,
        args: [userId, scope],
    });
    return res.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        color: String(r.color) as TagColor,
        ord: Number(r.ord),
        createdAt: String(r.createdAt),
    }));
}

export async function createTag(userId: string, tag: Tag, scope: TagScope = 'reference'): Promise<void> {
    const client = await db();
    await client.execute({
        sql: `INSERT INTO moodboard_tags (id, user_id, name, color, ord, created_at, scope)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [tag.id, userId, tag.name, tag.color, tag.ord, tag.createdAt, scope],
    });
}

export async function nextTagOrd(userId: string): Promise<number> {
    const client = await db();
    const res = await client.execute({
        sql: 'SELECT COALESCE(MAX(ord), -1) + 1 AS n FROM moodboard_tags WHERE user_id = ?',
        args: [userId],
    });
    return Number(res.rows[0]?.n ?? 0);
}

export async function updateTag(
    userId: string,
    id: string,
    patch: Partial<Pick<Tag, 'name' | 'color'>>,
): Promise<void> {
    const fields: string[] = [];
    const values: unknown[] = [];
    if (patch.name !== undefined) { fields.push('name = ?'); values.push(patch.name); }
    if (patch.color !== undefined) { fields.push('color = ?'); values.push(patch.color); }
    if (fields.length === 0) return;
    values.push(id, userId);

    const client = await db();
    await client.execute({
        sql: `UPDATE moodboard_tags SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        args: values as (string | number | bigint | ArrayBuffer | null)[],
    });
}

export async function deleteTag(userId: string, id: string): Promise<void> {
    const client = await db();
    // Remove the links explicitly: FK cascades only fire when the connection
    // has foreign_keys on, which a pooled remote one may not.
    const owned = '(SELECT id FROM moodboard_tags WHERE id = ? AND user_id = ?)';
    await client.batch([
        { sql: `DELETE FROM moodboard_item_tags WHERE tag_id IN ${owned}`, args: [id, userId] },
        { sql: `DELETE FROM font_tags WHERE tag_id IN ${owned}`, args: [id, userId] },
        { sql: 'DELETE FROM moodboard_tags WHERE id = ? AND user_id = ?', args: [id, userId] },
    ], 'write');
}

// ── Item ↔ tag linking ─────────────────────────────────────────────────────

export async function addItemTag(userId: string, itemId: string, tagId: string): Promise<void> {
    const client = await db();
    // Ownership check on both sides — never let a user link someone else's pin/tag.
    const owns = await client.execute({
        sql: `SELECT 1 FROM moodboard_items i
              JOIN moodboard_tags t ON 1=1
              WHERE i.id = ? AND i.user_id = ?
                AND t.id = ? AND t.user_id = ? AND t.scope = 'reference'`,
        args: [itemId, userId, tagId, userId],
    });
    if (owns.rows.length === 0) return;

    await client.execute({
        sql: 'INSERT OR IGNORE INTO moodboard_item_tags (item_id, tag_id) VALUES (?, ?)',
        args: [itemId, tagId],
    });
}

export async function removeItemTag(userId: string, itemId: string, tagId: string): Promise<void> {
    const client = await db();
    const owns = await client.execute({
        sql: 'SELECT 1 FROM moodboard_items WHERE id = ? AND user_id = ?',
        args: [itemId, userId],
    });
    if (owns.rows.length === 0) return;

    await client.execute({
        sql: 'DELETE FROM moodboard_item_tags WHERE item_id = ? AND tag_id = ?',
        args: [itemId, tagId],
    });
}

// ── Item ↔ typeface linking ────────────────────────────────────────────────

/**
 * Link or unlink a fontbook face on a reference. Both rows must belong to the
 * user; anything else is ignored.
 */
export async function setItemFont(
    userId: string,
    itemId: string,
    fontId: string,
    linked: boolean,
): Promise<void> {
    const client = await db();
    const owns = await client.execute({
        sql: `SELECT 1 FROM moodboard_items i
              JOIN fonts f ON 1=1
              WHERE i.id = ? AND i.user_id = ?
                AND f.id = ? AND f.user_id = ?`,
        args: [itemId, userId, fontId, userId],
    });
    if (owns.rows.length === 0) return;

    await client.execute({
        sql: linked
            ? 'INSERT OR IGNORE INTO moodboard_item_fonts (item_id, font_id) VALUES (?, ?)'
            : 'DELETE FROM moodboard_item_fonts WHERE item_id = ? AND font_id = ?',
        args: [itemId, fontId],
    });
}
