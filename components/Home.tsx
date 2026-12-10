import Link from 'next/link';
import MoodboardDemo from './MoodboardDemo';
import ShortcutScribble from './ShortcutScribble';
import MarketingFooter from './MarketingFooter';
import { BOARDS, type BoardId } from '@/lib/boards';
import { BRAND } from '@/lib/brand';
import { SOURCE_GROUPS } from '@/lib/sources';
import styles from './Home.module.css';

// ── Content ───────────────────────────────────────────────────────────────

/** The four questions a reference should survive before it is saved. */
const SAVE_QUESTIONS = [
    'What caught my eye, exactly?',
    'Why does it work?',
    'What could I learn or reuse from it?',
    'Where will I look for it later?',
];

/** What happens between seeing something and finding it again. */
const SAVE_STEPS = [
    { name: 'Paste', text: 'A link from anywhere, or drop in a screenshot. The title and preview come along.' },
    { name: 'Sort',  text: 'Pick one of the five boards. One home each, so you always know where to look.' },
    { name: 'Note',  text: 'One line on what caught your eye. Optional, and the reason you will find it later.' },
    { name: 'Find',  text: 'Open a board and narrow it with your own tags. The source link stays attached.' },
];

/** A few places from the Sources page, as a taste of what is listed there. */
const SOURCE_COUNT = SOURCE_GROUPS.reduce((n, group) => n + group.sources.length, 0);
const SOURCE_SAMPLE = SOURCE_GROUPS.filter((g) => g.board).map((g) => g.sources[0].name);

// ── Board vignettes ───────────────────────────────────────────────────────
// A small drawing of what each board holds, built from the same shapes the
// product uses. Decorative: the card's text carries the meaning.

function BoardArt({ board }: { board: BoardId }) {
    switch (board) {
        case 'colours':
            return (
                <div className={`${styles.art} ${styles.artColours}`} aria-hidden="true">
                    <span /><span /><span /><span />
                </div>
            );
        case 'typography':
            return (
                <div className={`${styles.art} ${styles.artType}`} aria-hidden="true">
                    <span className={styles.artTypeGlyph}>Aa</span>
                    <span className={styles.artTypeLines}><i /><i /><i /></span>
                </div>
            );
        case 'layout':
            return (
                <div className={`${styles.art} ${styles.artLayout}`} aria-hidden="true">
                    <span /><span /><span /><span />
                </div>
            );
        case 'motion':
            return (
                <div className={`${styles.art} ${styles.artMotion}`} aria-hidden="true">
                    <svg viewBox="0 0 120 64" preserveAspectRatio="none">
                        <path d="M4 60 C 44 60, 40 4, 116 4" />
                    </svg>
                    <span className={styles.artMotionDot} />
                </div>
            );
        case 'components':
            return (
                <div className={`${styles.art} ${styles.artComponents}`} aria-hidden="true">
                    <span>Default</span>
                    <span>Hover</span>
                    <span>Disabled</span>
                </div>
            );
    }
}

export default function Home() {
    return (
        <div className={styles.scroll} data-clay-focus>
            <div className={styles.container}>
                <section className={styles.hero}>
                    <div>
                        <span className={`${styles.heroEyebrow} clay-gradient-border clay-gradient-border-animated`}>
                            <span className={styles.heroEyebrowDot} aria-hidden="true" />
                            <span className={styles.heroEyebrowBrand}>
                                des<span className={styles.heroEyebrowSlash}>/</span>toolkit
                            </span>
                            <span className={styles.heroEyebrowDivider} aria-hidden="true" />
                            <span className={styles.heroEyebrowScript}>reference library · {BRAND.stage}</span>
                        </span>
                        <h1 className={styles.heroTitle}>
                            {/* Visually-hidden brand prefix — keeps the aesthetic
                                phrase intact while giving search engines and
                                screen readers the actual page identity. */}
                            <span className={styles.srOnly}>{BRAND.plainName}, a reference library for designers. </span>
                            One place for all your{' '}
                            <span className={styles.heroAccentWrap}>
                                <span className={styles.heroAccent}>links</span>
                                <svg
                                    className={styles.heroAccentDoodle}
                                    viewBox="0 0 200 18"
                                    preserveAspectRatio="none"
                                    aria-hidden="true"
                                >
                                    <path
                                        className="clay-doodle-stroke"
                                        style={{ ['--clay-doodle-length' as string]: '260' }}
                                        d="M2 12 C 40 4, 80 18, 120 8 S 180 16, 198 10"
                                    />
                                </svg>
                            </span>
                            .
                        </h1>
                        <p className={styles.heroSub}>
                            Palettes, typefaces, layouts, interactions, components: the things you keep
                            bookmarking, screenshotting and losing. Save them here in{' '}
                            <span className={`${styles.highlight} ${styles.highlightPink}`}>five boards</span>,
                            each with a line on why you kept it.
                        </p>
                        <div className={styles.heroActions}>
                            <Link
                                href="/library"
                                className={`${styles.btnPrimary} clay-gradient-border clay-gradient-border-animated`}
                            >
                                Start your library
                            </Link>
                            <Link href="/sources" className={styles.btnSecondary}>Where to find references →</Link>
                        </div>
                        <ShortcutScribble variant="inline" />
                    </div>

                    <MoodboardDemo />
                </section>

                {/* ── Organise: the five boards ── */}
                <section>
                    <header className={styles.sectionHead}>
                        <h2 className={styles.sectionTitle}>Five boards. One home each.</h2>
                        <p className={styles.sectionLede}>
                            Every reference goes into exactly one, so six months from now you know where to look.
                            Tags split a board once it gets <span className={styles.highlight}>crowded</span>.
                        </p>
                    </header>
                    <div className={styles.boards}>
                        {BOARDS.map((board) => (
                            <Link
                                key={board.id}
                                href={`/library?board=${board.id}`}
                                data-board={board.id}
                                className={`${styles.card} ${styles.boardCard}`}
                            >
                                <BoardArt board={board.id} />
                                <div>
                                    <h3 className={styles.cardTitle}>{board.name}</h3>
                                    <p className={styles.boardCollect}>{board.collect}</p>
                                    <p className={styles.boardBeyond}>Look beyond: {board.lookBeyond.charAt(0).toLowerCase() + board.lookBeyond.slice(1)}</p>
                                </div>
                                <span className={styles.cardFoot}>
                                    Open board <span className={styles.cardArrow}>→</span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* ── Saving: the one dark band ── */}
                <section className={styles.band}>
                    <div className={styles.bandHead}>
                        <h2 className={styles.bandTitle}>
                            From open tab to board in{' '}
                            <span className={styles.bandAccent}>one paste</span>.
                        </h2>
                        <p className={styles.bandLede}>
                            Bookmarks, screenshots, links you sent yourself: they all end up in the same
                            place, with a picture you recognise and the source still attached.
                        </p>
                    </div>
                    <ol className={styles.steps}>
                        {SAVE_STEPS.map((step, i) => (
                            <li key={step.name} className={styles.step}>
                                <span className={styles.stepNum}>{i + 1}</span>
                                <h3 className={styles.stepName}>{step.name}</h3>
                                <p className={styles.stepText}>{step.text}</p>
                            </li>
                        ))}
                    </ol>
                    <div className={styles.bandFoot}>
                        <Link href="/library" className={styles.btnOnDark}>Open your library</Link>
                        <span className={styles.bandNote}>
                            Uploads sit in the same five boards as links.
                        </span>
                    </div>
                </section>

                {/* ── The note ── */}
                <section className={styles.noteSection}>
                    <div className={styles.noteCopy}>
                        <h2 className={styles.sectionTitle}>A reference earns its place with a reason.</h2>
                        <p className={styles.noteLede}>
                            Looking good isn&rsquo;t enough to be worth keeping. Before something goes in,
                            it should survive four questions.
                        </p>
                        <ul className={styles.questions}>
                            {SAVE_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
                        </ul>
                        <p className={styles.noteRule}>
                            Can&rsquo;t answer? You probably don&rsquo;t need it. One honest line is enough.
                        </p>
                    </div>

                    {/* A reference as the product stores it: picture, note, typeface, source. */}
                    <figure className={styles.specimen} data-board="typography">
                        <div className={styles.specimenPoster} aria-hidden="true">
                            <span className={styles.specimenKicker}>Open studio</span>
                            <span className={styles.specimenHead}>Slow<br />down.</span>
                            <span className={styles.specimenFoot}>Saturday · 11 to 4 · Free</span>
                            <i className={styles.pin} style={{ top: '30%', left: '62%' }}>1</i>
                            <i className={styles.pin} style={{ top: '22%', left: '14%' }}>2</i>
                            <i className={styles.pin} style={{ top: '82%', left: '70%' }}>3</i>
                        </div>
                        <figcaption className={styles.specimenNote}>
                            <span className={styles.specimenBoard}>Typography</span>
                            <dl>
                                <dt><i className={styles.pinInline}>1</i>What I noticed</dt>
                                <dd>Two type sizes. Nothing competes.</dd>
                                <dt><i className={styles.pinInline}>2</i>Why I saved it</dt>
                                <dd>Space does the grouping. No lines, no boxes.</dd>
                                <dt><i className={styles.pinInline}>3</i>Typeface</dt>
                                <dd>Inter, kept in the Fontbook.</dd>
                            </dl>
                            <span className={styles.specimenSource}>Source kept with the link, so you can credit it.</span>
                        </figcaption>
                    </figure>
                </section>

                {/* ── Beside the library: typefaces, and where to look ── */}
                <section>
                    <header className={styles.sectionHead}>
                        <h2 className={styles.sectionTitle}>Two more shelves.</h2>
                        <p className={styles.sectionLede}>
                            One for the typefaces you spot, one for when a board is looking{' '}
                            <span className={`${styles.highlight} ${styles.highlightTeal}`}>thin</span>.
                        </p>
                    </header>
                    <div className={styles.shelves}>
                        <Link href="/fonts" className={`${styles.card} ${styles.shelf} ${styles.shelfFonts}`}>
                            <div className={styles.faces} aria-hidden="true">
                                <span className={styles.faceSans}>Ag</span>
                                <span className={styles.faceSerif}>Ag</span>
                                <span className={styles.faceMono}>Ag</span>
                                <span className={styles.faceScript}>Ag</span>
                            </div>
                            <div>
                                <h3 className={styles.cardTitle}>Fontbook</h3>
                                <p className={styles.shelfText}>
                                    Save a typeface from Google Fonts, a foundry link or a font file. See it
                                    set in itself, and link it to the references that use it.
                                </p>
                            </div>
                            <span className={styles.cardFoot}>
                                Open Fontbook <span className={styles.cardArrow}>→</span>
                            </span>
                        </Link>
                        <Link href="/sources" className={`${styles.card} ${styles.shelf} ${styles.shelfSources}`}>
                            <ul className={styles.sourceSample} aria-hidden="true">
                                {SOURCE_SAMPLE.map((name) => <li key={name}>{name}</li>)}
                            </ul>
                            <div>
                                <h3 className={styles.cardTitle}>Sources</h3>
                                <p className={styles.shelfText}>
                                    {SOURCE_COUNT} places worth browsing, grouped by the same five boards,
                                    plus things to photograph when you are away from a screen.
                                </p>
                            </div>
                            <span className={styles.cardFoot}>
                                Browse sources <span className={styles.cardArrow}>→</span>
                            </span>
                        </Link>
                    </div>
                </section>

                <MarketingFooter />
            </div>
        </div>
    );
}
