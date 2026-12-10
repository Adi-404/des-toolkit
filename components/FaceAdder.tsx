'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { addFontByFileAction, addFontByUrlAction } from '@/app/actions/fonts';
import type { FontRecord } from '@/lib/dal/fonts';
import {
    FONT_FILE_EXTENSIONS, bytesToBase64, familyFromFilename, formatFromFilename, googleFamilyFromUrl,
} from '@/lib/font-files';
import {
    FONT_CATEGORIES, GOOGLE_FONTS, batchedGoogleFontsCss, googleSpecimenUrl, type FontCategory,
} from '@/lib/google-fonts';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, tooLargeMessage } from '@/lib/upload-limits';
import styles from './FaceAdder.module.css';

interface Props {
    /** The person's fontbook, to avoid saving a face twice. */
    fonts: FontRecord[];
    /** Faces already linked to the reference being edited. */
    linkedIds: string[];
    /** A new face was saved to the fontbook; the parent keeps it and links it. */
    onSaved: (font: FontRecord) => void | Promise<void>;
    /** Link a face that is already in the fontbook. */
    onLink: (fontId: string) => void | Promise<void>;
}

/** `fontId` ties a success message to the face it is about. */
type Status = { kind: 'ok' | 'err' | 'info'; text: string; fontId?: string } | null;

const PICKER_STYLESHEET_ID = 'face-adder-picker-fonts';

/**
 * Add a typeface to a reference the way the fontbook saves one: paste a
 * Google Fonts or foundry link, pick from the curated Google Fonts catalog,
 * or upload a font file. Whatever is added is saved to the fontbook and
 * linked to the reference in the same step.
 */
export default function FaceAdder({ fonts, linkedIds, onSaved, onLink }: Props) {
    const urlId = useId();
    const familyId = useId();
    const fileRef = useRef<HTMLInputElement>(null);

    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState<Status>(null);

    const [pickedFile, setPickedFile] = useState<File | null>(null);
    const [family, setFamily] = useState('');

    const [pickerOpen, setPickerOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<FontCategory | 'all'>('all');
    const [savingFamily, setSavingFamily] = useState<string | null>(null);

    /** Google families already in the fontbook, by family name. */
    const googleSaved = useMemo(() => {
        const map = new Map<string, FontRecord>();
        for (const f of fonts) if (f.format === 'google') map.set(f.family.toLowerCase(), f);
        return map;
    }, [fonts]);

    const catalog = useMemo(() => {
        const q = query.trim().toLowerCase();
        return GOOGLE_FONTS.filter((f) =>
            (category === 'all' || f.category === category) && (!q || f.family.toLowerCase().includes(q)));
    }, [query, category]);

    // One stylesheet request renders every visible catalog face in itself.
    useEffect(() => {
        if (!pickerOpen) {
            document.getElementById(PICKER_STYLESHEET_ID)?.remove();
            return;
        }
        let link = document.getElementById(PICKER_STYLESHEET_ID) as HTMLLinkElement | null;
        if (!link) {
            link = document.createElement('link');
            link.id = PICKER_STYLESHEET_ID;
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
        link.href = batchedGoogleFontsCss(catalog.slice(0, 80).map((f) => f.family));
    }, [pickerOpen, catalog]);

    useEffect(() => () => { document.getElementById(PICKER_STYLESHEET_ID)?.remove(); }, []);

    function message(err: unknown, fallback: string): string {
        return err instanceof Error ? err.message : fallback;
    }

    /** Link a face that is already in the fontbook; say so if it is already linked. */
    async function linkExisting(font: FontRecord) {
        if (linkedIds.includes(font.id)) {
            setStatus({ kind: 'info', text: `${font.family} is already linked to this reference.` });
            return;
        }
        await onLink(font.id);
        setStatus({ kind: 'ok', text: `Linked ${font.family} from your Fontbook.`, fontId: font.id });
    }

    // ── By link ──

    async function submitUrl(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = url.trim();
        if (!trimmed || busy) return;
        setBusy(true);
        setStatus({ kind: 'info', text: 'Saving…' });
        try {
            const existing = googleSaved.get(googleFamilyFromUrl(trimmed).toLowerCase());
            if (existing) {
                await linkExisting(existing);
            } else {
                const font = await addFontByUrlAction(trimmed);
                await onSaved(font);
                setStatus({
                    kind: 'ok',
                    fontId: font.id,
                    text: font.format === 'google'
                        ? `Saved ${font.family} to your Fontbook and linked it.`
                        : `Saved ${font.family} as a link in your Fontbook and linked it.`,
                });
            }
            setUrl('');
        } catch (err) {
            setStatus({ kind: 'err', text: message(err, 'Could not save that link.') });
        } finally {
            setBusy(false);
        }
    }

    // ── From the Google Fonts catalog ──

    async function pickFromCatalog(name: string) {
        if (savingFamily || busy) return;
        setSavingFamily(name);
        try {
            const existing = googleSaved.get(name.toLowerCase());
            if (existing) {
                await linkExisting(existing);
            } else {
                setStatus({ kind: 'info', text: `Saving ${name}…` });
                const font = await addFontByUrlAction(googleSpecimenUrl(name));
                await onSaved(font);
                setStatus({ kind: 'ok', text: `Saved ${name} to your Fontbook and linked it.`, fontId: font.id });
            }
        } catch (err) {
            setStatus({ kind: 'err', text: message(err, `Could not save ${name}.`) });
        } finally {
            setSavingFamily(null);
        }
    }

    // ── By file ──

    function pickFile(file: File | null) {
        if (!file) {
            setPickedFile(null);
            setFamily('');
            if (fileRef.current) fileRef.current.value = '';
            return;
        }
        if (!formatFromFilename(file.name)) {
            setStatus({ kind: 'err', text: 'Only .woff2, .woff, .ttf and .otf files are supported.' });
            return;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
            setStatus({ kind: 'err', text: tooLargeMessage(file.size) });
            return;
        }
        setPickedFile(file);
        setFamily(familyFromFilename(file.name));
        setStatus(null);
    }

    async function submitFile(e: React.FormEvent) {
        e.preventDefault();
        if (!pickedFile || busy) return;
        const format = formatFromFilename(pickedFile.name);
        if (!format) return;
        setBusy(true);
        setStatus({ kind: 'info', text: `Uploading ${pickedFile.name}…` });
        try {
            const font = await addFontByFileAction({
                family: family.trim() || familyFromFilename(pickedFile.name),
                fileName: pickedFile.name,
                dataBase64: bytesToBase64(await pickedFile.arrayBuffer()),
                format,
            });
            await onSaved(font);
            pickFile(null);
            setStatus({ kind: 'ok', text: `Saved ${font.family} to your Fontbook and linked it.`, fontId: font.id });
        } catch (err) {
            setStatus({ kind: 'err', text: message(err, 'Upload failed.') });
        } finally {
            setBusy(false);
        }
    }

    // A "linked" message stops being true once that face is unlinked again.
    const shown = status?.kind === 'ok' && status.fontId && !linkedIds.includes(status.fontId) ? null : status;

    return (
        <div className={styles.adder}>
            <form className={styles.row} onSubmit={submitUrl}>
                <label htmlFor={urlId} className={styles.srOnly}>Google Fonts or foundry link</label>
                <input
                    id={urlId}
                    type="url"
                    inputMode="url"
                    className={styles.input}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Paste a Google Fonts or foundry link…"
                    disabled={busy}
                />
                <button type="submit" className={styles.btnPrimary} disabled={busy || !url.trim()}>
                    Save
                </button>
            </form>

            <div className={styles.row}>
                <button
                    type="button"
                    className={styles.btn}
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen((o) => !o)}
                >
                    <span aria-hidden="true">✦</span> Browse Google Fonts
                    <span className={`${styles.chevron} ${pickerOpen ? styles.chevronOpen : ''}`} aria-hidden="true">▾</span>
                </button>
                <button type="button" className={styles.btn} onClick={() => fileRef.current?.click()} disabled={busy}>
                    <span aria-hidden="true">↑</span> Upload font file
                    <span className={styles.btnNote}>max {MAX_UPLOAD_LABEL}</span>
                </button>
                <input
                    ref={fileRef}
                    type="file"
                    accept={FONT_FILE_EXTENSIONS.join(',')}
                    hidden
                    tabIndex={-1}
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />
            </div>

            {pickedFile && (
                <form className={styles.fileForm} onSubmit={submitFile}>
                    <label htmlFor={familyId} className={styles.fileLabel}>
                        Family name for <span className={styles.fileName}>{pickedFile.name}</span>
                    </label>
                    <div className={styles.row}>
                        <input
                            id={familyId}
                            type="text"
                            className={styles.input}
                            value={family}
                            maxLength={80}
                            onChange={(e) => setFamily(e.target.value)}
                            disabled={busy}
                        />
                        <button type="submit" className={styles.btnPrimary} disabled={busy}>Upload</button>
                        <button type="button" className={styles.btn} onClick={() => pickFile(null)} disabled={busy}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {pickerOpen && (
                <div className={styles.picker}>
                    <div className={styles.row}>
                        <input
                            type="search"
                            className={styles.input}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={`Search ${GOOGLE_FONTS.length} curated families…`}
                            aria-label="Search Google Fonts"
                        />
                        <span className={styles.count}>{catalog.length} of {GOOGLE_FONTS.length}</span>
                    </div>
                    <div className={styles.categories} role="group" aria-label="Category">
                        {FONT_CATEGORIES.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                className={`${styles.category} ${category === cat.id ? styles.categoryActive : ''}`}
                                aria-pressed={category === cat.id}
                                onClick={() => setCategory(cat.id)}
                            >
                                {cat.label}
                            </button>
                        ))}
                    </div>
                    {catalog.length === 0 ? (
                        <p className={styles.empty}>No family matches &ldquo;{query}&rdquo; here.</p>
                    ) : (
                        <ul className={styles.catalog}>
                            {catalog.map((font) => {
                                const saved = googleSaved.get(font.family.toLowerCase());
                                const linked = !!saved && linkedIds.includes(saved.id);
                                const saving = savingFamily === font.family;
                                return (
                                    <li key={font.family}>
                                        <button
                                            type="button"
                                            className={styles.card}
                                            onClick={() => pickFromCatalog(font.family)}
                                            disabled={linked || !!savingFamily || busy}
                                        >
                                            <span
                                                className={styles.cardSample}
                                                style={{ fontFamily: `'${font.family}', sans-serif` }}
                                                aria-hidden="true"
                                            >
                                                Aa
                                            </span>
                                            <span className={styles.cardText}>
                                                <span className={styles.cardName}>{saving ? 'Saving…' : font.family}</span>
                                                <span className={styles.cardState}>
                                                    {linked ? '✓ Linked' : saved ? 'In Fontbook · link' : font.category}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}

            <p
                className={`${styles.status} ${shown?.kind === 'err' ? styles.statusErr : ''} ${shown?.kind === 'ok' ? styles.statusOk : ''}`}
                role="status"
            >
                {shown?.text}
            </p>
        </div>
    );
}
