/**
 * Single source for brand strings. Metadata, the manifest, llms.txt, the OG
 * image and the footer all read from here, so a rename or a new tagline is a
 * one-file change.
 *
 * Client-safe: no Node-only imports.
 */

export const BRAND = {
    /** Wordmark as it is displayed. */
    name: 'des/toolkit',
    /** Spaced form. Search engines tokenise the slash, so both forms ship. */
    plainName: 'des toolkit',
    /** Every shape someone might type into a search box. */
    aliases: ['des toolkit', 'destoolkit', 'destoolkit.com'],

    /** What the product is, in four words. */
    category: 'Personal reference library',
    /** Short promise used in titles and the OG card. */
    tagline: 'One place for all your design links.',
    /** Title-length positioning line. */
    titleLine: 'One place for all your design links',
    /** One-sentence description for metadata and social cards. */
    description:
        'One place to save every design link and image you want to keep. Five boards, a fontbook ' +
        'for typefaces, and a one-line reason on every save.',
    /** Longer description for crawlers and the manifest. */
    longDescription:
        'des toolkit is one place for all your design links. Save links and images into five boards ' +
        '(colours, typography, layout, interaction and motion, components), note what you noticed and why ' +
        'you kept it, and keep the typefaces you find in a fontbook linked to the references that use them.',

    stage: 'alpha',
    author: 'Adi-404',
    authorUrl: 'https://github.com/Adi-404',
    repoUrl: 'https://github.com/Adi-404/des-toolkit',
    linkedInUrl: 'https://www.linkedin.com/in/adityanmahapatra/',
    domain: 'https://www.destoolkit.com',
} as const;

/** The guide the five boards come from, credited wherever they are described. */
export const METHOD_CREDIT = {
    title: 'Build Your Personal Reference Library',
    author: 'Molades / designwithrajatpatel',
} as const;
