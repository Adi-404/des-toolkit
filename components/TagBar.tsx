'use client';

import { useState } from 'react';
import { TAG_COLORS, type Tag, type TagColor } from '@/lib/moodboard-types';
import styles from './TagBar.module.css';

interface TagBarProps {
    tags: Tag[];
    /** Tag ids currently used as a filter. */
    selected: Set<string>;
    /** How many things carry each tag in the current view. */
    counts: Map<string, number>;
    /** What a tag is counting, singular: "reference" or "face". */
    noun: string;
    onToggle: (id: string) => void;
    onClear: () => void;
    /** Create a tag. Rejects if it could not be saved. */
    onCreate: (name: string, color: TagColor) => Promise<void>;
    onDelete: (id: string, name: string) => void;
    /** Example shown in the name field. */
    placeholder?: string;
}

/**
 * The row of tag filters above a grid, with the "+ Tag" creator. Used by the
 * library and the fontbook, each with its own set of tags.
 */
export default function TagBar({
    tags, selected, counts, noun, onToggle, onClear, onCreate, onDelete, placeholder = 'e.g. Gradients',
}: TagBarProps) {
    const [creatorOpen, setCreatorOpen] = useState(false);
    const [name, setName] = useState('');
    const [color, setColor] = useState<TagColor>('pink');
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);

    function closeCreator() {
        setCreatorOpen(false);
        setName('');
        setColor('pink');
        setFailed(false);
    }

    async function create() {
        const trimmed = name.trim();
        if (!trimmed || saving) return;
        setSaving(true);
        setFailed(false);
        try {
            await onCreate(trimmed, color);
            closeCreator();
        } catch {
            setFailed(true);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className={styles.bar}>
            {tags.map((t) => {
                const active = selected.has(t.id);
                const count = counts.get(t.id) ?? 0;
                return (
                    <button
                        key={t.id}
                        type="button"
                        data-tag-color={t.color}
                        className={`${styles.pill} ${active ? styles.pillActive : ''}`}
                        aria-pressed={active}
                        onClick={() => onToggle(t.id)}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            onDelete(t.id, t.name);
                        }}
                        title={`Right-click to delete · ${count} ${noun}${count === 1 ? '' : 's'}`}
                    >
                        <span className={styles.dot} />
                        <span>{t.name}</span>
                        <span className={styles.count}>{count}</span>
                    </button>
                );
            })}

            <button
                type="button"
                className={styles.add}
                aria-expanded={creatorOpen}
                onClick={() => (creatorOpen ? closeCreator() : setCreatorOpen(true))}
            >
                + Tag
            </button>

            {selected.size > 0 && (
                <>
                    <span className={styles.sep} />
                    <button type="button" className={styles.clear} onClick={onClear}>
                        Clear filter
                    </button>
                </>
            )}

            {creatorOpen && (
                <div className={styles.popover}>
                    <span className={styles.popoverLabel}>Tag name</span>
                    <input
                        autoFocus
                        className={styles.popoverInput}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') create();
                            if (e.key === 'Escape') closeCreator();
                        }}
                        placeholder={placeholder}
                        aria-label="Tag name"
                        maxLength={40}
                    />
                    <span className={styles.popoverLabel}>Color</span>
                    <div className={styles.colorRow}>
                        {TAG_COLORS.map((c) => (
                            <button
                                key={c}
                                type="button"
                                data-tag-color={c}
                                className={`${styles.swatch} ${color === c ? styles.swatchActive : ''}`}
                                onClick={() => setColor(c)}
                                aria-label={c}
                                aria-pressed={color === c}
                            />
                        ))}
                    </div>
                    {failed && <span className={styles.popoverError}>Couldn&rsquo;t save the tag. Try again.</span>}
                    <div className={styles.popoverActions}>
                        <button type="button" className={styles.smallBtn} onClick={closeCreator}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className={`${styles.smallBtn} ${styles.smallBtnPrimary}`}
                            onClick={create}
                            disabled={!name.trim() || saving}
                        >
                            {saving ? 'Creating…' : 'Create tag'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

interface TagPickerProps {
    tags: Tag[];
    /** Tag ids already on the thing being tagged. */
    activeIds: string[];
    onToggle: (id: string) => void;
    /** Positions the menu; the look comes from here. */
    className?: string;
}

/** The small menu that puts tags on one card. */
export function TagPicker({ tags, activeIds, onToggle, className = '' }: TagPickerProps) {
    return (
        <div className={`${styles.picker} ${className}`}>
            {tags.length === 0 ? (
                <div className={styles.pickerEmpty}>
                    No tags yet. Use the &ldquo;+ Tag&rdquo; button above the grid.
                </div>
            ) : (
                tags.map((t) => {
                    const active = activeIds.includes(t.id);
                    return (
                        <button
                            key={t.id}
                            type="button"
                            data-tag-color={t.color}
                            className={`${styles.pickerOption} ${active ? styles.pickerOptionActive : ''}`}
                            aria-pressed={active}
                            onClick={() => onToggle(t.id)}
                        >
                            <span className={styles.dot} />
                            <span>{t.name}</span>
                            <span className={styles.pickerCheck}>✓</span>
                        </button>
                    );
                })
            )}
        </div>
    );
}
