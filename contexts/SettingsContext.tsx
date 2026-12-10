'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@clerk/nextjs';
import { getSettingAction, setSettingAction } from '@/app/actions/settings';

export interface ToolConfig {
    href: string;
    label: string;
    icon: string;
    enabled: boolean;
}

export type WheelModifier = 'Alt' | 'Control' | 'Shift' | 'Meta';

export interface ShortcutSettings {
    /** Letter (lowercase) combined with Cmd/Ctrl to open the command palette. */
    paletteKey: string;
    /** Single modifier key held to summon the radial wheel at the cursor. */
    wheelModifier: WheelModifier;
}

export type MoodboardDensity = 'tight' | 'compact' | 'comfortable' | 'spacious';

/**
 * Minimum tile size (in px) per density preset — the bento grid uses these
 * for both `minmax(X, 1fr)` columns and `grid-auto-rows`, so tiles stay
 * square at every density and the auto-fill packs more per row at smaller
 * sizes. Special tiles (wide / tall / feature) still span 2 cells in each
 * direction, so the bento variety survives every density.
 */
export const MOODBOARD_DENSITY_PX: Record<MoodboardDensity, number> = {
    tight: 120,
    compact: 160,
    comfortable: 220,
    spacious: 280,
};

export interface AppSettings {
    contextMenuEnabled: boolean;
    tools: ToolConfig[];
    shortcuts: ShortcutSettings;
    moodboardDensity: MoodboardDensity;
}

interface SettingsCtx {
    settings: AppSettings;
    update: (patch: Partial<AppSettings>) => void;
}

const Ctx = createContext<SettingsCtx | null>(null);

export const ALL_TOOLS: Omit<ToolConfig, 'enabled'>[] = [
    { label: 'Library',    href: '/library',                  icon: '✿'  },
    { label: 'Colours',    href: '/library?board=colours',    icon: '◐'  },
    { label: 'Type',       href: '/library?board=typography', icon: 'T'  },
    { label: 'Layout',     href: '/library?board=layout',     icon: '▦'  },
    { label: 'Motion',     href: '/library?board=motion',     icon: '∿'  },
    { label: 'Components', href: '/library?board=components', icon: '◰'  },
    { label: 'Fontbook',   href: '/fonts',                    icon: 'Aa' },
    { label: 'Sources',    href: '/sources',                  icon: '↗'  },
];

/** Routes that moved. Saved wheel layouts keep their place and enabled state. */
const LEGACY_HREFS: Record<string, string> = { '/moodboard': '/library' };

const KEY = 'des-toolkit-settings';
const DB_KEY = 'app_settings';

export const DEFAULT_SHORTCUTS: ShortcutSettings = {
    paletteKey: 'k',
    wheelModifier: 'Alt',
};

/** Old default was 220px tiles; users found that too big, so start denser. */
export const DEFAULT_MOODBOARD_DENSITY: MoodboardDensity = 'compact';

const VALID_WHEEL_MODIFIERS: readonly WheelModifier[] = ['Alt', 'Control', 'Shift', 'Meta'];
const VALID_DENSITIES: readonly MoodboardDensity[] = ['tight', 'compact', 'comfortable', 'spacious'];

function sanitizeShortcuts(raw: Partial<ShortcutSettings> | undefined): ShortcutSettings {
    const paletteKeyRaw = (raw?.paletteKey ?? DEFAULT_SHORTCUTS.paletteKey).toString().toLowerCase();
    // Only allow a single printable character — anything else falls back to default.
    const paletteKey = paletteKeyRaw.length === 1 && /[a-z0-9]/.test(paletteKeyRaw)
        ? paletteKeyRaw
        : DEFAULT_SHORTCUTS.paletteKey;
    const wheelModifier = VALID_WHEEL_MODIFIERS.includes(raw?.wheelModifier as WheelModifier)
        ? (raw!.wheelModifier as WheelModifier)
        : DEFAULT_SHORTCUTS.wheelModifier;
    return { paletteKey, wheelModifier };
}

function sanitizeDensity(raw: MoodboardDensity | undefined): MoodboardDensity {
    return VALID_DENSITIES.includes(raw as MoodboardDensity) ? (raw as MoodboardDensity) : DEFAULT_MOODBOARD_DENSITY;
}

function defaults(): AppSettings {
    return {
        contextMenuEnabled: true,
        tools: ALL_TOOLS.map(t => ({ ...t, enabled: true })),
        shortcuts: { ...DEFAULT_SHORTCUTS },
        moodboardDensity: DEFAULT_MOODBOARD_DENSITY,
    };
}

function parse(raw: string): AppSettings {
    try {
        const saved = JSON.parse(raw) as Partial<AppSettings>;
        const d = defaults();
        const savedHrefs = new Set((saved.tools ?? []).map(t => LEGACY_HREFS[t.href] ?? t.href));
        const newTools = d.tools.filter(t => !savedHrefs.has(t.href));
        return {
            contextMenuEnabled: saved.contextMenuEnabled ?? d.contextMenuEnabled,
            tools: [
                ...(saved.tools ?? d.tools)
                    .map(t => {
                        // Settings saved before the rebrand point at /moodboard.
                        const href = LEGACY_HREFS[t.href] ?? t.href;
                        const meta = ALL_TOOLS.find(a => a.href === href);
                        if (!meta) return null;
                        return { ...meta, enabled: t.enabled };
                    })
                    .filter((t): t is ToolConfig => t !== null),
                ...newTools,
            ],
            shortcuts: sanitizeShortcuts(saved.shortcuts),
            moodboardDensity: sanitizeDensity(saved.moodboardDensity),
        };
    } catch {
        return defaults();
    }
}

function readLocal(): AppSettings | null {
    try {
        const raw = localStorage.getItem(KEY);
        return raw ? parse(raw) : null;
    } catch {
        return null;
    }
}

function clearLocal(): void {
    try { localStorage.removeItem(KEY); } catch {}
}

interface InnerProps {
    userId: string | null;
    isLoaded: boolean;
    children: ReactNode;
}

function InnerSettingsProvider({ userId, isLoaded, children }: InnerProps) {
    const [settings, setSettings] = useState<AppSettings>(defaults);
    const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // undefined = haven't observed an auth state yet; null = anonymous; string = signed-in
    const currentUserRef = useRef<string | null | undefined>(undefined);

    useEffect(() => {
        if (!isLoaded) return;
        if (currentUserRef.current === userId) return;

        const prev = currentUserRef.current;
        currentUserRef.current = userId;

        // A queued write may still be in flight for the *previous* user — cancel it.
        if (persistTimerRef.current) {
            clearTimeout(persistTimerRef.current);
            persistTimerRef.current = null;
        }

        // Any user-id transition (sign-in, sign-out, account switch) wipes the
        // local cache so the next anonymous session can't inherit it. The very
        // first transition (undefined -> initial state) is not a switch, so
        // skip clearing then.
        if (prev !== undefined) clearLocal();

        // Show defaults during the load so we never flash the prior user's wheel.
        setSettings(defaults());

        let cancelled = false;
        (async () => {
            if (userId) {
                const dbRaw = await getSettingAction(DB_KEY).catch(() => null);
                if (cancelled || currentUserRef.current !== userId) return;
                setSettings(dbRaw ? parse(dbRaw) : defaults());
            } else {
                const local = readLocal();
                if (cancelled || currentUserRef.current !== userId) return;
                setSettings(local ?? defaults());
            }
        })();
        return () => { cancelled = true; };
    }, [isLoaded, userId]);

    const update = useCallback((patch: Partial<AppSettings>) => {
        if (!isLoaded) return;
        setSettings(prev => {
            const next = { ...prev, ...patch };
            const json = JSON.stringify(next);
            if (userId) {
                // Signed-in: DB only. Writing to localStorage here would be the
                // exact leak we're trying to prevent.
                if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
                persistTimerRef.current = setTimeout(() => {
                    setSettingAction(DB_KEY, json).catch(() => {});
                }, 300);
            } else {
                try { localStorage.setItem(KEY, json); } catch {}
            }
            return next;
        });
    }, [isLoaded, userId]);

    return <Ctx.Provider value={{ settings, update }}>{children}</Ctx.Provider>;
}

function ClerkAwareSettingsProvider({ children }: { children: ReactNode }) {
    const { isLoaded, userId } = useAuth();
    return (
        <InnerSettingsProvider userId={userId ?? null} isLoaded={isLoaded}>
            {children}
        </InnerSettingsProvider>
    );
}

function AnonymousSettingsProvider({ children }: { children: ReactNode }) {
    return (
        <InnerSettingsProvider userId={null} isLoaded={true}>
            {children}
        </InnerSettingsProvider>
    );
}

// Inlined at build time by Next.js, so this branch is stable across renders —
// safe to call hooks conditionally on the basis of which provider wins.
const clerkConfigured = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export function SettingsProvider({ children }: { children: ReactNode }) {
    return clerkConfigured
        ? <ClerkAwareSettingsProvider>{children}</ClerkAwareSettingsProvider>
        : <AnonymousSettingsProvider>{children}</AnonymousSettingsProvider>;
}

export function useSettings() {
    const ctx = useContext(Ctx);
    if (!ctx) throw new Error('useSettings must be inside SettingsProvider');
    return ctx;
}
