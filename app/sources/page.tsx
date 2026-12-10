import type { Metadata } from 'next';
import Link from 'next/link';
import { getBoard } from '@/lib/boards';
import { BRAND, METHOD_CREDIT } from '@/lib/brand';
import { OFFLINE_SOURCES, SOURCE_GROUPS } from '@/lib/sources';
import shell from '@/components/ToolPage.module.css';
import styles from './Sources.module.css';

export const metadata: Metadata = {
    title: 'Where to find design references',
    description:
        'A short directory of places to find design references, grouped by what they are good for: colour, ' +
        'typography, layout, interfaces and components, motion, and Indian craft archives.',
    alternates: { canonical: '/sources' },
    keywords: [
        'where to find design references', 'design inspiration sites', 'design reference sources',
        'typography inspiration', 'colour palette resources', 'ui pattern libraries', 'motion design inspiration',
        'indian design archives',
    ],
    openGraph: {
        title: `Where to find design references — ${BRAND.name}`,
        description: 'Places worth looking, grouped by the board they feed.',
        url: '/sources',
        type: 'article',
    },
};

export default function SourcesPage() {
    return (
        <div className={shell.scroll} data-clay-focus>
            <div className={`${shell.container} ${styles.container}`}>
                <header className={shell.header}>
                    <div>
                        <div className={shell.eyebrow}>Sources</div>
                        <h1 className={shell.title}>
                            Where to <span className="clay-title-script">look</span>.
                        </h1>
                        <p className={`${shell.lede} ${styles.lede}`}>
                            Different sources answer different design problems. These are grouped by the board
                            they feed, so a thin board has somewhere to start.
                        </p>
                    </div>
                </header>

                <nav className={styles.jump} aria-label="Jump to a group">
                    {SOURCE_GROUPS.map((g) => (
                        <a key={g.id} href={`#${g.id}`} className={styles.jumpLink} data-board={g.board}>
                            {g.board && <span className={styles.dot} aria-hidden="true" />}
                            {g.title}
                        </a>
                    ))}
                </nav>

                {SOURCE_GROUPS.map((group) => {
                    const board = getBoard(group.board);
                    return (
                        <section key={group.id} id={group.id} className={styles.group} data-board={group.board}>
                            <div className={styles.groupHead}>
                                <h2 className={styles.groupTitle}>
                                    {group.board && <span className={styles.dotLg} aria-hidden="true" />}
                                    {group.title}
                                </h2>
                                <p className={styles.groupIntro}>{group.intro}</p>
                                {board && (
                                    <Link href={`/library?board=${board.id}`} className={styles.boardLink}>
                                        Open your {board.short.toLowerCase()} board →
                                    </Link>
                                )}
                            </div>
                            <ul className={styles.list}>
                                {group.sources.map((s) => (
                                    <li key={s.url} className={styles.source}>
                                        <a href={s.url} target="_blank" rel="noopener noreferrer" className={styles.sourceName}>
                                            {s.name} <span aria-hidden="true">↗</span>
                                        </a>
                                        <span className={styles.sourceFor}>{s.goodFor}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}

                <section className={styles.offline}>
                    <h2 className={styles.offlineTitle}>
                        Then close the tab.
                    </h2>
                    <p className={styles.offlineText}>
                        Some of your best references will never come from a design site. Photograph them and
                        upload the picture; they belong in the same five boards.
                    </p>
                    <ul className={styles.offlineList}>
                        {OFFLINE_SOURCES.map((s) => <li key={s}>{s}</li>)}
                    </ul>
                </section>

                <p className={styles.credit}>
                    The five-board method and this list of starting points follow the guide
                    {' '}<cite>{METHOD_CREDIT.title}</cite> by {METHOD_CREDIT.author}.
                </p>
            </div>
        </div>
    );
}
