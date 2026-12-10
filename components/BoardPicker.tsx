'use client';

import { BOARDS, type BoardId } from '@/lib/boards';
import styles from './BoardPicker.module.css';

interface Props {
    value: BoardId | '';
    onChange: (next: BoardId | '') => void;
    /** Accessible name for the group, e.g. "Board for this reference". */
    label: string;
    size?: 'sm' | 'md';
    disabled?: boolean;
}

/**
 * The five boards as a single-choice row. Pressing the chosen board again
 * clears it, which leaves the reference unsorted.
 */
export default function BoardPicker({ value, onChange, label, size = 'md', disabled }: Props) {
    return (
        <div className={`${styles.row} ${size === 'sm' ? styles.sm : ''}`} role="group" aria-label={label}>
            {BOARDS.map((b) => {
                const active = value === b.id;
                return (
                    <button
                        key={b.id}
                        type="button"
                        data-board={b.id}
                        className={`${styles.chip} ${active ? styles.chipActive : ''} clay-focus`}
                        aria-pressed={active}
                        disabled={disabled}
                        title={b.name}
                        onClick={() => onChange(active ? '' : b.id)}
                    >
                        <span className={styles.dot} aria-hidden="true" />
                        {b.short}
                    </button>
                );
            })}
        </div>
    );
}

/** A small read-only label naming a reference's board. */
export function BoardBadge({ board }: { board: BoardId | '' }) {
    const def = BOARDS.find((b) => b.id === board);
    return (
        <span data-board={board || 'unsorted'} className={`${styles.badge} ${def ? '' : styles.badgeUnsorted}`}>
            {def ? def.short : 'Unsorted'}
        </span>
    );
}
