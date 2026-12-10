'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import BoardPicker from './BoardPicker';
import FaceAdder from './FaceAdder';
import { getBoard } from '@/lib/boards';
import type { FontRecord } from '@/lib/dal/fonts';
import { canRenderFace, faceFamily, useFontFaces } from '@/lib/use-font-faces';
import { NOTE_MAX, isUpload, type PinItem, type ReferencePatch, type Tag } from '@/lib/moodboard-types';
import styles from './ReferenceSheet.module.css';

type NoteField = 'noticed' | 'why';

const NOTE_FIELDS: { key: NoteField; label: string; placeholder: string }[] = [
    { key: 'noticed', label: 'What I noticed', placeholder: 'Three type sizes carry the whole hierarchy.' },
    { key: 'why',     label: 'Why I saved it', placeholder: 'It stays calm without a single box or rule.' },
];

interface Props {
    item: PinItem;
    tags: Tag[];
    /** The person's fontbook: the faces this reference can be linked to. */
    fonts: FontRecord[];
    /** Put the caret in the first note field on open (used by the "why?" chip). */
    focusNote?: boolean;
    onClose: () => void;
    /** Persist a board or note change. Rejects if the save failed. */
    onPatch: (patch: ReferencePatch) => Promise<void>;
    onToggleTag: (tagId: string) => void;
    /** Link or unlink a fontbook face. */
    onToggleFont: (fontId: string) => void | Promise<void>;
    /** A face was just saved to the fontbook from this sheet: keep it and link it. */
    onAddFace: (font: FontRecord) => void | Promise<void>;
    onRefresh: () => void;
    onRemove: () => void;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function formatDate(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d);
}

function hostnameOf(url: string): string {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

/**
 * The reference, opened. This is where the note lives: what was noticed and
 * why it was saved, plus its board, typefaces, tags and source.
 * Note fields save when focus leaves them.
 */
export default function ReferenceSheet({
    item, tags, fonts, focusNote, onClose, onPatch, onToggleTag, onToggleFont, onAddFace, onRefresh, onRemove,
}: Props) {
    const titleId = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const firstNoteRef = useRef<HTMLTextAreaElement>(null);

    const [draft, setDraft] = useState<Record<NoteField, string>>({
        noticed: item.noticed, why: item.why,
    });
    const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

    const upload = isUpload(item);
    const host = upload ? '' : hostnameOf(item.url);
    const board = getBoard(item.board);

    // Faces this reference is set in, and the rest of the fontbook to pick from.
    const linkedFaces = useMemo(
        () => fonts.filter((f) => item.fontIds.includes(f.id)),
        [fonts, item.fontIds],
    );
    const otherFaces = fonts.filter((f) => !item.fontIds.includes(f.id));
    // Typography references always offer the section; others keep it only
    // while they have a face linked.
    const showFaces = item.board === 'typography' || linkedFaces.length > 0;
    useFontFaces(linkedFaces, 'reference');

    // Focus management: move focus in on open, hand it back on close.
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        (focusNote ? firstNoteRef.current : closeRef.current)?.focus();
        return () => previous?.focus?.();
    }, [focusNote]);

    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
                return;
            }
            if (e.key !== 'Tab' || !panelRef.current) return;
            const focusable = panelRef.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), textarea, input, select',
            );
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    async function save(patch: ReferencePatch) {
        setSaveState('saving');
        try {
            await onPatch(patch);
            setSaveState('saved');
        } catch {
            setSaveState('error');
        }
    }

    function commitNote(key: NoteField) {
        const value = draft[key].trim();
        if (value === item[key]) return;
        const patch: ReferencePatch = {};
        patch[key] = value;
        save(patch);
    }

    return (
        <div className={styles.backdrop} onClick={onClose}>
            <div
                ref={panelRef}
                className={styles.panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                data-clay-focus
                data-board={item.board || 'unsorted'}
                onClick={(e) => e.stopPropagation()}
            >
                <div className={styles.bar}>
                    <span className={styles.barMeta}>
                        Saved {formatDate(item.addedAt)}
                        <span
                            className={`${styles.saveState} ${saveState === 'error' ? styles.saveStateErr : ''}`}
                            role="status"
                        >
                            {saveState === 'saving' && 'Saving…'}
                            {saveState === 'saved' && 'Note saved'}
                            {saveState === 'error' && 'Could not save. Check your connection and try again.'}
                        </span>
                    </span>
                    <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close reference">
                        ✕
                    </button>
                </div>

                <div className={styles.body}>
                    {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- remote OG images and data URLs; no fixed dimensions to hand next/image
                        <img className={styles.image} src={item.imageUrl} alt="" />
                    ) : (
                        <div className={styles.imageFallback}>{host || 'No preview'}</div>
                    )}

                    <h2 id={titleId} className={styles.title}>{item.title || host || 'Untitled reference'}</h2>

                    <p className={styles.source}>
                        <span className={styles.sourceLabel}>Source</span>
                        {upload ? (
                            <span>Uploaded image</span>
                        ) : (
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                                {item.siteName || host} <span aria-hidden="true">↗</span>
                            </a>
                        )}
                    </p>

                    <section className={styles.block}>
                        <h3 className={styles.blockTitle}>Board</h3>
                        <BoardPicker
                            value={item.board}
                            onChange={(next) => save({ board: next })}
                            label="Board for this reference"
                        />
                        <p className={styles.blockHint}>
                            {board ? board.collect : 'Unsorted. Give it one home so you can find it again.'}
                        </p>
                    </section>

                    <section className={styles.block}>
                        <h3 className={styles.blockTitle}>Note</h3>
                        {NOTE_FIELDS.map((f, i) => (
                            <label key={f.key} className={styles.field}>
                                <span className={styles.fieldLabel}>{f.label}</span>
                                <textarea
                                    ref={i === 0 ? firstNoteRef : undefined}
                                    className={styles.textarea}
                                    rows={2}
                                    maxLength={NOTE_MAX}
                                    value={draft[f.key]}
                                    placeholder={f.placeholder}
                                    onChange={(e) => {
                                        setDraft((d) => ({ ...d, [f.key]: e.target.value }));
                                        if (saveState !== 'idle') setSaveState('idle');
                                    }}
                                    onBlur={() => commitNote(f.key)}
                                />
                            </label>
                        ))}
                        <p className={styles.blockHint}>One honest line is enough.</p>
                    </section>

                    {showFaces && (
                        <section className={styles.block}>
                            <h3 className={styles.blockTitle}>Typefaces</h3>
                            {linkedFaces.length > 0 && (
                                <ul className={styles.faceList}>
                                    {linkedFaces.map((f) => (
                                        <li key={f.id} className={styles.face}>
                                            <span
                                                className={styles.faceName}
                                                style={canRenderFace(f) ? { fontFamily: faceFamily(f) } : undefined}
                                            >
                                                {f.family}
                                            </span>
                                            <span className={styles.faceSource}>
                                                {f.sourceLabel || (f.hasFile ? 'Uploaded' : 'Link')}
                                            </span>
                                            <button
                                                type="button"
                                                className={styles.faceRemove}
                                                onClick={() => onToggleFont(f.id)}
                                                aria-label={`Unlink ${f.family}`}
                                                title="Unlink"
                                            >
                                                ✕
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {otherFaces.length > 0 && (
                                <div className={styles.tagRow} role="group" aria-label="Link a face from your Fontbook">
                                    <span className={styles.faceRowLabel}>From your Fontbook</span>
                                    {otherFaces.map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            className={styles.faceAdd}
                                            onClick={() => onToggleFont(f.id)}
                                        >
                                            <span aria-hidden="true">+</span> {f.family}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <FaceAdder
                                fonts={fonts}
                                linkedIds={item.fontIds}
                                onSaved={onAddFace}
                                onLink={onToggleFont}
                            />
                            <p className={styles.blockHint}>
                                {linkedFaces.length === 0
                                    ? 'Which faces is this set in? Anything you add here is saved to your Fontbook too.'
                                    : 'Each face here is kept in your Fontbook too.'}{' '}
                                <Link href="/fonts" className={styles.sourceLink}>
                                    Open Fontbook <span aria-hidden="true">→</span>
                                </Link>
                            </p>
                        </section>
                    )}

                    {tags.length > 0 && (
                        <section className={styles.block}>
                            <h3 className={styles.blockTitle}>Tags</h3>
                            <div className={styles.tagRow}>
                                {tags.map((t) => {
                                    const active = item.tagIds.includes(t.id);
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            data-tag-color={t.color}
                                            className={`${styles.tag} ${active ? styles.tagActive : ''}`}
                                            aria-pressed={active}
                                            onClick={() => onToggleTag(t.id)}
                                        >
                                            <span className={styles.tagDot} aria-hidden="true" />
                                            {t.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                </div>

                <div className={styles.footer}>
                    {!upload && (
                        <button type="button" className={styles.footBtn} onClick={onRefresh}>
                            Refresh preview
                        </button>
                    )}
                    <button type="button" className={`${styles.footBtn} ${styles.footBtnDanger}`} onClick={onRemove}>
                        Remove from library
                    </button>
                </div>
            </div>
        </div>
    );
}
