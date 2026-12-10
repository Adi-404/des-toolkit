/**
 * Where to find references. A short, opinionated directory grouped by the
 * board each source feeds. Every entry is a real, named site; descriptions
 * say what the source is good for, not what it claims about itself.
 */

import type { BoardId } from './boards';

export interface Source {
    name: string;
    url: string;
    /** What you go there for. */
    goodFor: string;
}

export interface SourceGroup {
    /** Anchor id. Board groups use the board id so `/sources#colours` works. */
    id: string;
    title: string;
    /** The board this group feeds, if it maps to one. */
    board?: BoardId;
    intro: string;
    sources: Source[];
}

export const SOURCE_GROUPS: SourceGroup[] = [
    {
        id: 'general',
        title: 'Start anywhere',
        intro: 'Broad collections for when you don’t know what you’re looking for yet.',
        sources: [
            { name: 'Pinterest', url: 'https://www.pinterest.com', goodFor: 'Visual references across every discipline. The easiest place to follow a hunch.' },
            { name: 'Behance',   url: 'https://www.behance.net',   goodFor: 'Whole projects with the reasoning attached: identities, editorial work, case studies.' },
        ],
    },
    {
        id: 'colours',
        title: 'Colours',
        board: 'colours',
        intro: 'Palettes to collect, and the guidance that explains why a palette works in an interface.',
        sources: [
            { name: 'Coolors', url: 'https://coolors.co', goodFor: 'Palettes, combinations and gradients you can browse and adjust.' },
            { name: 'Apple Human Interface Guidelines: Color', url: 'https://developer.apple.com/design/human-interface-guidelines/color', goodFor: 'How colour carries meaning and state inside a product.' },
            { name: 'W3C: Understanding contrast', url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html', goodFor: 'The rules for readable text, and the reasoning behind the numbers.' },
        ],
    },
    {
        id: 'typography',
        title: 'Typography',
        board: 'typography',
        intro: 'Type as it is used on real things, which teaches more than a specimen sheet.',
        sources: [
            { name: 'Fonts In Use', url: 'https://fontsinuse.com',   goodFor: 'Typefaces identified in posters, packaging, books and sites, searchable by face.' },
            { name: 'Typewolf',     url: 'https://www.typewolf.com', goodFor: 'Pairings, recommendations and what is being set in which face right now.' },
        ],
    },
    {
        id: 'layout',
        title: 'Layout & composition',
        board: 'layout',
        intro: 'Full pages, so you can study the arrangement and not a cropped hero.',
        sources: [
            { name: 'Siteinspire', url: 'https://www.siteinspire.com', goodFor: 'Curated websites, filterable by style and type.' },
            { name: 'Land-book',   url: 'https://land-book.com',       goodFor: 'Landing pages sorted by category and visual style.' },
            { name: 'Lapa Ninja',  url: 'https://www.lapa.ninja',      goodFor: 'Full-length page screenshots, good for studying rhythm down a long scroll.' },
        ],
    },
    {
        id: 'components',
        title: 'Interfaces & components',
        board: 'components',
        intro: 'Real product screens and the systems behind them.',
        sources: [
            { name: 'Mobbin',  url: 'https://mobbin.com',    goodFor: 'Screens, patterns and flows from shipped apps.' },
            { name: 'Refero',  url: 'https://refero.design', goodFor: 'Product screens organised by page type and workflow.' },
            { name: 'Apple Human Interface Guidelines', url: 'https://developer.apple.com/design/human-interface-guidelines', goodFor: 'Foundations, components and patterns, with the why written down.' },
            { name: 'Material Design', url: 'https://m3.material.io', goodFor: 'Reusable components documented state by state.' },
            { name: 'Figma Community', url: 'https://www.figma.com/community', goodFor: 'UI kits and design systems you can open and take apart.' },
        ],
    },
    {
        id: 'motion',
        title: 'Interaction & motion',
        board: 'motion',
        intro: 'Movement has to be watched. Save the video or the live link, not a still.',
        sources: [
            { name: 'Showreel.design', url: 'https://showreel.design',    goodFor: 'Curated motion work from studios and individual designers.' },
            { name: 'Rive Community',  url: 'https://rive.app/community', goodFor: 'Interactive, state-driven animations you can open and inspect.' },
            { name: 'Apple Human Interface Guidelines: Motion', url: 'https://developer.apple.com/design/human-interface-guidelines/motion', goodFor: 'How motion communicates feedback, status and transition.' },
        ],
    },
    {
        id: 'craft',
        title: 'Indian craft & archives',
        intro: 'Material most design feeds will never show you.',
        sources: [
            { name: 'Virtual Museum of Images and Sounds', url: 'https://vmis.in/', goodFor: 'Archival photographs and recordings from across India.' },
            { name: 'The Cinema Resource Centre', url: 'https://tcrcindia.com/about/', goodFor: 'Film posters, lobby cards and lettering from Indian cinema.' },
            { name: 'India Post: stamps', url: 'https://postagestamps.gov.in/Stamps.aspx', goodFor: 'Decades of miniature illustration, type and colour.' },
            { name: 'INTACH Intangible Cultural Heritage Archive', url: 'https://icharchive.intach.org/Browse/objects', goodFor: 'Documented craft traditions, objects and practices.' },
            { name: 'Museum of Art & Photography', url: 'https://map-india.org/collections/', goodFor: 'Textiles, print, photography and popular art from its collection.' },
        ],
    },
];

/** Places that are not websites. Often the best references of all. */
export const OFFLINE_SOURCES = [
    'Books and their covers', 'Exhibitions', 'Packaging', 'Architecture',
    'Street signage', 'Photography', 'Cinema', 'The street you live on',
];
