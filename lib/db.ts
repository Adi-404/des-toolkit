import { createClient, type Client } from '@libsql/client';
import path from 'path';
import fs from 'fs';

declare global {
    var _desToolkitClient: Client | undefined;
    var _desToolkitSchema: Promise<void> | undefined;
}

function buildClient(): Client {
    // `??` only catches null/undefined; an empty string in .env.local would
    // pass through. `||` + `.trim()` is what we actually want here.
    const url = process.env.TURSO_DATABASE_URL?.trim() || buildLocalUrl();
    const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
    return createClient({ url, authToken });
}

function buildLocalUrl(): string {
    // For local dev, ensure the data dir exists and use a file: libSQL URL.
    const dir = path.join(process.cwd(), 'data');
    fs.mkdirSync(dir, { recursive: true });
    return `file:${path.join(dir, 'des-toolkit.db')}`;
}

const SCHEMA = [
    // Per-user key-value preferences (color picker last value, diff text, etc.).
    // Anonymous reads/writes are no-ops at the action layer — table itself
    // requires a user_id row.
    `CREATE TABLE IF NOT EXISTS settings (
        user_id TEXT NOT NULL,
        key     TEXT NOT NULL,
        value   TEXT NOT NULL,
        PRIMARY KEY (user_id, key)
    )`,

    // Saved references (the table keeps its original "moodboard" name).
    // The board + note columns are added by COLUMN_MIGRATIONS below so that
    // databases created before the reference-library rebrand pick them up.
    `CREATE TABLE IF NOT EXISTS moodboard_items (
        id          TEXT PRIMARY KEY,
        user_id     TEXT NOT NULL,
        url         TEXT NOT NULL,
        title       TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        image_url   TEXT NOT NULL DEFAULT '',
        site_name   TEXT NOT NULL DEFAULT '',
        added_at    TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS moodboard_items_user ON moodboard_items(user_id)`,

    // iOS-style colour tags.
    `CREATE TABLE IF NOT EXISTS moodboard_tags (
        id         TEXT PRIMARY KEY,
        user_id    TEXT NOT NULL,
        name       TEXT NOT NULL,
        color      TEXT NOT NULL DEFAULT 'pink',
        ord        INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS moodboard_tags_user ON moodboard_tags(user_id)`,

    // Item ↔ tag join. user_id is implicit via the parent rows; we just need
    // the FKs to cascade-delete properly.
    `CREATE TABLE IF NOT EXISTS moodboard_item_tags (
        item_id TEXT NOT NULL REFERENCES moodboard_items(id) ON DELETE CASCADE,
        tag_id  TEXT NOT NULL REFERENCES moodboard_tags(id) ON DELETE CASCADE,
        PRIMARY KEY (item_id, tag_id)
    )`,
    `CREATE INDEX IF NOT EXISTS moodboard_item_tags_tag ON moodboard_item_tags(tag_id)`,

    // ── fontbook ──────────────────────────────────────────────────────────
    // A font is either a hosted reference (source_url + family + format='google'|'link')
    // or a raw uploaded file (data BLOB + format = 'woff2'|'woff'|'ttf'|'otf').
    `CREATE TABLE IF NOT EXISTS fonts (
        id            TEXT PRIMARY KEY,
        user_id       TEXT NOT NULL,
        family        TEXT NOT NULL,
        source_url    TEXT NOT NULL DEFAULT '',
        source_label  TEXT NOT NULL DEFAULT '',
        format        TEXT NOT NULL DEFAULT 'link',
        file_name     TEXT NOT NULL DEFAULT '',
        data          BLOB,
        added_at      TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS fonts_user ON fonts(user_id)`,

    // Reference ↔ typeface join: the faces from the fontbook that a saved
    // reference uses. Ownership is implicit via the parent rows, as with tags.
    `CREATE TABLE IF NOT EXISTS moodboard_item_fonts (
        item_id TEXT NOT NULL REFERENCES moodboard_items(id) ON DELETE CASCADE,
        font_id TEXT NOT NULL REFERENCES fonts(id) ON DELETE CASCADE,
        PRIMARY KEY (item_id, font_id)
    )`,
    `CREATE INDEX IF NOT EXISTS moodboard_item_fonts_font ON moodboard_item_fonts(font_id)`,

    // Typeface ↔ tag join. Fontbook tags live in moodboard_tags with
    // scope = 'font', so the library and the fontbook each keep their own set.
    `CREATE TABLE IF NOT EXISTS font_tags (
        font_id TEXT NOT NULL REFERENCES fonts(id) ON DELETE CASCADE,
        tag_id  TEXT NOT NULL REFERENCES moodboard_tags(id) ON DELETE CASCADE,
        PRIMARY KEY (font_id, tag_id)
    )`,
    `CREATE INDEX IF NOT EXISTS font_tags_tag ON font_tags(tag_id)`,
];

/**
 * Additive column migrations. `CREATE TABLE IF NOT EXISTS` never alters a
 * table that already exists, and SQLite has no `ADD COLUMN IF NOT EXISTS`,
 * so each column is added only when `pragma_table_info` doesn't list it.
 * Every column is NOT NULL with a default, so existing rows stay valid.
 */
const COLUMN_MIGRATIONS: { table: string; column: string; ddl: string }[] = [
    // The one board a reference lives in ('' = unsorted). See lib/boards.ts.
    { table: 'moodboard_items', column: 'board',    ddl: `TEXT NOT NULL DEFAULT ''` },
    // The save note: what I noticed and why I saved it.
    { table: 'moodboard_items', column: 'noticed',  ddl: `TEXT NOT NULL DEFAULT ''` },
    { table: 'moodboard_items', column: 'why',      ddl: `TEXT NOT NULL DEFAULT ''` },
    // Which page a tag belongs to: 'reference' (library) or 'font' (fontbook).
    { table: 'moodboard_tags',  column: 'scope',    ddl: `TEXT NOT NULL DEFAULT 'reference'` },
];

async function applyColumnMigrations(client: Client): Promise<void> {
    const seen = new Map<string, Set<string>>();
    for (const m of COLUMN_MIGRATIONS) {
        let columns = seen.get(m.table);
        if (!columns) {
            const info = await client.execute(`SELECT name FROM pragma_table_info('${m.table}')`);
            columns = new Set(info.rows.map((r) => String(r.name)));
            seen.set(m.table, columns);
        }
        if (columns.has(m.column)) continue;
        try {
            await client.execute(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.ddl}`);
        } catch (err) {
            // Two cold starts can race to add the same column; the loser's
            // "duplicate column name" error means the work is already done.
            if (!/duplicate column/i.test(err instanceof Error ? err.message : String(err))) throw err;
        }
        columns.add(m.column);
    }
}

async function applySchema(client: Client): Promise<void> {
    // Foreign keys aren't enforced by default on libSQL; turn them on
    // before running any DDL so the FKs above actually cascade.
    await client.execute('PRAGMA foreign_keys = ON');
    for (const stmt of SCHEMA) {
        await client.execute(stmt);
    }
    await applyColumnMigrations(client);
    await client.execute('CREATE INDEX IF NOT EXISTS moodboard_items_board ON moodboard_items(user_id, board)');
}

/** Get the libSQL client, ensuring schema has been applied. */
export async function db(): Promise<Client> {
    const client = global._desToolkitClient ?? (global._desToolkitClient = buildClient());
    if (!global._desToolkitSchema) {
        global._desToolkitSchema = applySchema(client).catch((err) => {
            // Reset on failure so a retry can re-attempt the schema apply.
            global._desToolkitSchema = undefined;
            throw err;
        });
    }
    await global._desToolkitSchema;
    return client;
}
