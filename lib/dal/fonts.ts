import { db } from '../db';

export type FontFormat = 'google' | 'link' | 'woff2' | 'woff' | 'ttf' | 'otf';

export interface FontRecord {
    id: string;
    family: string;
    sourceUrl: string;
    sourceLabel: string;
    format: FontFormat;
    fileName: string;
    addedAt: string;
    /** True if a BLOB is stored — clients use it to know whether to fetch
     *  the binary via /api/fonts/[id]. */
    hasFile: boolean;
    /** How many saved references this face is linked to. */
    referenceCount: number;
    /** Fontbook tags on this face, by tag id. */
    tagIds: string[];
}

export interface NewFontInput {
    id: string;
    userId: string;
    family: string;
    sourceUrl: string;
    sourceLabel: string;
    format: FontFormat;
    fileName: string;
    data: Uint8Array | null;
    addedAt: string;
}

export async function listFonts(userId: string): Promise<FontRecord[]> {
    const client = await db();
    const res = await client.execute({
        sql: `SELECT id, family, source_url AS sourceUrl, source_label AS sourceLabel,
                     format, file_name AS fileName, added_at AS addedAt,
                     CASE WHEN data IS NULL THEN 0 ELSE 1 END AS hasFile,
                     (SELECT COUNT(*) FROM moodboard_item_fonts l
                       JOIN moodboard_items i ON i.id = l.item_id
                       WHERE l.font_id = fonts.id AND i.user_id = fonts.user_id) AS referenceCount
              FROM fonts
              WHERE user_id = ?
              ORDER BY added_at DESC`,
        args: [userId],
    });
    if (res.rows.length === 0) return [];

    const tagRes = await client.execute({
        sql: `SELECT l.font_id AS fontId, l.tag_id AS tagId
              FROM font_tags l
              JOIN fonts f ON f.id = l.font_id
              JOIN moodboard_tags t ON t.id = l.tag_id AND t.user_id = f.user_id
              WHERE f.user_id = ?`,
        args: [userId],
    });
    const tagMap = new Map<string, string[]>();
    for (const row of tagRes.rows) {
        const fontId = String(row.fontId);
        const arr = tagMap.get(fontId) ?? [];
        arr.push(String(row.tagId));
        tagMap.set(fontId, arr);
    }

    return res.rows.map((r) => ({
        id: String(r.id),
        family: String(r.family),
        sourceUrl: String(r.sourceUrl ?? ''),
        sourceLabel: String(r.sourceLabel ?? ''),
        format: String(r.format ?? 'link') as FontFormat,
        fileName: String(r.fileName ?? ''),
        addedAt: String(r.addedAt),
        hasFile: Number(r.hasFile) === 1,
        referenceCount: Number(r.referenceCount ?? 0),
        tagIds: tagMap.get(String(r.id)) ?? [],
    }));
}

export async function addFont(input: NewFontInput): Promise<void> {
    const client = await db();
    await client.execute({
        sql: `INSERT INTO fonts
                (id, user_id, family, source_url, source_label, format, file_name, data, added_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
            input.id,
            input.userId,
            input.family,
            input.sourceUrl,
            input.sourceLabel,
            input.format,
            input.fileName,
            input.data,
            input.addedAt,
        ],
    });
}

export async function deleteFont(userId: string, id: string): Promise<void> {
    const client = await db();
    // Unlink it from references and tags first: FK cascades only fire when
    // the connection has foreign_keys on, which a pooled remote one may not.
    await client.batch([
        {
            sql: `DELETE FROM font_tags
                  WHERE font_id IN (SELECT id FROM fonts WHERE id = ? AND user_id = ?)`,
            args: [id, userId],
        },
        {
            sql: `DELETE FROM moodboard_item_fonts
                  WHERE font_id IN (SELECT id FROM fonts WHERE id = ? AND user_id = ?)`,
            args: [id, userId],
        },
        {
            sql: 'DELETE FROM fonts WHERE id = ? AND user_id = ?',
            args: [id, userId],
        },
    ], 'write');
}

/**
 * Put a fontbook tag on a face, or take it off. Both rows must belong to the
 * user and the tag must be a fontbook tag; anything else is ignored.
 */
export async function setFontTag(
    userId: string,
    fontId: string,
    tagId: string,
    tagged: boolean,
): Promise<void> {
    const client = await db();
    const owns = await client.execute({
        sql: `SELECT 1 FROM fonts f
              JOIN moodboard_tags t ON t.user_id = f.user_id
              WHERE f.id = ? AND f.user_id = ? AND t.id = ? AND t.scope = 'font'`,
        args: [fontId, userId, tagId],
    });
    if (owns.rows.length === 0) return;

    await client.execute(tagged
        ? { sql: 'INSERT OR IGNORE INTO font_tags (font_id, tag_id) VALUES (?, ?)', args: [fontId, tagId] }
        : { sql: 'DELETE FROM font_tags WHERE font_id = ? AND tag_id = ?', args: [fontId, tagId] });
}

/** Returns the raw font bytes + format for the API route to stream. */
export async function getFontFile(
    userId: string,
    id: string,
): Promise<{ data: Uint8Array; format: FontFormat } | null> {
    const client = await db();
    const res = await client.execute({
        sql: 'SELECT data, format FROM fonts WHERE id = ? AND user_id = ?',
        args: [id, userId],
    });
    const row = res.rows[0];
    if (!row || row.data === null || row.data === undefined) return null;
    const data = row.data as ArrayBuffer | Uint8Array;
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    return { data: bytes, format: String(row.format) as FontFormat };
}
