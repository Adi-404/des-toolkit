import type { Metadata } from 'next';
import FontBook from '@/components/FontBook';

export const metadata: Metadata = {
    title: 'Fontbook',
    description:
        'Name the typefaces in your references and keep them in one place. Add from 65+ curated Google Fonts, ' +
        'paste a foundry link, or upload .woff2, .woff, .ttf and .otf files, then link each face to the references that use it.',
    alternates: { canonical: '/fonts' },
    keywords: ['font library', 'google fonts browser', 'font manager', 'type collection', 'woff2 upload', 'foundry'],
    openGraph: {
        title: 'Fontbook — des/toolkit',
        description: 'The typefaces behind your references, rendered live and linked to where you saw them.',
        url: '/fonts',
        type: 'website',
    },
};

export default function FontsPage() {
    return <FontBook />;
}
