import type { TeachingPageConfig } from "./teaching-pages";
import styles from "./morphology-reading-page.module.css";

/** Structured word-part rows use semantic emphasis, without HTML in authored text. */
function MeaningTableCell({ text, column }: { text: string; column: number }) {
  if (column > 1) return <>{text}</>;
  return <>{text.split("\n").map((line, index) => <span key={index} className={styles.cellLine}>
    {column === 0 ? line.split(" + ").map((part, i) => <span key={i}>{i > 0 ? " + " : ""}<strong>{part}</strong></span>)
      : line.includes(":") ? <><strong>{line.slice(0, line.indexOf(":"))}</strong>{line.slice(line.indexOf(":"))}</> : line}
  </span>)}</>;
}

/** Highlight the actual letters that explain this spelling rule. */
function RuleWord({ text, focus }: { text: string; focus: string }) {
  const start = text.indexOf(focus);
  if (start < 0 || !focus) return <strong>{text}</strong>;
  return <strong>{text.slice(0, start)}<mark className={styles.ruleFocus}>{focus}</mark>{text.slice(start + focus.length)}</strong>;
}

/** Compact reading layouts shared by prefix/root teaching content. */
export function MorphologyReadingPage({ page, pageNumber, pageCount }: {
  page: TeachingPageConfig; pageNumber: number; pageCount: number;
}) {
  return <article className={styles.page} data-reading-layout={page.morphologyLayout} data-ed-reading={page.id === "why-ed" || page.id === "ed-detective" ? page.id : undefined} data-teaching-page-type="reading" aria-labelledby={`teaching-page-${page.id}`}>
    <header><p className={styles.eyebrow}>Learn · Page {pageNumber} of {pageCount}</p>
      <h1 id={`teaching-page-${page.id}`}>{page.title}</h1></header>
    {page.paragraphs.length > 0 && <div className={styles.intro}>{page.paragraphs.map(text => <p key={text}>{text}</p>)}</div>}
    {page.model && <div className={styles.model} aria-label="A prefix before a root">
      <span><strong>{page.model.first}</strong><small>prefix</small></span><b>+</b>
      <span><strong>{page.model.second}</strong><small>root</small></span><b>=</b>
      <span><strong>{page.model.result}</strong><small>whole word</small></span>
    </div>}
    <div className={page.morphologyLayout === "table" ? styles.tables : styles.row}>
      {page.sections?.map((section, index) => <section key={section.heading ?? index} className={styles.panel} data-tone={index % 3}>
        {section.heading && <h2>{section.heading}</h2>}
        {section.paragraphs.map(text => <p key={text}>{text}</p>)}
        {section.ruleExample ? <div className={styles.ruleExample}>
          <div className={styles.ruleArrow} aria-label={`${section.ruleExample.before.text} becomes ${section.ruleExample.after.text}`}>
            <RuleWord {...section.ruleExample.before} /><span aria-hidden="true">→</span><RuleWord {...section.ruleExample.after} />
          </div>
          <p className={styles.noDoubling}><span aria-hidden="true">✕</span> No doubling</p>
          <p className={styles.ruleNote}>{section.ruleExample.note}</p>
        </div> : null}
        {section.examples?.length ? <ul className={styles.examples}>{section.examples.map(example=><li key={example.text}>
          <strong>{example.text}</strong>{example.explanation?<p>{example.explanation}</p>:null}
        </li>)}</ul>:null}
        {section.comparison && page.id === "ed-detective" && index === 1 ? <div className={styles.clueArrows}>{section.comparison.rows.map(([question, example]) => <div key={question}><span>{question}</span><b aria-hidden="true">→</b><strong>{example}</strong></div>)}</div> : section.comparison && <table aria-label={section.heading ?? page.title}>
          <thead><tr>{section.comparison.columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{section.comparison.rows.map((row, i) => <tr key={i}>{row.map((text, j) => <td key={j}><MeaningTableCell text={text} column={j} /></td>)}</tr>)}</tbody>
        </table>}
        {section.afterParagraphs?.map(text => <p key={text}>{text}</p>)}
      </section>)}
    </div>
    {page.callout && (page.calloutOpen ? <aside className={styles.callout}><p>{page.callout}</p></aside> : (page.id === "why-ed" || page.id === "ed-detective") ? <aside className={styles.edCallout}><strong>{page.id === "why-ed" ? "REMEMBER" : "TOP TIP"}</strong><p>{page.callout.replace(/^(Remember|Top tip):\s*/, "")}</p></aside> : (page.morphologyLayout === "rules" || page.morphologyLayout === "table")
      ? <details className={styles.callout}><summary>{page.morphologyLayout === "rules" ? "Teacher’s note · using the clues" : "About word history"}</summary><p>{page.callout}</p></details>
      : <p className={styles.callout}>{page.callout}</p>)}
  </article>;
}
