'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
    addLinkAction, addPictureAction, createTagAction, deleteItemAction, deleteTagAction,
    getMoodboardAction, refreshItemAction, toggleItemFontAction, toggleItemTagAction, updateReferenceAction,
} from '@/app/actions/moodboard';
import {
    NOTE_MAX, isUpload,
    type PinItem, type ReferencePatch, type Tag, type TagColor,
} from '@/lib/moodboard-types';
import { BOARDS, CROWDED_BOARD_SIZE, getBoard, type Board, type BoardId } from '@/lib/boards';
import type { FontRecord } from '@/lib/dal/fonts';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, tooLargeMessage } from '@/lib/upload-limits';
import { useSettings, MOODBOARD_DENSITY_PX, type MoodboardDensity } from '@/contexts/SettingsContext';
import BoardPicker from './BoardPicker';
import TagBar, { TagPicker } from './TagBar';
import ReferenceSheet from './ReferenceSheet';
import styles from './Moodboard.module.css';

/** What the board rail can show: everything, one board, or the unsorted pile. */
export type BoardFilter = 'all' | BoardId | 'unsorted';

// Deterministic bento sizing — stable per item id, well-mixed across the feed.
type TileSize = 'normal' | 'wide' | 'tall' | 'feature';

function hashId(id: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < id.length; i++) {
        h ^= id.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
}

function sizeFor(item: PinItem, index: number): TileSize {
    // No image → always 1×1 (looks awkward stretched).
    if (!item.imageUrl) return 'normal';
    const h = hashId(item.id) ^ index;
    const bucket = h % 100;
    if (bucket < 5)  return 'feature';   // 5%
    if (bucket < 20) return 'wide';      // 15%
    if (bucket < 30) return 'tall';      // 10%
    return 'normal';                     // 70%
}

function hostnameOf(url: string): string {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

// Convert ArrayBuffer → base64 in chunks so large images don't blow the stack.
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

function pinterestSearch(term: string): string {
    return `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(term)}`;
}

interface Props {
    /** Board to open on, from `?board=`. */
    initialBoard?: BoardFilter;
    /** Reference to open straight away, from `?ref=`. */
    initialRef?: string;
}

export default function Moodboard({ initialBoard = 'all', initialRef }: Props) {
    const { settings, update } = useSettings();
    const density = settings.moodboardDensity;
    const tilePx = MOODBOARD_DENSITY_PX[density];

    const [items, setItems] = useState<PinItem[]>([]);
    const [tags, setTags] = useState<Tag[]>([]);
    const [fonts, setFonts] = useState<FontRecord[]>([]);
    // Wall-clock time of the last load; "n days ago" is measured against it.
    const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
    const [boardFilter, setBoardFilter] = useState<BoardFilter>(initialBoard);

    // Board + one-line note for the next save. The board follows the rail:
    // saving while looking at Typography files the reference under Typography.
    const [saveBoard, setSaveBoard] = useState<BoardId | ''>(
        initialBoard === 'all' || initialBoard === 'unsorted' ? '' : initialBoard,
    );
    const [note, setNote] = useState('');

    // The reference whose sheet is open, and whether to land in its note.
    const [openId, setOpenId] = useState<string | null>(null);
    const [openInNote, setOpenInNote] = useState(false);
    const pendingRefRef = useRef(initialRef ?? null);
    const [loaded, setLoaded] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [url, setUrl] = useState('');
    const [adding, setAdding] = useState(false);
    const uploadInputRef = useRef<HTMLInputElement>(null);

    const [status, setStatus] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);


    // Tags to apply to the next saved item
    const [pendingTagIds, setPendingTagIds] = useState<Set<string>>(new Set());

    // ── File drop zone ──
    const [dropActive, setDropActive] = useState(false);
    const dragCounterRef = useRef(0);

    function onDragEnter(e: React.DragEvent) {
        e.preventDefault();
        if (Array.from(e.dataTransfer.types).includes('Files')) {
            dragCounterRef.current += 1;
            setDropActive(true);
        }
    }
    function onDragOver(e: React.DragEvent) { e.preventDefault(); }
    function onDragLeave(e: React.DragEvent) {
        e.preventDefault();
        dragCounterRef.current -= 1;
        if (dragCounterRef.current === 0) setDropActive(false);
    }
    function onDrop(e: React.DragEvent) {
        e.preventDefault();
        dragCounterRef.current = 0;
        setDropActive(false);
        const file = e.dataTransfer.files[0];
        if (file?.type.startsWith('image/')) addPicture(file);
    }
    function togglePendingTag(id: string) {
        setPendingTagIds(cur => {
            const next = new Set(cur);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    }

    const [pickerForItemId, setPickerForItemId] = useState<string | null>(null);

    // Refresh on every action — server is the source of truth.
    async function refresh() {
        try {
            const snap = await getMoodboardAction();
            setItems(snap.items);
            setTags(snap.tags);
            setFonts(snap.fonts);
            setLoadError(null);
            // Honour a `?ref=` deep link once, on the first successful load.
            const wanted = pendingRefRef.current;
            if (wanted) {
                pendingRefRef.current = null;
                if (snap.items.some((i) => i.id === wanted)) setOpenId(wanted);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setLoadError(msg);
            // Also surface in the dev console for stack traces.
            console.error('library refresh failed:', err);
        } finally {
            setLoaded(true);
        }
    }

    useEffect(() => {
        refresh();
    }, []);

    // ── Filtering ──

    const boardCounts = useMemo(() => {
        const map = new Map<string, number>();
        for (const item of items) {
            const key = item.board || 'unsorted';
            map.set(key, (map.get(key) ?? 0) + 1);
        }
        return map;
    }, [items]);

    const boardItems = useMemo(() => {
        if (boardFilter === 'all') return items;
        if (boardFilter === 'unsorted') return items.filter((i) => !i.board);
        return items.filter((i) => i.board === boardFilter);
    }, [items, boardFilter]);

    const filteredItems = useMemo(() => {
        if (selectedTags.size === 0) return boardItems;
        return boardItems.filter((item) => item.tagIds.some((id) => selectedTags.has(id)));
    }, [boardItems, selectedTags]);

    // Tag counts follow the board in view, so tags read as sections of it.
    const tagCounts = useMemo(() => {
        const map = new Map<string, number>();
        for (const item of boardItems) for (const id of item.tagIds) map.set(id, (map.get(id) ?? 0) + 1);
        return map;
    }, [boardItems]);

    const unsortedCount = boardCounts.get('unsorted') ?? 0;

    const activeBoard: Board | null = getBoard(boardFilter);
    const openItem = openId ? items.find((i) => i.id === openId) ?? null : null;

    function chooseBoard(next: BoardFilter) {
        setBoardFilter(next);
        setSelectedTags(new Set());
        if (next !== 'all' && next !== 'unsorted') setSaveBoard(next);
        // Keep the URL shareable without a navigation.
        window.history.replaceState(null, '', next === 'all' ? '/library' : `/library?board=${next}`);
    }

    function openReference(id: string, inNote = false) {
        setPickerForItemId(null);
        setOpenInNote(inNote);
        setOpenId(id);
    }

    function toggleTagFilter(id: string) {
        setSelectedTags((cur) => {
            const next = new Set(cur);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    function clearFilters() {
        setSelectedTags(new Set());
    }

    // ── Add link ──

    function savedWhere(item: PinItem): string {
        const board = getBoard(item.board);
        return board ? `Saved to ${board.name}` : 'Saved, unsorted';
    }

    async function add(e: React.FormEvent) {
        e.preventDefault();
        const value = url.trim();
        if (!value || adding) return;

        setAdding(true);
        setStatus({ kind: 'info', text: 'Fetching preview…' });
        try {
            const tagIds = [...pendingTagIds];
            const { item, enriched } = await addLinkAction(value, tagIds, { board: saveBoard, noticed: note });
            setItems((cur) => [item, ...cur]);
            setUrl('');
            setNote('');
            setPendingTagIds(new Set());
            const where = savedWhere(item);
            setStatus({
                kind: 'ok',
                text: enriched
                    ? `${where} · ${item.siteName || hostnameOf(item.url)}`
                    : `${where} · ${hostnameOf(item.url)} (no preview, the site may block scrapers)`,
            });
        } catch (err) {
            setStatus({
                kind: 'err',
                text: err instanceof Error ? err.message : 'Could not save that link.',
            });
        } finally {
            setAdding(false);
        }
    }

    // ── Add picture (file upload) ──

    async function addPicture(file: File) {
        if (adding) return;
        if (file.size > MAX_UPLOAD_BYTES) {
            setStatus({ kind: 'err', text: tooLargeMessage(file.size) });
            return;
        }
        setAdding(true);
        setStatus({ kind: 'info', text: `Uploading ${file.name}…` });
        try {
            const tagIds = [...pendingTagIds];
            const buf = await file.arrayBuffer();
            const dataBase64 = arrayBufferToBase64(buf);
            const { item } = await addPictureAction({
                dataBase64,
                fileName: file.name,
                mimeType: file.type || 'image/png',
                tagIds,
                meta: { board: saveBoard, noticed: note },
            });
            setItems((cur) => [item, ...cur]);
            setNote('');
            setPendingTagIds(new Set());
            setStatus({ kind: 'ok', text: `${savedWhere(item)} · ${file.name}` });
        } catch (err) {
            setStatus({
                kind: 'err',
                text: err instanceof Error ? err.message : 'Could not save the picture.',
            });
        } finally {
            setAdding(false);
        }
    }

    async function removeItem(id: string) {
        if (!window.confirm('Remove this reference from your library? Its note goes with it.')) return;
        await deleteItemAction(id);
        setOpenId((cur) => (cur === id ? null : cur));
        setItems((cur) => cur.filter((i) => i.id !== id));
    }

    /** Save a board or note change from the reference sheet. */
    async function patchReference(id: string, patch: ReferencePatch) {
        const stored = await updateReferenceAction(id, patch);
        setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...stored } : i)));
    }

    async function refreshItem(item: PinItem) {
        setStatus({ kind: 'info', text: 'Refreshing preview…' });
        try {
            const updated = await refreshItemAction(item.id, item.url);
            setItems((cur) => cur.map((i) => (i.id === item.id ? updated : i)));
            setStatus({ kind: 'ok', text: 'Preview refreshed.' });
        } catch {
            setStatus({ kind: 'err', text: 'Refresh failed. The previous preview is still there.' });
        }
    }

    // ── Tag CRUD ──

    async function createNewTag(name: string, color: TagColor) {
        const tag = await createTagAction(name, color);
        setTags((cur) => [...cur, tag]);
    }

    async function removeTag(id: string, name: string) {
        if (!window.confirm(`Delete the "${name}" tag? References keep their board and other tags.`)) return;
        await deleteTagAction(id);
        setTags((cur) => cur.filter((t) => t.id !== id));
        setItems((cur) => cur.map((i) => ({ ...i, tagIds: i.tagIds.filter((tid) => tid !== id) })));
        setSelectedTags((cur) => {
            const next = new Set(cur);
            next.delete(id);
            return next;
        });
    }

    /** A face saved from the reference sheet: add it to the fontbook list, then link it. */
    async function addFaceToReference(itemId: string, font: FontRecord) {
        setFonts((cur) => (cur.some((f) => f.id === font.id) ? cur : [font, ...cur]));
        await toggleItemFont(itemId, font.id);
    }

    async function toggleItemFont(itemId: string, fontId: string) {
        const linked = await toggleItemFontAction(itemId, fontId);
        setItems((cur) =>
            cur.map((i) =>
                i.id === itemId
                    ? {
                          ...i,
                          fontIds: linked
                              ? [...new Set([...i.fontIds, fontId])]
                              : i.fontIds.filter((f) => f !== fontId),
                      }
                    : i,
            ),
        );
    }

    async function toggleItemTag(itemId: string, tagId: string) {
        const enabled = await toggleItemTagAction(itemId, tagId);
        setItems((cur) =>
            cur.map((i) =>
                i.id === itemId
                    ? {
                          ...i,
                          tagIds: enabled
                              ? [...new Set([...i.tagIds, tagId])]
                              : i.tagIds.filter((t) => t !== tagId),
                      }
                    : i,
            ),
        );
    }

    // ── Render ──

    const crowded = activeBoard !== null && boardItems.length >= CROWDED_BOARD_SIZE && selectedTags.size === 0;

    return (
        <div
            className={styles.scroll}
            data-clay-focus
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            {dropActive && (
                <div className={styles.dropOverlay}>
                    <div className={styles.dropOverlayInner}>
                        <span className={styles.dropOverlayIcon}>◰</span>
                        <span className={styles.dropOverlayText}>
                            Drop to save{getBoard(saveBoard) ? ` to ${getBoard(saveBoard)!.name}` : ''}
                        </span>
                    </div>
                </div>
            )}
            <div className={styles.container}>
                <header className={styles.header}>
                    <div>
                        <div className={styles.eyebrow}>
                            Library{loaded && !loadError ? ` · ${items.length} reference${items.length === 1 ? '' : 's'}` : ''}
                        </div>
                        <h1 className={styles.title}>Every link, in one <span className="clay-title-script">place</span>.</h1>
                        <p className={styles.lede}>
                            Paste a link or drop an image, give it a home in one of five boards, and say in a
                            line what caught your eye. That line is how you find it again.
                        </p>
                    </div>
                    <DensityPicker
                        value={density}
                        onChange={(d) => update({ moodboardDensity: d })}
                    />
                </header>

                <form className={styles.addBar} onSubmit={add}>
                    <input
                        type="url"
                        inputMode="url"
                        className={styles.addInput}
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="Paste a link to save…"
                        aria-label="Link to save"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="off"
                    />
                    <button
                        type="submit"
                        className={`${styles.btnPrimary} clay-gradient-border clay-gradient-border-animated`}
                        disabled={adding || !url.trim()}
                    >
                        {adding ? <><span className={styles.spinner} /> Saving…</> : '+ Save reference'}
                    </button>
                    <button
                        type="button"
                        className={styles.uploadBtn}
                        onClick={() => uploadInputRef.current?.click()}
                        disabled={adding}
                        title={`Upload a picture from your machine (max ${MAX_UPLOAD_LABEL})`}
                        aria-label={`Upload a picture, max ${MAX_UPLOAD_LABEL}`}
                    >
                        ↑ Upload
                        <span className={styles.uploadHint}>max {MAX_UPLOAD_LABEL}</span>
                    </button>
                    <input
                        ref={uploadInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) addPicture(file);
                            // Reset so picking the same file again still triggers change
                            if (uploadInputRef.current) uploadInputRef.current.value = '';
                        }}
                    />

                    <div className={styles.addRow}>
                        <span className={styles.addRowLabel}>Board</span>
                        <BoardPicker value={saveBoard} onChange={setSaveBoard} label="Board for the next reference" />
                    </div>
                    <div className={styles.addRow}>
                        <label className={styles.addRowLabel} htmlFor="save-note">Why</label>
                        <input
                            id="save-note"
                            type="text"
                            className={styles.noteInput}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            maxLength={NOTE_MAX}
                            placeholder="What caught your eye? One line is enough."
                        />
                    </div>
                    {tags.length > 0 && (
                        <div className={styles.addRow}>
                            <span className={styles.addRowLabel}>Tags</span>
                            <div className={styles.addRowPills}>
                                {tags.map(t => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        data-tag-color={t.color}
                                        className={`${styles.addBarTagPill} ${pendingTagIds.has(t.id) ? styles.addBarTagPillActive : ''}`}
                                        aria-pressed={pendingTagIds.has(t.id)}
                                        onClick={() => togglePendingTag(t.id)}
                                    >
                                        <span className={styles.tagPillDot} />
                                        {t.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {status && (
                        <p
                            role="status"
                            className={`${styles.addStatus} ${
                                status.kind === 'err' ? styles.addStatusErr :
                                status.kind === 'ok' ? styles.addStatusOk : ''
                            }`}
                        >
                            {status.text}
                        </p>
                    )}
                </form>

                <nav className={styles.boardRail} aria-label="Boards">
                    <BoardTab
                        label="All"
                        count={items.length}
                        active={boardFilter === 'all'}
                        onClick={() => chooseBoard('all')}
                    />
                    {BOARDS.map((b) => (
                        <BoardTab
                            key={b.id}
                            board={b.id}
                            label={b.name}
                            count={boardCounts.get(b.id) ?? 0}
                            active={boardFilter === b.id}
                            onClick={() => chooseBoard(b.id)}
                        />
                    ))}
                    {(unsortedCount > 0 || boardFilter === 'unsorted') && (
                        <BoardTab
                            board="unsorted"
                            label="Unsorted"
                            count={unsortedCount}
                            active={boardFilter === 'unsorted'}
                            onClick={() => chooseBoard('unsorted')}
                        />
                    )}
                </nav>

                {activeBoard && boardItems.length > 0 && (
                    <p className={styles.boardIntro} data-board={activeBoard.id}>
                        <span className={styles.boardIntroText}>{activeBoard.collect}</span>
                        <span className={styles.boardIntroBeyond}>
                            Look beyond interfaces: {activeBoard.lookBeyond.charAt(0).toLowerCase() + activeBoard.lookBeyond.slice(1)}
                        </span>
                        {crowded && (
                            <span className={styles.boardIntroNudge}>
                                {boardItems.length} references here. When one subject inside this board has enough of
                                its own, give it a tag so it stays easy to scan.
                            </span>
                        )}
                    </p>
                )}
                {boardFilter === 'unsorted' && boardItems.length > 0 && (
                    <p className={styles.boardIntro} data-board="unsorted">
                        <span className={styles.boardIntroText}>
                            These have no board yet. Open one and give it a home.
                        </span>
                    </p>
                )}

                <TagBar
                    tags={tags}
                    selected={selectedTags}
                    counts={tagCounts}
                    onToggle={toggleTagFilter}
                    onClear={clearFilters}
                    noun="reference"
                    onCreate={createNewTag}
                    onDelete={removeTag}
                />

                {!loaded ? (
                    <p style={{ color: 'var(--clay-muted)' }}>Loading your library…</p>
                ) : loadError ? (
                    <div className={styles.empty} style={{ borderStyle: 'solid', borderColor: 'var(--clay-error)' }}>
                        <span className={styles.emptyTitle}>Your library didn&rsquo;t load.</span>
                        <span className={styles.emptyText} style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, whiteSpace: 'pre-wrap' }}>
                            {loadError}
                        </span>
                        <button type="button" className={styles.btnSecondary} onClick={refresh} style={{ marginTop: 8 }}>
                            ↻ Try again
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <div className={`${styles.empty} ${styles.emptyStart}`}>
                        <span className={styles.emptyTitle}>Start with five boards.</span>
                        <span className={styles.emptyText}>
                            Every reference you save goes into one of them. Pick a board, go looking for something
                            outside your usual taste, and save the first thing that makes you look twice.
                        </span>
                        <ul className={styles.startList}>
                            {BOARDS.map((b) => (
                                <li key={b.id} data-board={b.id} className={styles.startRow}>
                                    <button type="button" className={styles.startBoard} onClick={() => chooseBoard(b.id)}>
                                        <span className={styles.startDot} aria-hidden="true" />
                                        {b.name}
                                    </button>
                                    <span className={styles.startCollect}>{b.collect}</span>
                                </li>
                            ))}
                        </ul>
                        <Link href="/sources" className={styles.inlineLink}>Where to find references →</Link>
                    </div>
                ) : activeBoard && boardItems.length === 0 ? (
                    <div className={styles.empty} data-board={activeBoard.id}>
                        <span className={styles.emptyTitle}>Nothing in {activeBoard.name} yet.</span>
                        <span className={styles.emptyText}>
                            {activeBoard.collect} Look beyond interfaces too: {activeBoard.lookBeyond.charAt(0).toLowerCase() + activeBoard.lookBeyond.slice(1)}
                        </span>
                        <div className={styles.searches}>
                            <span className={styles.searchesLabel}>Search Pinterest for</span>
                            {activeBoard.searches.map((term) => (
                                <a
                                    key={term}
                                    href={pinterestSearch(term)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={styles.searchChip}
                                >
                                    {term} <span aria-hidden="true">↗</span>
                                </a>
                            ))}
                        </div>
                        <Link href={`/sources#${activeBoard.id}`} className={styles.inlineLink}>
                            More places to look for {activeBoard.short.toLowerCase()} →
                        </Link>
                    </div>
                ) : filteredItems.length === 0 ? (
                    <div className={styles.empty}>
                        <span className={styles.emptyTitle}>
                            {selectedTags.size > 0 ? 'No references with these tags here.' : 'Nothing unsorted. Every reference has a home.'}
                        </span>
                        <span className={styles.emptyText}>
                            {selectedTags.size > 0
                                ? 'Clear the tag filter, or switch to another board.'
                                : 'Pick a board above to browse it.'}
                        </span>
                        {selectedTags.size > 0 && (
                            <button type="button" className={styles.btnSecondary} onClick={clearFilters}>
                                Clear tag filter
                            </button>
                        )}
                    </div>
                ) : (
                    <div
                        className={styles.bento}
                        style={{ ['--bento-tile-min' as string]: `${tilePx}px` }}
                    >
                        {filteredItems.map((item, idx) => (
                            <Tile
                                key={item.id}
                                item={item}
                                size={sizeFor(item, idx)}
                                tags={tags}
                                showBoard={boardFilter === 'all'}
                                onOpen={(inNote) => openReference(item.id, inNote)}
                                onRemove={() => removeItem(item.id)}
                                pickerOpen={pickerForItemId === item.id}
                                onTogglePicker={() =>
                                    setPickerForItemId(pickerForItemId === item.id ? null : item.id)
                                }
                                onToggleTag={(tagId) => toggleItemTag(item.id, tagId)}
                            />
                        ))}
                    </div>
                )}
            </div>

            {openItem && (
                <ReferenceSheet
                    key={openItem.id}
                    item={openItem}
                    tags={tags}
                    fonts={fonts}
                    focusNote={openInNote}
                    onClose={() => setOpenId(null)}
                    onPatch={(patch) => patchReference(openItem.id, patch)}
                    onToggleTag={(tagId) => toggleItemTag(openItem.id, tagId)}
                    onToggleFont={(fontId) => toggleItemFont(openItem.id, fontId)}
                    onAddFace={(font) => addFaceToReference(openItem.id, font)}
                    onRefresh={() => refreshItem(openItem)}
                    onRemove={() => removeItem(openItem.id)}
                />
            )}
        </div>
    );
}

// ── Sub-components ──

interface DensityPickerProps {
    value: MoodboardDensity;
    onChange: (next: MoodboardDensity) => void;
}

const DENSITY_OPTIONS: { value: MoodboardDensity; label: string; tiles: number }[] = [
    { value: 'tight',       label: 'Tight',       tiles: 8 },
    { value: 'compact',     label: 'Compact',     tiles: 6 },
    { value: 'comfortable', label: 'Comfortable', tiles: 4 },
    { value: 'spacious',    label: 'Spacious',    tiles: 3 },
];

function DensityPicker({ value, onChange }: DensityPickerProps) {
    return (
        <div className={styles.densityWrap}>
            <span className={styles.densityLabel}>tiles per row</span>
            <div className={styles.densitySegmented} role="radiogroup" aria-label="Library tile density">
                {DENSITY_OPTIONS.map((opt) => {
                    const active = value === opt.value;
                    return (
                        <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`${styles.densitySegment} ${active ? styles.densitySegmentActive : ''}`}
                            onClick={() => onChange(opt.value)}
                            title={`${opt.label} — about ${opt.tiles} tiles per row`}
                        >
                            <DensityGlyph tiles={opt.tiles} />
                            <span className={styles.densitySegmentLabel}>{opt.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Tiny inline SVG mosaic — visually telegraphs each density preset by
 * drawing that many tiles in a small bento-ish arrangement.
 */
function DensityGlyph({ tiles }: { tiles: number }) {
    // Build N small rects in a single row, scaled to fit a fixed 20×12 viewport.
    const w = 20;
    const h = 12;
    const gap = 1;
    const tileW = (w - gap * (tiles - 1)) / tiles;
    return (
        <svg viewBox={`0 0 ${w} ${h}`} className={styles.densityGlyph} aria-hidden="true">
            {Array.from({ length: tiles }).map((_, i) => (
                <rect
                    key={i}
                    x={i * (tileW + gap)}
                    y={0}
                    width={tileW}
                    height={h}
                    rx={1}
                />
            ))}
        </svg>
    );
}

interface BoardTabProps {
    /** Omitted for the "All" tab. */
    board?: BoardId | 'unsorted';
    label: string;
    count: number;
    active: boolean;
    onClick: () => void;
}

function BoardTab({ board, label, count, active, onClick }: BoardTabProps) {
    return (
        <button
            type="button"
            data-board={board}
            className={`${styles.boardTab} ${active ? styles.boardTabActive : ''} ${board ? '' : styles.boardTabAll}`}
            aria-pressed={active}
            onClick={onClick}
        >
            {board && <span className={styles.boardTabDot} aria-hidden="true" />}
            <span>{label}</span>
            <span className={styles.boardTabCount}>{count}</span>
        </button>
    );
}

interface TileProps {
    item: PinItem;
    size: TileSize;
    tags: Tag[];
    /** Show which board the reference is in (only useful on the "All" view). */
    showBoard: boolean;
    /** Open the reference sheet; `true` lands in the note field. */
    onOpen: (inNote: boolean) => void;
    onRemove: () => void;
    pickerOpen: boolean;
    onTogglePicker: () => void;
    onToggleTag: (tagId: string) => void;
}

function Tile({ item, size, tags, showBoard, onOpen, onRemove, pickerOpen, onTogglePicker, onToggleTag }: TileProps) {
    const sizeClass =
        size === 'wide' ? styles.tileWide :
        size === 'tall' ? styles.tileTall :
        size === 'feature' ? styles.tileFeatured : '';

    const upload = isUpload(item);
    const host = upload ? 'Uploaded' : hostnameOf(item.url);
    const title = item.title || host;
    const itemTags = tags.filter((t) => item.tagIds.includes(t.id));
    const noteLine = item.noticed || item.why;
    const board = getBoard(item.board);

    return (
        <div className={`${styles.tile} ${sizeClass}`} data-board={item.board || 'unsorted'}>
            <button
                type="button"
                className={styles.tileOpen}
                onClick={() => onOpen(false)}
                aria-label={`Open ${title}`}
            >
                {item.imageUrl ? (
                    <span
                        className={styles.tileImage}
                        style={{ backgroundImage: `url("${item.imageUrl}")` }}
                    />
                ) : (
                    <span className={styles.tileFallback}>{host}</span>
                )}
                {noteLine && <span className={styles.tileNote}>{noteLine}</span>}
                <span className={styles.tileBody}>
                    <span className={styles.tileTitle}>{title}</span>
                    <span className={styles.tileMeta}>
                        {showBoard && board && (
                            <span className={styles.tileBoardDot} title={board.name} aria-hidden="true" />
                        )}
                        <span className={styles.tileSite}>
                            {showBoard && board ? `${board.short} · ` : ''}{item.siteName || host}
                        </span>
                    </span>
                    {itemTags.length > 0 && (
                        <span className={styles.tileTagRow}>
                            {itemTags.map((t) => (
                                <span
                                    key={t.id}
                                    data-tag-color={t.color}
                                    className={styles.tileTagPill}
                                >
                                    {t.name}
                                </span>
                            ))}
                        </span>
                    )}
                </span>
            </button>

            {!noteLine && (
                <button
                    type="button"
                    className={styles.tileWhy}
                    onClick={() => onOpen(true)}
                    aria-label={`Add a note to ${title}`}
                >
                    why this one?
                </button>
            )}

            <div className={styles.tileActions}>
                {!upload && (
                    <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.iconBtn}
                        aria-label={`Open source of ${title} in a new tab`}
                        title="Open source"
                    >
                        ↗
                    </a>
                )}
                <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={onTogglePicker}
                    aria-label="Tag this reference"
                    aria-expanded={pickerOpen}
                    title="Tag"
                >
                    #
                </button>
                <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                    onClick={onRemove}
                    aria-label="Remove from library"
                    title="Remove"
                >
                    ✕
                </button>
            </div>

            {pickerOpen && (
                <TagPicker
                    tags={tags}
                    activeIds={item.tagIds}
                    onToggle={onToggleTag}
                    className={styles.tagPicker}
                />
            )}
        </div>
    );
}
