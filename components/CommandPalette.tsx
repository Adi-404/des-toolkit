'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './CommandPalette.module.css';

interface ToolEntry {
    label: string;
    href: string;
    desc: string;
    swatch: string;
    glyph: string;
    category: string;
}

const tools: ToolEntry[] = [
    { label: 'Library',  href: '/library', desc: 'Every link and image you saved, in five boards', swatch: '#ff4d8b', glyph: '✿',  category: 'Page' },
    { label: 'Fontbook', href: '/fonts',   desc: 'Your typefaces: Google Fonts, links, uploads',   swatch: '#b8a4ed', glyph: 'Aa', category: 'Page' },
    { label: 'Sources',  href: '/sources', desc: 'Where to find references, by board',             swatch: '#1a3a3a', glyph: '↗',  category: 'Page' },
    { label: 'Colours board',    href: '/library?board=colours',    desc: 'Palettes, pairings, colour in use',     swatch: '#ff4d8b', glyph: '●', category: 'Board' },
    { label: 'Typography board', href: '/library?board=typography', desc: 'Type in use: pairings, hierarchy',      swatch: '#b8a4ed', glyph: '●', category: 'Board' },
    { label: 'Layout board',     href: '/library?board=layout',     desc: 'Grids, spacing, composition',           swatch: '#ffb084', glyph: '●', category: 'Board' },
    { label: 'Motion board',     href: '/library?board=motion',     desc: 'Interaction, transitions, feedback',    swatch: '#1a3a3a', glyph: '●', category: 'Board' },
    { label: 'Components board', href: '/library?board=components', desc: 'Buttons, forms, navigation and states', swatch: '#e8b94a', glyph: '●', category: 'Board' },
    { label: 'Settings', href: '/settings', desc: 'Shortcuts, right-click wheel, tile density', swatch: '#f5f0e0', glyph: '⚙', category: 'Page' },
];

interface Props {
    onClose: () => void;
}

export default function CommandPalette({ onClose }: Props) {
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [activeIdx, setActiveIdx] = useState(0);
    const [prevQuery, setPrevQuery] = useState(query);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return tools;
        return tools.filter((t) =>
            t.label.toLowerCase().includes(q) ||
            t.desc.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q)
        );
    }, [query]);

    // Reset highlight when the query changes (allowed during render in React 19).
    if (query !== prevQuery) {
        setPrevQuery(query);
        setActiveIdx(0);
    }

    function go(href: string) {
        onClose();
        router.push(href);
    }

    function onKey(e: React.KeyboardEvent<HTMLDivElement>) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const target = filtered[activeIdx];
            if (target) go(target.href);
        }
    }

    function isLight(hex: string): boolean {
        const c = hex.replace('#', '');
        const r = parseInt(c.slice(0, 2), 16);
        const g = parseInt(c.slice(2, 4), 16);
        const b = parseInt(c.slice(4, 6), 16);
        return (r * 0.299 + g * 0.587 + b * 0.114) > 160;
    }

    return (
        <div
            className={styles.backdrop}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onClick={onClose}
            onKeyDown={onKey}
        >
            <div className={styles.panel} onClick={(e) => e.stopPropagation()}>
                <div className={styles.searchRow}>
                    <span className={styles.searchIcon}>⌕</span>
                    <input
                        autoFocus
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search boards and pages…"
                        className={styles.input}
                    />
                </div>

                {filtered.length === 0 ? (
                    <div className={styles.empty}>No matches for &ldquo;{query}&rdquo;</div>
                ) : (
                    <ul className={styles.list}>
                        {filtered.map((t, i) => (
                            <li key={t.href}>
                                <button
                                    type="button"
                                    className={`${styles.item} ${i === activeIdx ? styles.itemActive : ''}`}
                                    onClick={() => go(t.href)}
                                    onMouseEnter={() => setActiveIdx(i)}
                                >
                                    <span
                                        className={styles.swatch}
                                        style={{
                                            background: t.swatch,
                                            color: isLight(t.swatch) ? 'var(--clay-ink)' : 'var(--clay-on-primary)',
                                        }}
                                    >
                                        {t.glyph}
                                    </span>
                                    <span className={styles.itemBody}>
                                        <span className={styles.itemLabel}>{t.label}</span>
                                        <span className={styles.itemDesc}>{t.desc}</span>
                                    </span>
                                    <span className={styles.itemHint}>{t.category}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                <div className={styles.footer}>
                    <span><span className={styles.footerKbd}>↑↓</span> navigate</span>
                    <span><span className={styles.footerKbd}>↵</span> open</span>
                    <span><span className={styles.footerKbd}>esc</span> close</span>
                </div>
            </div>
        </div>
    );
}
