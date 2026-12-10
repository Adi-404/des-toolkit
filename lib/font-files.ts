// Client-safe helpers for font files picked in the browser. Shared by the
// fontbook and by the reference sheet, which save faces the same way.

import type { FontFormat } from './dal/fonts';

export const FONT_FILE_EXTENSIONS = ['.woff2', '.woff', '.ttf', '.otf'];

export function bytesToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

export function formatFromFilename(name: string): FontFormat | null {
    const m = name.toLowerCase().match(/\.(woff2|woff|ttf|otf)$/);
    return m ? (m[1] as FontFormat) : null;
}

export function familyFromFilename(name: string): string {
    return name
        .replace(/\.(woff2|woff|ttf|otf)$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim() || 'Untitled';
}

/** The family named by a Google Fonts specimen link, or '' for any other URL. */
export function googleFamilyFromUrl(raw: string): string {
    try {
        const u = new URL(raw);
        if (!/(^|\.)fonts\.google\.com$/i.test(u.hostname)) return '';
        const m = u.pathname.match(/\/specimen\/([^/]+)/);
        return m ? decodeURIComponent(m[1]).replace(/\+/g, ' ') : '';
    } catch {
        return '';
    }
}
