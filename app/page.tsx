import type { Metadata } from 'next';
import Home from '@/components/Home';
import { BRAND } from '@/lib/brand';

const TITLE = `${BRAND.name} — ${BRAND.titleLine}`;

export const metadata: Metadata = {
    // Skip the template — the home page wants the full marketing title.
    title: { absolute: TITLE },
    description: BRAND.description,
    alternates: { canonical: '/' },
    openGraph: {
        title: TITLE,
        description: BRAND.description,
        url: '/',
        type: 'website',
    },
};

export default function HomePage() {
    return <Home />;
}
