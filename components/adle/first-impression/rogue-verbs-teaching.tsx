import type { TeachingPageConfig } from './teaching-pages';
import styles from './rogue-verbs-teaching.module.css';

/** Semantic emphasis in authored copy; no HTML or generated word facts. */
function Copy({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**')
    ? <strong key={i}>{part.slice(2, -2)}</strong> : part)}</>;
}
const icons = {
  time: ['⏳'], rogues: ['✓', '⚡'], history: ['🏰', '📜', '🦕', '🧭'], patterns: ['↔', '✂', '🔒', '✨'],
} as const;

export function RogueVerbsTeaching({ page, pageNumber, pageCount }: {
  page: TeachingPageConfig; pageNumber: number; pageCount: number;
}) {
  const layout = page.rogueVerbLayout!;
  return <article className={styles.page} data-rogue-layout={layout} data-teaching-page-type="reading" aria-labelledby={page.id}>
    <header className={styles.header}>
      <p className={styles.eyebrow}>The Rogue Verbs · Learn {pageNumber} of {pageCount}</p>
      <h1 id={page.id}>{page.title}</h1>
    </header>
    <div className={styles.intro}>{page.paragraphs.map(text => <p key={text}><Copy text={text} /></p>)}</div>
    <div className={styles.cards}>
      {page.sections?.map((section, index) => <section key={section.heading} className={styles.card} data-tone={index}>
        <h2><span className={styles.icon} aria-hidden="true">{icons[layout][index]}</span>{section.heading}</h2>
        {section.paragraphs.map(text => <p key={text}><Copy text={text} /></p>)}
        {section.comparison && (layout === 'patterns' ? <ul className={styles.pairs} aria-label={section.heading}>
          {section.comparison.rows.map(([base, past]) => <li key={base}><span><Copy text={base} /></span><b aria-hidden="true">→</b><span><Copy text={past} /></span></li>)}
        </ul> : <table aria-label={section.heading}>
          <thead><tr>{section.comparison.columns.map(col => <th key={col} scope="col">{col}</th>)}</tr></thead>
          <tbody>{section.comparison.rows.map((row, i) => <tr key={i}>
            {row.map((cell, j) => <td key={j}><Copy text={cell} /></td>)}
          </tr>)}</tbody>
        </table>)}
      </section>)}
    </div>
    {page.callout && <aside className={styles.callout}><span aria-hidden="true">💡</span><p><Copy text={page.callout} /></p></aside>}
    {page.subtitle && <p className={styles.note}>{page.subtitle}</p>}
  </article>;
}
