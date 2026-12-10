import type { Metadata } from 'next';
import Moodboard, { type BoardFilter } from '@/components/Moodboard';
import { isBoardId } from '@/lib/boards';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
    title: 'Library',
    description:
        'Your personal design reference library: links and images in five boards (colours, typography, layout, ' +
        'interaction and motion, components), each with a note on what you noticed and why you saved it.',
    alternates: { canonical: '/library' },
    keywords: [
        'design reference library', 'personal reference library', 'design references', 'design inspiration',
        'pinterest alternative for designers', 'reference boards', 'annotated references',
    ],
    openGraph: {
        title: `Library — ${BRAND.name}`,
        description: 'Design references in five boards, each saved with a reason.',
        url: '/library',
        type: 'website',
    },
};

interface Props {
    searchParams: Promise<{ board?: string | string[]; ref?: string | string[] }>;
}

function first(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}

export default async function LibraryPage({ searchParams }: Props) {
    const params = await searchParams;
    const board = first(params.board);
    const initialBoard: BoardFilter = isBoardId(board) ? board : board === 'unsorted' ? 'unsorted' : 'all';
    return <Moodboard initialBoard={initialBoard} initialRef={first(params.ref)} />;
}
