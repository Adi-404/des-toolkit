import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import Topbar from '@/components/Topbar';
import ContextMenu from '@/components/ContextMenu';
import GlobalShortcuts from '@/components/GlobalShortcuts';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { SITE_URL } from '@/lib/site-url';
import { BRAND } from '@/lib/brand';

const inter = Inter({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
    display: 'swap',
    variable: '--clay-font-inter',
});

const BRAND_ALIASES = [...BRAND.aliases];

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        // The string "des toolkit" (no slash) is included verbatim so Google
        // tokenizes the brand as a single entity rather than two unrelated
        // tokens around the `/`.
        default: `${BRAND.name} (${BRAND.plainName}) — ${BRAND.titleLine}`,
        // `%s` is the per-page title; pages set `title: 'Library'` and
        // the suffix is appended automatically.
        template: `%s · ${BRAND.name}`,
    },
    description: `${BRAND.plainName} — ${BRAND.description}`,
    applicationName: BRAND.plainName,
    keywords: [
        // Brand variants — Google tokenizes the slashed and spaced forms
        // differently, so list every shape someone might type.
        BRAND.plainName, BRAND.name, 'destoolkit', 'destoolkit.com',
        // What it is
        'personal reference library', 'design reference library', 'design references',
        'design inspiration library', 'reference boards for designers', 'pinterest alternative for designers',
        'save design links', 'design bookmarks', 'design link organiser',
        'collect design references', 'organise design inspiration', 'annotated design references',
        // The five boards
        'colour references', 'typography references', 'layout references',
        'interaction and motion references', 'ui component references',
        // Typefaces
        'fontbook', 'save fonts', 'font library for designers',
    ],
    authors: [{ name: BRAND.author, url: BRAND.authorUrl }],
    creator: BRAND.author,
    publisher: BRAND.name,
    icons: { icon: '/favicon.ico' },
    manifest: '/manifest.webmanifest',
    openGraph: {
        type: 'website',
        url: SITE_URL,
        siteName: BRAND.plainName,
        title: `${BRAND.plainName} — ${BRAND.titleLine}`,
        description: BRAND.description,
        locale: 'en_US',
    },
    twitter: {
        card: 'summary_large_image',
        title: `${BRAND.plainName} — ${BRAND.tagline}`,
        description: BRAND.description,
        creator: '@Adi-404',
    },
    robots: { index: true, follow: true },
    category: 'design',
    verification: {
        // Drop the value Google Search Console gives you here. Until then,
        // the meta tag just won't be emitted. Vercel env var alternative:
        // set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION and we'll plumb it.
        google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    },
};

/**
 * Structured-data graph for the home/site. The biggest wins here for
 * "des toolkit" search recognition are:
 *   - `alternateName` reinforces both the slashed and the spaced form so
 *     Google indexes them as synonyms of the same entity.
 *   - `sameAs` links to off-site profiles (GitHub, LinkedIn) — these are
 *     the canonical signal for "this brand is real" in Google's Knowledge
 *     Graph.
 *   - WebSite + SearchAction tells Google the site has an internal search,
 *     which can earn the search-box rich result.
 */
const STRUCTURED_DATA = {
    '@context': 'https://schema.org',
    '@graph': [
        {
            '@type': 'WebSite',
            '@id': `${SITE_URL}/#website`,
            url: SITE_URL,
            name: BRAND.name,
            alternateName: BRAND_ALIASES,
            description: BRAND.description,
            inLanguage: 'en-US',
            potentialAction: {
                '@type': 'SearchAction',
                target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/?q={search_term_string}` },
                'query-input': 'required name=search_term_string',
            },
        },
        {
            '@type': 'Organization',
            '@id': `${SITE_URL}/#org`,
            name: BRAND.name,
            alternateName: BRAND_ALIASES,
            url: SITE_URL,
            logo: `${SITE_URL}/opengraph-image`,
            founder: { '@type': 'Person', name: BRAND.author, url: BRAND.authorUrl },
            // sameAs is Google Knowledge Graph's canonical "this brand is
            // real" signal. The custom-domain home page belongs here too so
            // the entity gets clearly tied to the new URL after the move
            // from the *.vercel.app preview origin.
            sameAs: [BRAND.domain, BRAND.repoUrl, BRAND.authorUrl, BRAND.linkedInUrl],
        },
        {
            '@type': 'SoftwareApplication',
            '@id': `${SITE_URL}/#app`,
            name: BRAND.plainName,
            alternateName: BRAND.name,
            applicationCategory: 'DesignApplication',
            operatingSystem: 'Web',
            url: SITE_URL,
            description: BRAND.longDescription,
            featureList: [
                'Five reference boards: colours, typography, layout and composition, interaction and motion, components',
                'Save a link with its preview, or drop in an image',
                'A note on every reference: what was noticed and why it was saved',
                'Fontbook: typefaces from Google Fonts, foundry links or uploaded files, linked to the references that use them',
                'Tags inside each board',
                'Directory of places to find design references',
            ],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            screenshot: `${SITE_URL}/opengraph-image`,
        },
    ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const shell = (
        <html lang="en" className={inter.variable}>
            <body>
                <script
                    type="application/ld+json"
                    // JSON.stringify on a constant — safe to inject directly.
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
                />
                <SettingsProvider>
                    <ContextMenu />
                    <GlobalShortcuts />
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
                        <Topbar />
                        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
                            {children}
                        </main>
                    </div>
                </SettingsProvider>
                <Analytics />
            </body>
        </html>
    );

    // ClerkProvider needs the publishable key at render time. When it's not
    // configured (e.g. CI build without secrets, fresh checkout), we let the
    // app render in a no-auth state; persistence routes will fail at the
    // action layer rather than the entire build going red.
    if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
        return shell;
    }

    return (
        <ClerkProvider
            appearance={{
                variables: {
                    colorPrimary: '#0a0a0a',
                    colorBackground: '#fffaf0',
                    colorText: '#0a0a0a',
                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
                    borderRadius: '12px',
                },
            }}
        >
            {shell}
        </ClerkProvider>
    );
}
