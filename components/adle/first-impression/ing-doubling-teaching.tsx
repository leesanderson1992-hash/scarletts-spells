import type { ReactNode } from "react";

function Examples({ rows }: { rows: readonly (readonly [ReactNode, string])[] }) {
  return <ul className="ing-double-examples">{rows.map(([base, word]) => <li key={word}><strong>{base}</strong><span aria-hidden="true">→</span><strong>{word.slice(0, -3)}<em>ing</em></strong></li>)}</ul>;
}

/** Approved reading copy only; target facts, activities and scoring stay in the snapshot. */
export function IngDoublingTeaching({ layout }: { layout: "double-v1" | "keep-v1" }) {
  if (layout === "keep-v1") return <div className="ing-double-layout ing-double-keep">
    <section className="ing-double-box ing-double-gold">
      <h2>Two consonants?<br />No room for another!</h2>
      <p>If the base word already ends in <strong>two consonant letters</strong>, simply add <em>-ing</em>.</p>
      <Examples rows={[[<>ju<b>mp</b></>, "jumping"], [<>si<b>ng</b></>, "singing"], [<>wa<b>sh</b></>, "washing"]]} />
    </section>
    <section className="ing-double-box ing-double-blue">
      <h2>Two vowels?<br />Leave the consonant alone!</h2>
      <p>If there are <strong>two vowel letters together</strong> before the final consonant, we do not usually need to double it.</p>
      <Examples rows={[[<>r<b>ai</b>n</>, "raining"], [<>l<b>oo</b>k</>, "looking"], [<>r<b>ea</b>d</>, "reading"]]} />
    </section>
    <section className="ing-double-box ing-double-mint ing-double-solo">
      <div><h2>W, X and Y — let them fly solo!</h2><p>These three letters are <strong>never doubled</strong> when adding <em>-ing</em>.</p></div>
      <Examples rows={[[<>gro<b>w</b></>, "growing"], [<>fi<b>x</b></>, "fixing"], [<>pla<b>y</b></>, "playing"]]} />
    </section>
  </div>;
  const rows = [
    ["stop", "", "STOP", "", "stopping", false],
    ["swim", "", "SWIM", "", "swimming", false],
    ["begin", "be-", "GIN", "", "beginning", false],
    ["forget", "for-", "GET", "", "forgetting", false],
    ["visit", "", "VIS", "-it", "visiting", true],
    ["open", "", "O", "-pen", "opening", true],
  ] as const;
  return <div className="ing-double-layout">
    <p className="ing-double-box ing-double-blue ing-double-rule">If the <strong>final syllable is stressed</strong> and ends in <strong>one vowel letter followed by one consonant letter</strong>, we usually <strong>double the final consonant</strong>.</p>
    <div className="ing-double-main">
      <div className="ing-double-table"><table aria-label="Base words, stress and -ing spellings">
        <thead><tr><th scope="col">Base word</th><th scope="col">Stressed syllable</th><th scope="col">New word</th></tr></thead>
        <tbody>{rows.map(([base, before, stress, after, word, unchanged]) => <tr key={base}><th scope="row">{base}</th><td>{before}<strong>{stress}</strong>{after}</td><td>{word}{unchanged ? <small>No doubling</small> : null}</td></tr>)}</tbody>
      </table></div>
      <div className="ing-double-tips">
        <section className="ing-double-box ing-double-gold"><h2>What does stressed mean?</h2><p>A stressed syllable is the part of a word that we naturally emphasise when speaking.</p><p>If a word only has <strong>one syllable</strong>, it automatically passes the stress check.</p></section>
        <section className="ing-double-box ing-double-mint"><h2>✦ Top tip!</h2><p>Say the base word aloud and clap each syllable. Listen for the <strong>strongest beat</strong>. If the final beat is weak, we do not usually double the consonant.</p></section>
      </div>
    </div>
    <div className="ing-double-bottom">
      <section className="ing-double-box ing-double-lavender"><p className="ing-double-eyebrow">Rule breaker</p><h2>Little L loves a twin!</h2><p>In British English, we usually double a final <strong>l</strong> after a single vowel letter, even when the final syllable is unstressed.</p><Examples rows={[[<><b>TRAV</b>-el</>, "travelling"], [<><b>CAN</b>-cel</>, "cancelling"], [<><b>MOD</b>-el</>, "modelling"]]} /></section>
      <section className="ing-double-box ing-double-gold ing-double-chant"><p className="ing-double-eyebrow">Remember the main rule</p><p>One vowel, one consonant,<br />one strong beat —<br /><em>Double it!</em></p></section>
    </div>
  </div>;
}
