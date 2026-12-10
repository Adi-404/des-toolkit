'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignedIn, SignedOut, UserButton } from '@clerk/nextjs';
import styles from './Topbar.module.css';
import CommandPalette from './CommandPalette';
import { useSettings } from '@/contexts/SettingsContext';
import { usePlatform } from '@/lib/use-platform';
import { BRAND } from '@/lib/brand';

// NEXT_PUBLIC_* values are inlined at build time, so this is a static check
// equivalent to "did the developer wire up Clerk for this build?".
const CLERK_ENABLED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

interface MenuItem {
    id: string;
    label: string;
    href: string;
    matchPrefixes: string[];
    /** Glyph shown as a small colored badge next to the label */
    glyph: string;
    /** Background color of the glyph badge, and of the active dot */
    color: string;
}

/**
 * Three places: the library (every saved link and image, in five boards),
 * the fontbook (the typefaces), and sources (where to look for more).
 */
const menu: MenuItem[] = [
    { id: 'library', label: 'Library',  href: '/library', glyph: '✿',  color: '#ff4d8b', matchPrefixes: ['/library'] },
    { id: 'fonts',   label: 'Fontbook', href: '/fonts',   glyph: 'Aa', color: '#b8a4ed', matchPrefixes: ['/fonts'] },
    { id: 'sources', label: 'Sources',  href: '/sources', glyph: '↗',  color: '#1a3a3a', matchPrefixes: ['/sources'] },
];

export default function Topbar() {
    const pathname = usePathname();
    const { settings } = useSettings();
    const { modLabel } = usePlatform();
    const [paletteOpen, setPaletteOpen] = useState(false);

    const paletteKey = settings.shortcuts.paletteKey;
    const paletteHotkeyLabel = `${modLabel}${paletteKey.toUpperCase()}`;

    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            const mod = e.metaKey || e.ctrlKey;
            if (mod && e.key.toLowerCase() === paletteKey) {
                e.preventDefault();
                setPaletteOpen((o) => !o);
            }
            if (e.key === 'Escape') setPaletteOpen(false);
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [paletteKey]);

    function isItemActive(item: MenuItem): boolean {
        return item.matchPrefixes.some((p) =>
            pathname === p || pathname.startsWith(p.endsWith('/') ? p : p + '/'),
        );
    }

    return (
        <>
            <header className={styles.nav}>
                <Link href="/" className={styles.brand} aria-label={`${BRAND.plainName}, ${BRAND.category.toLowerCase()}: home`}>
                    <span>des</span>
                    <span className={styles.brandSlash}>/</span>
                    <span>toolkit</span>
                    <span className={styles.brandBadge}>{BRAND.stage}</span>
                </Link>

                <div className={styles.divider} aria-hidden="true" />

                <nav className={styles.menu} aria-label="Main">
                    {menu.map((item) => {
                        const active = isItemActive(item);
                        return (
                            <Link
                                key={item.id}
                                href={item.href}
                                className={`${styles.menuItem} ${active ? styles.menuItemActive : ''}`}
                                style={active ? ({ '--item-dot-color': item.color } as React.CSSProperties) : undefined}
                                aria-current={active ? 'page' : undefined}
                            >
                                <span className={styles.navGlyph} style={{ background: item.color }} aria-hidden="true">
                                    {item.glyph}
                                </span>
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className={styles.right}>
                    <Link
                        href="/settings"
                        className={styles.iconBtn}
                        title="Settings"
                        aria-label="Settings"
                    >
                        ⚙
                    </Link>
                    <button
                        type="button"
                        className={styles.searchBtn}
                        onClick={() => setPaletteOpen(true)}
                        aria-label="Open command palette"
                    >
                        <span className={styles.searchIcon}>⌕ Search…</span>
                        <span className={styles.searchKbd}>{paletteHotkeyLabel}</span>
                    </button>

                    {CLERK_ENABLED ? (
                        <>
                            <SignedOut>
                                <Link href="/sign-in" className={styles.signInBtn}>Sign in</Link>
                                <Link href="/sign-up" className={`${styles.cta} clay-gradient-border clay-gradient-border-animated`}>
                                    Sign up
                                </Link>
                            </SignedOut>
                            <SignedIn>
                                <UserButton
                                    appearance={{ elements: { avatarBox: { width: 36, height: 36 } } }}
                                    afterSignOutUrl="/"
                                />
                            </SignedIn>
                        </>
                    ) : (
                        <Link href="/library" className={`${styles.cta} clay-gradient-border clay-gradient-border-animated`}>
                            Open library
                        </Link>
                    )}
                </div>
            </header>

            {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
        </>
    );
}
