'use client';

import { useEffect, useMemo } from 'react';
import type { FontRecord } from './dal/fonts';

/** Stylesheet URL that loads a Google Fonts family in the common weights. */
export function googleFontHref(family: string): string {
    return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@300;400;500;600;700&display=swap`;
}

/**
 * The declarations needed to render each font in its own face. Google fonts
 * load through a stylesheet link; uploaded files get an @font-face rule that
 * points at /api/fonts/[id]. Link-only entries contribute nothing and render
 * in the fallback face.
 */
export function buildFontDeclarations(fonts: FontRecord[]): { links: string[]; faceCss: string } {
    const links: string[] = [];
    const faceRules: string[] = [];

    for (const f of fonts) {
        if (f.format === 'google') {
            links.push(googleFontHref(f.family));
            continue;
        }
        if (f.hasFile) {
            const format = f.format === 'woff2' ? 'woff2'
                : f.format === 'woff' ? 'woff'
                : f.format === 'ttf' ? 'truetype'
                : f.format === 'otf' ? 'opentype'
                : '';
            faceRules.push(
                `@font-face {\n` +
                `  font-family: '${f.family.replace(/'/g, "\\'")}';\n` +
                `  src: url('/api/fonts/${f.id}')${format ? ` format('${format}')` : ''};\n` +
                `  font-display: swap;\n` +
                `}`,
            );
        }
    }

    return { links, faceCss: faceRules.join('\n\n') };
}

/** True when the face can actually be rendered (not a link-only entry). */
export function canRenderFace(font: FontRecord): boolean {
    return font.format === 'google' || font.hasFile;
}

/** CSS font-family value that shows a font in its own face, with a fallback. */
export function faceFamily(font: FontRecord): string {
    return `'${font.family.replace(/'/g, "\\'")}', var(--clay-font-body)`;
}

/**
 * Keep the document's <head> in step with a list of fonts so they render
 * live. `scope` names the caller: each scope owns its own link and style
 * tags, so two screens never remove each other's fonts, and a scope's tags
 * are cleared when its component unmounts.
 */
export function useFontFaces(fonts: FontRecord[], scope: string): void {
    const { links, faceCss } = useMemo(() => buildFontDeclarations(fonts), [fonts]);
    const linkKey = links.join('\n');

    useEffect(() => {
        const attr = 'data-font-faces';
        const mine = Array.from(document.querySelectorAll<HTMLLinkElement>(`link[${attr}="${scope}"]`));
        const want = new Set(linkKey ? linkKey.split('\n') : []);
        for (const el of mine) {
            const href = el.getAttribute('href');
            if (!href || !want.has(href)) el.remove();
        }
        const have = new Set(mine.map((el) => el.getAttribute('href')));
        for (const href of want) {
            if (have.has(href)) continue;
            const link = document.createElement('link');
            link.setAttribute('rel', 'stylesheet');
            link.setAttribute('href', href);
            link.setAttribute(attr, scope);
            document.head.appendChild(link);
        }
    }, [linkKey, scope]);

    useEffect(() => {
        const id = `font-faces-${scope}`;
        let style = document.getElementById(id) as HTMLStyleElement | null;
        if (!style) {
            style = document.createElement('style');
            style.id = id;
            document.head.appendChild(style);
        }
        style.textContent = faceCss;
    }, [faceCss, scope]);

    useEffect(() => () => {
        document.querySelectorAll(`link[data-font-faces="${scope}"]`).forEach((el) => el.remove());
        document.getElementById(`font-faces-${scope}`)?.remove();
    }, [scope]);
}
