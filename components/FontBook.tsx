'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
    addFontByFileAction, addFontByUrlAction, createFontTagAction, deleteFontAction,
    deleteFontTagAction, getFontbookAction, setFontTagAction,
} from '@/app/actions/fonts';
import type { FontRecord } from '@/lib/dal/fonts';
import type { Tag, TagColor } from '@/lib/moodboard-types';
import TagBar, { TagPicker } from './TagBar';
import {
    GOOGLE_FONTS, FONT_CATEGORIES, googleSpecimenUrl, batchedGoogleFontsCss,
    type FontCategory,
} from '@/lib/google-fonts';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, tooLargeMessage } from '@/lib/upload-limits';
import { useFontFaces } from '@/lib/use-font-faces';
import { bytesToBase64, familyFromFilename, formatFromFilename } from '@/lib/font-files';
import styles from './FontBook.module.css';

const SAMPLE = 'The quick brown fox jumps over the lazy dog. 1234567890';
const ACCEPTED_EXT = ['.woff2', '.woff', '.ttf', '.otf'];

export default function FontBook() {
    const [fonts, setFonts] = useState<FontRecord[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    // The fontbook's own tags: which exist, which filter the grid, and which
    // card has its tag menu open.
    const [tags, setTags] = useState<Tag[]>([]);
    const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
    const [tagMenuFor, setTagMenuFor] = useState<string | null>(null);

    const [url, setUrl] = useState('');
    const [pickedFile, setPickedFile] = useState<File | null>(null);
    const [familyOverride, setFamilyOverride] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ── File drop zone ──
    const [dropActive, setDropActive] = useState(false);
    const dragCounterRef = useRef(0);
    const FONT_EXTS = ['.woff2', '.woff', '.ttf', '.otf'];

    function isFontFile(dt: DataTransfer) {
        return Array.from(dt.items).some(item =>
            item.kind === 'file' && FONT_EXTS.some(ext => item.type.includes(ext.slice(1)))
        ) || Array.from(dt.types).includes('Files');
    }

    function onDragEnter(e: React.DragEvent) {
        e.preventDefault();
        if (Array.from(e.dataTransfer.types).includes('Files')) {
            dragCounterRef.current += 1;
            setDropActive(true);
        }
    }
    function onFontDragOver(e: React.DragEvent) { e.preventDefault(); }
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
        if (file) pickFile(file);
    }

    // Google Fonts picker state — search/filter Google's catalog and click
    // any preview to add it to the library in one step.
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pickerQuery, setPickerQuery] = useState('');
    const [pickerCategory, setPickerCategory] = useState<FontCategory | 'all'>('all');
    const [savingFamily, setSavingFamily] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const snap = await getFontbookAction();
                if (cancelled) return;
                setFonts(snap.fonts);
                setTags(snap.tags);
                setLoadError(null);
            } catch (err) {
                if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
            }
        })();
        return () => { cancelled = true; };
    }, []);

    // The tag menu closes on Escape or a click anywhere outside it.
    useEffect(() => {
        if (!tagMenuFor) return;
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') setTagMenuFor(null);
        }
        function onDown(e: MouseEvent) {
            if (!(e.target as Element).closest('[data-tag-menu]')) setTagMenuFor(null);
        }
        window.addEventListener('keydown', onKey);
        window.addEventListener('mousedown', onDown);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('mousedown', onDown);
        };
    }, [tagMenuFor]);

    // ── Tags ──

    const tagCounts = useMemo(() => {
        const map = new Map<string, number>();
        for (const f of fonts ?? []) for (const id of f.tagIds) map.set(id, (map.get(id) ?? 0) + 1);
        return map;
    }, [fonts]);

    const visibleFonts = useMemo(() => {
        const all = fonts ?? [];
        if (selectedTags.size === 0) return all;
        return all.filter((f) => f.tagIds.some((id) => selectedTags.has(id)));
    }, [fonts, selectedTags]);

    function toggleTagFilter(id: string) {
        setSelectedTags((cur) => {
            const next = new Set(cur);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    async function createTag(name: string, color: TagColor) {
        const tag = await createFontTagAction(name, color);
        setTags((cur) => [...cur, tag]);
    }

    async function removeTag(id: string, name: string) {
        if (!window.confirm(`Delete the "${name}" tag? Your fonts stay in the fontbook.`)) return;
        try {
            await deleteFontTagAction(id);
        } catch {
            setStatus({ kind: 'err', text: `Couldn’t delete the "${name}" tag.` });
            return;
        }
        setTags((cur) => cur.filter((t) => t.id !== id));
        setFonts((cur) => (cur ?? []).map((f) => ({ ...f, tagIds: f.tagIds.filter((t) => t !== id) })));
        setSelectedTags((cur) => {
            const next = new Set(cur);
            next.delete(id);
            return next;
        });
    }

    function applyFontTag(fontId: string, tagId: string, tagged: boolean) {
        setFonts((cur) => (cur ?? []).map((f) => f.id !== fontId ? f : {
            ...f,
            tagIds: tagged ? [...new Set([...f.tagIds, tagId])] : f.tagIds.filter((t) => t !== tagId),
        }));
    }

    async function toggleFontTag(font: FontRecord, tagId: string) {
        const tagged = !font.tagIds.includes(tagId);
        applyFontTag(font.id, tagId, tagged);
        try {
            await setFontTagAction(font.id, tagId, tagged);
        } catch {
            applyFontTag(font.id, tagId, !tagged);
            setStatus({ kind: 'err', text: `Couldn’t update the tags on ${font.family}.` });
        }
    }

    // ── Picker derivations ──

    const filteredCatalog = useMemo(() => {
        const q = pickerQuery.trim().toLowerCase();
        return GOOGLE_FONTS.filter((f) => {
            if (pickerCategory !== 'all' && f.category !== pickerCategory) return false;
            if (q && !f.family.toLowerCase().includes(q)) return false;
            return true;
        });
    }, [pickerQuery, pickerCategory]);

    const savedFamilies = useMemo(() => {
        const set = new Set<string>();
        for (const f of fonts ?? []) {
            if (f.format === 'google') set.add(f.family);
        }
        return set;
    }, [fonts]);

    // Inject a single <link> request that loads every visible picker font in
    // one round trip, so each card can render in its own face. Re-runs only
    // when the picker is open.
    useEffect(() => {
        const id = 'fontbook-picker-fonts';
        if (!pickerOpen) {
            // Clean up the picker's stylesheet when collapsed.
            const existing = document.getElementById(id);
            if (existing) existing.remove();
            return;
        }
        let link = document.getElementById(id) as HTMLLinkElement | null;
        if (!link) {
            link = document.createElement('link');
            link.id = id;
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
        // Cap the batch so the URL stays under typical limits.
        link.href = batchedGoogleFontsCss(filteredCatalog.slice(0, 80).map((f) => f.family));
    }, [pickerOpen, filteredCatalog]);

    // Load every saved face so its card renders live.
    const saved = useMemo(() => fonts ?? [], [fonts]);
    useFontFaces(saved, 'fontbook');

    // ── Add by URL ──

    async function submitUrl(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = url.trim();
        if (!trimmed || submitting) return;

        setSubmitting(true);
        setStatus({ kind: 'info', text: 'Saving…' });
        try {
            const font = await addFontByUrlAction(trimmed);
            setFonts((cur) => [font, ...(cur ?? [])]);
            setUrl('');
            setStatus({
                kind: 'ok',
                text: font.format === 'google'
                    ? `Saved ${font.family} from Google Fonts.`
                    : `Saved ${font.family} as a reference link.`,
            });
        } catch (err) {
            setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Could not save.' });
        } finally {
            setSubmitting(false);
        }
    }

    // ── Add by file ──

    function pickFile(file: File | null) {
        if (!file) {
            setPickedFile(null);
            setFamilyOverride('');
            return;
        }
        const fmt = formatFromFilename(file.name);
        if (!fmt) {
            setStatus({ kind: 'err', text: 'Only .woff2, .woff, .ttf and .otf files are supported.' });
            setPickedFile(null);
            return;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
            setStatus({ kind: 'err', text: tooLargeMessage(file.size) });
            setPickedFile(null);
            return;
        }
        setPickedFile(file);
        setFamilyOverride(familyFromFilename(file.name));
        setStatus(null);
    }

    async function submitFile(e: React.FormEvent) {
        e.preventDefault();
        if (!pickedFile || submitting) return;
        const fmt = formatFromFilename(pickedFile.name);
        if (!fmt) return;

        setSubmitting(true);
        setStatus({ kind: 'info', text: `Uploading ${pickedFile.name}…` });
        try {
            const buf = await pickedFile.arrayBuffer();
            const dataBase64 = bytesToBase64(buf);
            const font = await addFontByFileAction({
                family: familyOverride.trim() || familyFromFilename(pickedFile.name),
                fileName: pickedFile.name,
                dataBase64,
                format: fmt,
            });
            setFonts((cur) => [font, ...(cur ?? [])]);
            setPickedFile(null);
            setFamilyOverride('');
            if (fileInputRef.current) fileInputRef.current.value = '';
            setStatus({ kind: 'ok', text: `Saved ${font.family}.` });
        } catch (err) {
            setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Upload failed.' });
        } finally {
            setSubmitting(false);
        }
    }

    async function remove(id: string, family: string) {
        if (!window.confirm(`Remove "${family}" from your fontbook?`)) return;
        await deleteFontAction(id);
        setFonts((cur) => (cur ?? []).filter((f) => f.id !== id));
    }

    // ── Pick from Google Fonts catalog ──

    async function pickFromCatalog(family: string) {
        if (savingFamily) return;
        if (savedFamilies.has(family)) return;

        setSavingFamily(family);
        setStatus({ kind: 'info', text: `Saving ${family}…` });
        try {
            const font = await addFontByUrlAction(googleSpecimenUrl(family));
            setFonts((cur) => [font, ...(cur ?? [])]);
            setStatus({ kind: 'ok', text: `Saved ${family}.` });
        } catch (err) {
            setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Could not save.' });
        } finally {
            setSavingFamily(null);
        }
    }

    // ── Render ──

    return (
        <div
            className={styles.scroll}
            onDragEnter={onDragEnter}
            onDragOver={onFontDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            {dropActive && (
                <div className={styles.dropOverlay}>
                    <div className={styles.dropOverlayInner}>
                        <span className={styles.dropOverlayIcon}>Aa</span>
                        <span className={styles.dropOverlayText}>Drop font file to add</span>
                        <span className={styles.dropOverlaySub}>.woff2 · .woff · .ttf · .otf</span>
                    </div>
                </div>
            )}
            <div className={styles.container}>
                <header className={styles.header}>
                    <div>
                        <div className={styles.eyebrow}>Fontbook</div>
                        <h1 className={styles.title}>Name the <span className="clay-title-script">faces</span>.</h1>
                        <p className={styles.lede}>
                            When the type in a reference catches your eye, find out what it is and keep it here,{' '}
                            <span className="clay-highlight clay-highlight-pink">linked</span> to the references that use it.
                            Add from Google Fonts, paste a foundry link, or upload a <code>.woff2</code>,{' '}
                            <code>.woff</code>, <code>.ttf</code> or <code>.otf</code> file.
                        </p>
                    </div>
                </header>

                <div className={styles.addBar}>
                    <form className={styles.addRow} onSubmit={submitUrl}>
                        <input
                            type="url"
                            inputMode="url"
                            className={styles.urlInput}
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="Paste a Google Fonts link (or a foundry URL)…"
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                        />
                        <button type="submit" className={styles.btnPrimary} disabled={submitting || !url.trim()}>
                            {submitting && status?.kind === 'info' && status.text === 'Saving…'
                                ? <><span className={styles.spinner} /> Saving…</>
                                : '+ Save link'}
                        </button>
                        <span className={styles.divider}>or</span>
                        <button
                            type="button"
                            className={styles.btnSecondary}
                            onClick={() => fileInputRef.current?.click()}
                            title={`Upload a font file (max ${MAX_UPLOAD_LABEL})`}
                        >
                            ↑ Upload font file
                            <span className={styles.uploadHint}>max {MAX_UPLOAD_LABEL}</span>
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept={ACCEPTED_EXT.join(',')}
                            className={styles.uploadHidden}
                            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                        />
                    </form>

                    {pickedFile && (
                        <form className={styles.familyRow} onSubmit={submitFile}>
                            <span className={styles.fileMeta}>
                                ↑ {pickedFile.name} · {(pickedFile.size / 1024).toFixed(1)} KB
                            </span>
                            <input
                                type="text"
                                className={styles.familyInput}
                                value={familyOverride}
                                onChange={(e) => setFamilyOverride(e.target.value)}
                                placeholder="Family name"
                                maxLength={80}
                            />
                            <button type="submit" className={styles.btnPrimary} disabled={submitting || !familyOverride.trim()}>
                                {submitting ? <><span className={styles.spinner} /> Uploading…</> : 'Save font'}
                            </button>
                            <button
                                type="button"
                                className={styles.btnSecondary}
                                onClick={() => pickFile(null)}
                                disabled={submitting}
                            >
                                Cancel
                            </button>
                        </form>
                    )}

                    {status && (
                        <p className={`${styles.status} ${
                            status.kind === 'err' ? styles.statusErr :
                            status.kind === 'ok' ? styles.statusOk : ''
                        }`}>
                            {status.text}
                        </p>
                    )}
                </div>

                {/* ── Google Fonts picker ── */}
                <div className={styles.pickerWrap}>
                    <button
                        type="button"
                        className={`${styles.pickerToggle} ${pickerOpen ? styles.pickerToggleOpen : ''}`}
                        onClick={() => setPickerOpen((o) => !o)}
                    >
                        <span>✦ Browse Google Fonts</span>
                        <span className={styles.pickerToggleChevron}>▾</span>
                    </button>

                    {pickerOpen && (
                        <div className={styles.pickerPanel}>
                            <div className={styles.pickerHeader}>
                                <input
                                    type="search"
                                    className={styles.pickerSearch}
                                    placeholder="Search 65 designer-curated families…"
                                    value={pickerQuery}
                                    onChange={(e) => setPickerQuery(e.target.value)}
                                    autoFocus
                                />
                                <span className={styles.pickerCount}>
                                    {filteredCatalog.length} of {GOOGLE_FONTS.length}
                                </span>
                            </div>

                            <div className={styles.pickerCategories}>
                                {FONT_CATEGORIES.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        className={`${styles.pickerCategory} ${pickerCategory === cat.id ? styles.pickerCategoryActive : ''}`}
                                        onClick={() => setPickerCategory(cat.id)}
                                    >
                                        {cat.label}
                                    </button>
                                ))}
                            </div>

                            {filteredCatalog.length === 0 ? (
                                <div className={styles.pickerEmpty}>
                                    No fonts match &ldquo;{pickerQuery}&rdquo; in this category.
                                </div>
                            ) : (
                                <div className={styles.pickerGrid}>
                                    {filteredCatalog.map((font) => {
                                        const saved = savedFamilies.has(font.family);
                                        const saving = savingFamily === font.family;
                                        return (
                                            <button
                                                key={font.family}
                                                type="button"
                                                className={styles.pickerCard}
                                                onClick={() => pickFromCatalog(font.family)}
                                                disabled={saved || !!savingFamily}
                                                title={saved ? `${font.family} is already in your fontbook` : `Save ${font.family}`}
                                            >
                                                <span
                                                    className={styles.pickerCardSample}
                                                    style={{ fontFamily: `'${font.family}', sans-serif` }}
                                                >
                                                    Aa
                                                </span>
                                                <div className={styles.pickerCardFooter}>
                                                    <span className={styles.pickerCardName}>
                                                        {saving ? 'Saving…' : font.family}
                                                    </span>
                                                    {saved
                                                        ? <span className={styles.pickerCardSaved}>✓ Saved</span>
                                                        : <span className={styles.pickerCardCategory}>{font.category}</span>}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {fonts === null && !loadError ? (
                    <p style={{ color: 'var(--clay-muted)' }}>Loading your fontbook…</p>
                ) : loadError ? (
                    <div className={styles.empty}>
                        <span className={styles.emptyTitle} style={{ color: 'var(--clay-error)' }}>
                            Couldn&rsquo;t load your fonts.
                        </span>
                        <span className={styles.emptyText} style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>
                            {loadError}
                        </span>
                    </div>
                ) : (fonts ?? []).length === 0 ? (
                    <div className={styles.empty}>
                        <span className={styles.emptyTitle}>No faces named yet.</span>
                        <span className={styles.emptyText}>
                            Spot a typeface in one of your references? Add it from Google Fonts, paste
                            a foundry link, or upload the file. Then link it from the reference.
                        </span>
                    </div>
                ) : (
                    <>
                    <TagBar
                        tags={tags}
                        selected={selectedTags}
                        counts={tagCounts}
                        noun="face"
                        placeholder="e.g. Serif, Display, Body text"
                        onToggle={toggleTagFilter}
                        onClear={() => setSelectedTags(new Set())}
                        onCreate={createTag}
                        onDelete={removeTag}
                    />
                    {visibleFonts.length === 0 && (
                        <div className={styles.empty}>
                            <span className={styles.emptyTitle}>No faces with these tags.</span>
                            <span className={styles.emptyText}>
                                Tag a face from the # button on its card, or clear the filter to see them all.
                            </span>
                        </div>
                    )}
                    <div className={styles.grid}>
                        {visibleFonts.map((font) => {
                            const fontTags = tags.filter((t) => font.tagIds.includes(t.id));
                            const menuOpen = tagMenuFor === font.id;
                            const renderable = font.format === 'google' || font.hasFile;
                            const stack = renderable
                                ? `'${font.family}', sans-serif`
                                : 'var(--clay-font-display)';
                            const chipColor = font.format === 'google'
                                ? 'var(--clay-brand-pink)'
                                : font.hasFile
                                    ? 'var(--clay-brand-lavender)'
                                    : 'var(--clay-brand-peach)';
                            return (
                                <div key={font.id} className={styles.card}>
                                    <div className={styles.cardTop}>
                                        <span className={styles.cardLabel}>Family</span>
                                        <span
                                            className={styles.cardChip}
                                            style={{ ['--chip-color' as string]: chipColor }}
                                        >
                                            <span className={styles.cardChipDot} />
                                            {font.sourceLabel || (font.hasFile ? 'Local' : 'Link')}
                                        </span>
                                    </div>

                                    <div
                                        className={`${styles.familyName} ${renderable ? '' : styles.familyNameFallback}`}
                                        style={{ fontFamily: stack }}
                                    >
                                        {font.family}
                                    </div>

                                    <div className={styles.sample} style={{ fontFamily: stack }}>
                                        {SAMPLE}
                                    </div>

                                    {fontTags.length > 0 && (
                                        <div className={styles.tagRow}>
                                            {fontTags.map((t) => (
                                                <span key={t.id} data-tag-color={t.color} className={styles.tagChip}>
                                                    <span className={styles.tagChipDot} aria-hidden="true" />
                                                    {t.name}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <p className={styles.usedIn}>
                                        {font.referenceCount > 0 ? (
                                            <Link href="/library?board=typography" className={styles.usedInLink}>
                                                In {font.referenceCount} {font.referenceCount === 1 ? 'reference' : 'references'} <span aria-hidden="true">→</span>
                                            </Link>
                                        ) : (
                                            'Not linked to a reference yet'
                                        )}
                                    </p>

                                    <div className={styles.cardFoot}>
                                        {font.sourceUrl ? (
                                            <a
                                                href={font.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={styles.sourceLink}
                                            >
                                                {font.sourceUrl.replace(/^https?:\/\//, '')}
                                            </a>
                                        ) : (
                                            <span className={styles.sourceLink}>{font.fileName}</span>
                                        )}
                                        <div className={styles.cardActions} data-tag-menu={menuOpen ? '' : undefined}>
                                            <button
                                                type="button"
                                                className={`${styles.iconBtn} ${styles.iconBtnPlain}`}
                                                onClick={() => setTagMenuFor(menuOpen ? null : font.id)}
                                                aria-label={`Tag ${font.family}`}
                                                aria-expanded={menuOpen}
                                                title="Tag"
                                            >
                                                #
                                            </button>
                                            <button
                                                type="button"
                                                className={styles.iconBtn}
                                                onClick={() => remove(font.id, font.family)}
                                                aria-label={`Remove ${font.family}`}
                                                title="Remove"
                                            >
                                                ✕
                                            </button>
                                            {menuOpen && (
                                                <TagPicker
                                                    tags={tags}
                                                    activeIds={font.tagIds}
                                                    onToggle={(tagId) => toggleFontTag(font, tagId)}
                                                    className={styles.tagMenu}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    </>
                )}
            </div>
        </div>
    );
}
