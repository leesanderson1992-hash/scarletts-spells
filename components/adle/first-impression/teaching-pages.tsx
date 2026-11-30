"use client";

import Image from "next/image";
import { PrefixShapeShifters } from "@/components/adle/morphology/prefix-shape-shifters";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HomophoneCheatPage, HomophoneConceptPage, HomophoneMeetWordsPage, HomophonePairPage, HomophoneStandardIntroPage,
  type HomophoneConcept, type HomophoneTeachingGroup } from "@/components/adle/homophone/homophone-teaching-pages";

export interface TeachingPageExample {
  text: string;
  explanation?: string;
}

export interface TeachingPageSection {
  heading?: string;
  tone?: "standard" | "gold";
  paragraphs: readonly string[];
  examples?: readonly TeachingPageExample[];
}

export type WeakVowelSecretTipBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "examples"; items: readonly { text: string; explanation?: string }[] }
  | { kind: "comparison"; columns: readonly [string, string]; rows: readonly (readonly [string, string])[] }
  | { kind: "group"; heading: string; words: readonly string[] };

export interface WeakVowelSecretTip {
  heading: string;
  blocks: readonly WeakVowelSecretTipBlock[];
}

export interface TeachingPageConfig {
  prefixShapeShifters?: boolean;
  id: string;
  type: "teaching";
  eyebrow?: string;
  title: string;
  subtitle?: string;
  paragraphs: readonly string[];
  highlightFocusWords?: readonly string[];
  callout?: string;
  model?: { first: string; second: string; result: string };
  examples?: readonly TeachingPageExample[];
  baseWordFeature?:
    | { kind: "maths_table"; columns: readonly string[]; rows: readonly (readonly string[])[]; label?: string }
    | { kind: "long_word_tiles"; word: string; parts: readonly { text: string; role: string }[] };
  sections?: readonly TeachingPageSection[];
  homophoneStandardIntro?: boolean;
  homophoneFocus?: string;
  homophoneConcept?: HomophoneConcept;
  weakVowelFeature?:
    | { kind: "sound_contrast"; stress: readonly [string, string]; fact: string; schwaExamples: readonly string[]; otherExamples: readonly string[]; vowelReminder: string }
    | { kind: "final_a_groups"; groups: readonly { heading: string; words: readonly string[] }[]; note: string }
    | { kind: "final_a_strategy"; choices: readonly { heading: string; example: string; explanation: string }[]; note: string }
    | { kind: "ending_secret_story"; intro: readonly string[]; examples: readonly { stem: string; ending: string; suffix?: string; sound: string }[]; conclusion: string; tips: readonly WeakVowelSecretTip[]; targetPosition?: "initial" | "medial" | "final" }
    | { kind: "ending_secret_rule"; rule: string; clues: readonly string[]; conclusion: string; motto: string; tips: readonly WeakVowelSecretTip[] }
    | { kind: "final_et_story"; intro: readonly string[]; examples: readonly { word: string; sound: string; spelling: string }[]; conclusion: readonly string[]; tips: readonly WeakVowelSecretTip[] }
    | { kind: "final_et_rule"; intro: readonly string[]; examples: readonly { word: string; sound: string }[]; rule: readonly string[]; motto: string };
}

export interface MeetWordConfig {
  id: string;
  word: string;
  label?: string;
  wordParts?: readonly string[];
  wordPartMeanings?: readonly string[];
  detail?: string;
  provenance?: string;
  imageSrc?: string;
  imageAlt?: string;
  highlightStart?: number;
  highlightLength?: number;
}

export interface TeachingPagesConfig {
  pages: readonly TeachingPageConfig[];
  homophone?: { presentation: "word_pages" | "pair_pages"; groups: HomophoneTeachingGroup[]; concept?: HomophoneConcept };
  meetWords: {
    title?: string;
    introduction?: string;
    homophoneStyle?: boolean;
    presentation?: "combined" | "one_word_per_page";
    words: readonly MeetWordConfig[];
  };
}

export function validateTeachingPagesConfig(config: TeachingPagesConfig): boolean {
  return config.pages.length >= 1
    && config.pages.length <= 3
    && config.pages.every((page) => page.type === "teaching" && page.id.trim() !== "" && page.title.trim() !== "")
    && config.meetWords.words.length > 0
    && config.meetWords.words.every((word) => word.id.trim() !== "" && word.word.trim() !== "")
    && (!config.homophone || (config.homophone.groups.length > 0
      && config.homophone.groups.every(group => group.id.trim() !== "" && group.words.length >= 2
        && group.words.every(word => word.word.trim() !== "" && word.definition.trim() !== "" && word.cheatCode.trim() !== ""))));
}

export function TeachingPages(props: {
  config: TeachingPagesConfig;
  initialPageIndex?: number;
  onPageChange?: (pageIndex: number) => void;
  onComplete: () => void;
  completionLabel?: string;
  /** Root lessons finish after their reading slides; existing lessons retain Meet words. */
  includeMeetWords?: boolean;
}) {
  const oneWordPerPage = props.config.meetWords.presentation === "one_word_per_page";
  const homophone = props.config.homophone;
  const homophoneWords = homophone?.groups.flatMap(group => group.words) ?? [];
  const homophoneComparisonPages = homophone?.presentation === "pair_pages" ? Math.ceil(homophone.groups.length / 2) : homophoneWords.length;
  const total = props.config.pages.length + (props.includeMeetWords === false ? 0 : homophone ? homophoneComparisonPages + 1 : oneWordPerPage ? props.config.meetWords.words.length : 1);
  const initialPageIndex = Math.min(Math.max(props.initialPageIndex ?? 0, 0), total - 1);
  const [pageIndex, setPageIndex] = useState(initialPageIndex);
  const focusRef = useRef<HTMLDivElement>(null);
  const previousPageIndex = useRef(initialPageIndex);
  const onPageChangeRef = useRef(props.onPageChange);
  const isMeetWords = pageIndex >= props.config.pages.length;

  useEffect(() => {
    onPageChangeRef.current = props.onPageChange;
  }, [props.onPageChange]);

  useEffect(() => {
    if (previousPageIndex.current !== pageIndex) {
      focusRef.current?.closest(".word-lab-workspace")?.scrollTo({ top: 0 });
      previousPageIndex.current = pageIndex;
    }
    focusRef.current?.focus({ preventScroll: true });
    onPageChangeRef.current?.(pageIndex);
  }, [pageIndex]);

  function move(next: number) {
    setPageIndex(Math.min(Math.max(next, 0), total - 1));
  }

  const page = props.config.pages[pageIndex];
  const homophoneIndex = pageIndex - props.config.pages.length;
  const compactHomophonePage = Boolean(isMeetWords && (homophone
    ? homophone.presentation === "word_pages" && homophoneIndex < homophoneComparisonPages
    : oneWordPerPage && props.config.meetWords.homophoneStyle));
  return (
    <section className={`teaching-pages grid text-cyan-50 ${compactHomophonePage ? "gap-2" : "gap-5"}`} aria-label="Lesson teaching pages">
      <div ref={focusRef} tabIndex={-1} className={homophone ? "flex min-h-0 flex-col [justify-content:safe_center] outline-none sm:min-h-[32rem]" : "outline-none"}>
        {isMeetWords && homophone ? homophoneIndex === homophoneComparisonPages
          ? <HomophoneMeetWordsPage groups={homophone.groups} pageNumber={pageIndex + 1} pageCount={total} />
          : homophone.presentation === "pair_pages" && homophone.concept
            ? <HomophonePairPage groups={homophone.groups.slice(homophoneIndex * 2, homophoneIndex * 2 + 2)} concept={homophone.concept} pageNumber={pageIndex + 1} pageCount={total} />
            : <HomophoneCheatPage word={homophoneWords[homophoneIndex]} pageNumber={pageIndex + 1} pageCount={total} />
        : isMeetWords ? (
          <MeetWords config={props.config.meetWords} pageNumber={pageIndex + 1} pageCount={total} wordIndex={oneWordPerPage ? pageIndex - props.config.pages.length : undefined} />
        ) : page ? (
          <TeachingPage page={page} pageNumber={pageIndex + 1} pageCount={total} />
        ) : null}
      </div>
      <nav className={`flex items-center justify-between ${compactHomophonePage ? "flex-nowrap gap-2" : "flex-wrap gap-3"}`} aria-label="Teaching page navigation">
        <button
          type="button"
          disabled={pageIndex === 0}
          className={`min-h-12 rounded-full border border-cyan-200/60 font-black text-white disabled:cursor-not-allowed disabled:opacity-40 ${compactHomophonePage ? "px-3 text-sm" : "px-6"}`}
          onClick={() => move(pageIndex - 1)}
        >
          Back
        </button>
        {pageIndex === total - 1 ? (
          <button type="button" className={`min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 ${compactHomophonePage ? "px-3 text-sm" : "px-7"}`} onClick={props.onComplete}>
            {props.completionLabel ?? "Start the activities"}
          </button>
        ) : (
          <button type="button" className={`min-h-12 rounded-full bg-cyan-300 font-black text-slate-950 ${compactHomophonePage ? "px-3 text-sm" : "px-7"}`} onClick={() => move(pageIndex + 1)}>
            Next page
          </button>
        )}
      </nav>
    </section>
  );
}

function TeachingPage(props: { page: TeachingPageConfig; pageNumber: number; pageCount: number }) {
  const { page } = props;
  if (page.prefixShapeShifters) return <PrefixShapeShifters pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  if (page.homophoneStandardIntro) return <HomophoneStandardIntroPage title={page.title} paragraphs={page.paragraphs}
    focus={page.homophoneFocus ?? ""} focusWords={page.highlightFocusWords ?? []} category={page.callout ?? ""}
    pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  if (page.homophoneConcept) return <HomophoneConceptPage concept={page.homophoneConcept} pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  const feature = page.weakVowelFeature;
  return (
    <article className={`grid gap-5 text-left ${feature ? "weak-vowel-teaching-page" : ""} ${page.id === "base-word-intro-v1" ? "base-word-intro-page" : ""}`} data-teaching-page-type="reading" aria-labelledby={`teaching-page-${page.id}`}>
      <header className="text-center">
        <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">
          {page.eyebrow ?? "Learn"} · Page {props.pageNumber} of {props.pageCount}
        </p>
        <h1 id={`teaching-page-${page.id}`} className="mt-2 text-3xl font-black text-white md:text-4xl">{page.title}</h1>
        {page.subtitle ? <p className="weak-vowel-secret-subtitle mt-1 text-lg font-bold">{page.subtitle}</p> : null}
      </header>
      {page.paragraphs.length > 0 ? (
        <div className={`mx-auto grid max-w-3xl gap-3 text-center text-lg leading-8 text-cyan-50 ${page.id === "base-word-intro-v1" ? "base-word-intro-copy rounded-3xl border-2 border-pink-200 bg-fuchsia-950/70 p-5 sm:p-7" : ""}`}>
          {page.paragraphs.map((paragraph, index) => <p key={paragraph}>{page.highlightFocusWords?.length && index === page.paragraphs.length - 1 ? <HighlightedFocusWords text={paragraph} words={page.highlightFocusWords} /> : paragraph}</p>)}
        </div>
      ) : null}
      {feature?.kind === "sound_contrast" ? <div className="grid gap-3">
        <div className="weak-vowel-panel-grid grid gap-3 sm:grid-cols-2">
          <section className="weak-vowel-panel weak-vowel-panel-strong rounded-2xl p-4"><h2 className="font-black">Stressed vowels and syllables</h2><p>{feature.stress[0]}</p></section>
          <section className="weak-vowel-panel weak-vowel-panel-quiet rounded-2xl p-4"><h2 className="font-black">Unstressed vowels and syllables</h2><p>{feature.stress[1]}</p></section>
        </div>
        <p className="weak-vowel-fact rounded-2xl px-4 py-3"><strong>Fun fact:</strong> {feature.fact} A schwa can sound like <u className="font-black">“uh”</u>.</p>
        <p className="text-center text-sm font-bold">Stretch these words slowly and listen for the quiet sound:</p>
        <div className="weak-vowel-panel-grid grid gap-3 sm:grid-cols-2">
          <section className="weak-vowel-panel weak-vowel-panel-quiet rounded-2xl p-4"><h2 className="font-black">Unstressed schwa /ə/</h2><ul>{feature.schwaExamples.map(example => <li key={example}>{example}</li>)}</ul></section>
          <section className="weak-vowel-panel weak-vowel-panel-strong rounded-2xl p-4"><h2 className="font-black">Another unstressed vowel /ɪ/</h2><ul>{feature.otherExamples.map(example => <li key={example}>{example}</li>)}</ul></section>
        </div>
        <p className="text-center text-sm font-black">{feature.vowelReminder}</p>
      </div> : null}
      {feature?.kind === "final_a_groups" ? <div className="grid gap-3">
        <table className="weak-vowel-groups-table w-full table-fixed border-separate border-spacing-2" aria-label="Two groups of nouns ending in a"><thead><tr>{feature.groups.map(group => <th key={group.heading} scope="col" className="rounded-xl p-3 text-left">{group.heading}</th>)}</tr></thead>
          <tbody><tr>{feature.groups.map(group => <td key={group.heading} className="rounded-xl p-3 align-top">{group.words.join(" · ")}</td>)}</tr></tbody></table>
        <p className="text-center text-sm font-semibold">{feature.note}</p>
      </div> : null}
      {feature?.kind === "final_a_strategy" ? <div className="grid gap-3">
        <div className="weak-vowel-panel-grid grid gap-3 sm:grid-cols-2">{feature.choices.map(choice => <section key={choice.heading} className="weak-vowel-panel weak-vowel-panel-strong rounded-2xl p-4"><h2 className="font-black">{choice.heading}</h2><p>{choice.explanation}</p><p className="mt-2 font-bold">{choice.example}</p></section>)}</div>
        <p className="weak-vowel-fact rounded-2xl px-4 py-3 text-sm">{feature.note}</p>
      </div> : null}
      {feature?.kind === "ending_secret_story" ? <div className="weak-vowel-secret-story-layout">
        <section className="weak-vowel-secret-story-card" aria-label={feature.targetPosition === "initial" ? "The first letter's secret" : feature.targetPosition === "medial" ? "The middle vowel's secret" : "The ending's secret"}>
          {feature.intro.map((paragraph) => <p key={paragraph}><RichCopy text={paragraph} /></p>)}
          <h2>Listen to these words</h2>
          <ul className="weak-vowel-secret-examples">{feature.examples.map((example) => <li key={`${example.stem}${example.ending}${example.suffix ?? ""}`}><span>{feature.targetPosition === "initial" ? <><strong>{example.ending}</strong>{example.stem}</> : <>{example.stem}<strong>{example.ending}</strong>{example.suffix ?? ""}</>}</span><span aria-hidden="true">→</span><span>{example.sound}</span></li>)}</ul>
          <p className="weak-vowel-secret-conclusion"><RichCopy text={feature.conclusion} /></p>
        </section>
        <SecretTipCards tips={feature.tips} />
      </div> : null}
      {feature?.kind === "final_et_story" ? <div className="weak-vowel-secret-story-layout">
        <section className="weak-vowel-secret-story-card" aria-label="The quiet et spelling">
          {feature.intro.map(paragraph => <p key={paragraph}><RichCopy text={paragraph} /></p>)}
          <table className="weak-vowel-secret-comparison"><thead><tr><th scope="col">Word</th><th scope="col">Say it like this</th><th scope="col">Remember the spelling</th></tr></thead>
            <tbody>{feature.examples.map(example => <tr key={example.word}><td>{example.word}</td><td>{example.sound}</td><td>{example.spelling}</td></tr>)}</tbody></table>
          <h2>What&apos;s the secret?</h2>
          {feature.conclusion.map(paragraph => <p key={paragraph}><RichCopy text={paragraph} /></p>)}
        </section>
        <SecretTipCards tips={feature.tips} />
      </div> : null}
      {feature?.kind === "final_et_rule" ? <div className="weak-vowel-secret-story-layout">
        <section className="weak-vowel-secret-story-card" aria-label="The disguised E">
          {feature.intro.map(paragraph => <p key={paragraph}><RichCopy text={paragraph} /></p>)}
          <h2>Remember the -ET team!</h2>
          <table className="weak-vowel-secret-comparison"><thead><tr><th scope="col">Word</th><th scope="col">Sounds like</th><th scope="col">Spelt with</th></tr></thead>
            <tbody>{feature.examples.map(example => <tr key={example.word}><td>{example.word}</td><td>{example.sound}</td><td>ET</td></tr>)}</tbody></table>
          <h2>Today&apos;s Secret Rule</h2>
          {feature.rule.map(paragraph => <p key={paragraph}><RichCopy text={paragraph} /></p>)}
          <h2>Memory Motto</h2><p className="weak-vowel-secret-conclusion"><RichCopy text={feature.motto} /></p>
        </section>
      </div> : null}
      {feature?.kind === "ending_secret_rule" ? <div className="weak-vowel-secret-rule-layout">
        <section className="weak-vowel-secret-rule-card" aria-label="Today's secret rule"><span aria-hidden="true">✦</span><p><RichCopy text={feature.rule} /></p>
          <ul>{feature.clues.map((clue) => <li key={clue}><RichCopy text={clue} /></li>)}</ul>
          <p><RichCopy text={feature.conclusion} /></p><strong><RichCopy text={feature.motto} /></strong>
        </section>
        <h2 className="weak-vowel-secret-recap-heading">{feature.tips.length} detective tips to remember</h2>
        <SecretTipCards tips={feature.tips} recap />
      </div> : null}
      {page.callout ? <p className="teaching-key-idea rounded-2xl border-2 border-cyan-200 bg-cyan-100 px-5 py-4 text-center text-xl font-black text-cyan-950">{page.callout}</p> : null}
      {page.model ? (
        <div className={`mx-auto flex flex-wrap items-center justify-center gap-3 rounded-3xl border border-cyan-300/20 bg-slate-950/45 p-5 ${page.id === "base-word-intro-v1" ? "base-word-intro-model" : ""}`} aria-label={`${page.model.first} plus ${page.model.second} makes ${page.model.result}`}>
          <span className="rounded-2xl bg-cyan-100 px-4 py-3 text-xl font-black text-cyan-950">{page.model.first}</span>
          <span aria-hidden="true" className="text-2xl text-cyan-200">+</span>
          <span className="rounded-2xl bg-amber-100 px-4 py-3 text-xl font-black text-amber-950">{page.model.second}</span>
          <span aria-hidden="true" className="text-2xl text-cyan-200">→</span>
          <span className="rounded-2xl bg-emerald-100 px-4 py-3 text-xl font-black text-emerald-950">{page.model.result}</span>
        </div>
      ) : null}
      {page.examples?.length ? <ExampleGrid examples={page.examples} /> : null}
      {page.baseWordFeature?.kind === "maths_table" ? <BaseWordMathsTable columns={page.baseWordFeature.columns} rows={page.baseWordFeature.rows} label={page.baseWordFeature.label} /> : null}
      {page.baseWordFeature?.kind === "long_word_tiles" ? <BaseWordLongWordTiles word={page.baseWordFeature.word} parts={page.baseWordFeature.parts} /> : null}
      {page.sections?.map((section, index) => (
        <section key={section.heading ?? index} className={section.tone === "gold" ? "teaching-gold-clue grid gap-3 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200 p-5 text-amber-950 shadow-[0_8px_0_rgba(180,83,9,.42)]" : "grid gap-3 rounded-3xl border border-cyan-300/30 bg-slate-950/35 p-5"}>
          {section.heading ? <h2 className={section.tone === "gold" ? "text-xl font-black text-amber-950" : "text-xl font-black text-white"}>{section.heading}</h2> : null}
          {section.paragraphs.map((paragraph) => <p key={paragraph} className={section.tone === "gold" ? "leading-relaxed text-amber-950" : "leading-relaxed text-cyan-50"}>{paragraph}</p>)}
          {section.examples?.length ? <ExampleGrid examples={section.examples} /> : null}
        </section>
      ))}
    </article>
  );
}

function BaseWordMathsTable(props: { columns: readonly string[]; rows: readonly (readonly string[])[]; label?: string }) {
  return <div className="base-word-maths-panel overflow-x-auto rounded-3xl border border-cyan-200/50 bg-cyan-950/40 p-2 sm:p-4">
    <table className="w-full table-fixed border-separate border-spacing-1 text-left text-slate-950 sm:border-spacing-2" aria-label={props.label ?? "Base-word spelling maths"}>
      <thead><tr>{props.columns.map((heading) => <th key={heading} scope="col" className="break-words rounded-xl bg-cyan-200 p-1 text-xs font-black sm:p-3 sm:text-sm">{heading}</th>)}</tr></thead>
      <tbody>{props.rows.map((row) => <tr key={row[0]}>{row.map((word, index) => <td key={word} className={`break-words rounded-xl p-1 text-xs font-black sm:p-3 sm:text-lg ${index === 0 ? "bg-amber-100 text-amber-950" : "bg-white text-slate-950"}`}>{word}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

function BaseWordLongWordTiles(props: { word: string; parts: readonly { text: string; role: string }[] }) {
  const colours = ["bg-pink-100 text-pink-950", "bg-violet-100 text-violet-950", "bg-amber-100 text-amber-950", "bg-cyan-100 text-cyan-950", "bg-lime-100 text-lime-950", "bg-orange-100 text-orange-950"];
  return <section className="base-word-long-panel grid gap-5 rounded-3xl border-2 border-cyan-300 bg-cyan-950/50 p-4 text-center sm:p-6" aria-label="Build a long word from one base and five affixes">
    <p className="break-words rounded-2xl border-2 border-amber-300 bg-amber-100 px-4 py-5 text-2xl font-black text-amber-950 shadow-lg sm:text-3xl">{props.word}</p>
    <div className="flex flex-wrap items-center justify-center gap-2">{props.parts.map((part, index) => <div key={part.text} className="flex items-center gap-2">
      {index > 0 ? <span aria-hidden="true" className="text-xl font-black text-cyan-50">+</span> : null}
      <div className={`rounded-2xl border-2 border-white px-3 py-3 shadow-lg ${colours[index % colours.length]}`}>
        <span className="block text-[10px] font-black uppercase tracking-wider">{part.role}</span><strong className="block text-lg sm:text-xl">{part.text}</strong>
      </div>
    </div>)}</div>
    <p className="text-sm font-bold text-cyan-100">anti- + dis- + establish + -ment + -arian + -ism</p>
  </section>;
}

function RichCopy(props: { text: string }) {
  return <>{props.text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith("**") && part.endsWith("**")
    ? <strong key={index}>{part.slice(2, -2)}</strong> : <span key={index}>{part}</span>)}</>;
}

function SecretTipCards(props: { tips: readonly WeakVowelSecretTip[]; recap?: boolean }) {
  return <div className={`weak-vowel-secret-tip-stack${props.recap ? " is-recap" : ""}`} aria-label={`${props.tips.length} detective tips`}>
    {props.tips.map((tip, index) => <section key={tip.heading} className={`weak-vowel-secret-tip weak-vowel-secret-tip-${["pink", "purple", "blue", "pink"][index % 4]}`}>
      <h3><span>{String(index + 1).padStart(2, "0")}</span>{tip.heading}</h3>
      {tip.blocks.map((block, blockIndex) => block.kind === "paragraph"
        ? <p key={blockIndex}><RichCopy text={block.text} /></p>
        : block.kind === "examples"
          ? <ul key={blockIndex} className="weak-vowel-secret-tip-examples">{block.items.map((item) => <li key={item.text}><RichCopy text={item.text} />{item.explanation ? <span> — {item.explanation}</span> : null}</li>)}</ul>
          : block.kind === "comparison"
            ? <table key={blockIndex} className="weak-vowel-secret-comparison"><thead><tr><th scope="col">{block.columns[0]}</th><th scope="col">{block.columns[1]}</th></tr></thead><tbody>{block.rows.map(([spoken, spelling]) => <tr key={`${spoken}:${spelling}`}><td>{spoken}</td><td>{spelling}</td></tr>)}</tbody></table>
          : <p key={blockIndex}><strong>{block.heading}</strong> {block.words.join(" · ")}</p>)}
    </section>)}
  </div>;
}

function HighlightedFocusWords(props: { text: string; words: readonly string[] }) {
  const pattern = new RegExp(`(?<![A-Za-z])(?:${[...props.words].sort((a, b) => b.length - a.length).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![A-Za-z])`, "gi");
  const parts: ReactNode[] = [];
  let from = 0;
  for (const match of props.text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > from) parts.push(props.text.slice(from, index));
    parts.push(<mark key={`${index}-${match[0]}`} className="rounded-lg bg-amber-200 px-2 py-0.5 font-black text-amber-950">{match[0]}</mark>);
    from = index + match[0].length;
  }
  if (from < props.text.length) parts.push(props.text.slice(from));
  return <>{parts}</>;
}

function ExampleGrid(props: { examples: readonly TeachingPageExample[] }) {
  return <ul className="teaching-examples grid gap-3 sm:grid-cols-2" aria-label="Examples">{props.examples.map((example) => (
    <li key={`${example.text}:${example.explanation ?? ""}`} className="teaching-example rounded-2xl bg-white p-4 text-left text-slate-950" data-transformation={example.text.includes("→") ? "true" : undefined}>
      <p className="text-lg font-black">{example.text}</p>
      {example.explanation ? <p className="mt-1 text-sm font-semibold text-slate-600">{example.explanation}</p> : null}
    </li>
  ))}</ul>;
}

export function MeetWords(props: { config: TeachingPagesConfig["meetWords"]; pageNumber: number; pageCount: number; wordIndex?: number }) {
  const words = props.wordIndex === undefined ? props.config.words : [props.config.words[props.wordIndex]];
  const familyColumns = words.length === 6 && [0, 3].every(start =>
    ["base", "comparative", "superlative"].every((degree, offset) => words[start + offset].label?.startsWith(`${degree} · `)));
  const singleWord = props.wordIndex !== undefined;
  if (singleWord && props.config.homophoneStyle) {
    const word = words[0];
    return <section className="mx-auto grid w-full max-w-2xl gap-2 sm:gap-3" data-teaching-page-type="homophone-retained-cheat" data-homophone-compact-cheat>
      <header className="rounded-3xl border-2 border-indigo-300 bg-indigo-100 px-3 py-2 text-center text-indigo-950 shadow-lg sm:px-4 sm:py-3">
        <p className="text-xs font-black uppercase tracking-[.2em]">Cheat Codes to Remember · Page {props.pageNumber} of {props.pageCount}</p>
        <h1 className="mt-1 text-xl font-black sm:text-2xl">{props.config.title ?? "Today’s words"}</h1>
      </header>
      <article className="grid gap-1 rounded-3xl border-2 border-rose-300 bg-rose-100 p-3 text-center text-rose-950 shadow-lg sm:gap-2 sm:p-4">
        <h2 className="text-2xl font-black leading-tight sm:text-3xl">{word.word}</h2>
        <div className="mt-1 grid grid-cols-[minmax(0,46%)_minmax(0,54%)] items-center gap-2 sm:gap-3">
          {word.imageSrc ? <Image src={word.imageSrc} alt={word.imageAlt ?? `Visual reminder for ${word.word}`}
            width={768} height={512} className="aspect-[3/2] w-full rounded-xl border border-white/80 bg-white/80 object-cover shadow-sm" /> : <div />}
          <p className="rounded-2xl bg-white/80 p-2 text-left text-xs font-bold leading-snug sm:p-3 sm:text-sm sm:leading-relaxed">
            <span className="mb-1 block text-[10px] font-black uppercase tracking-wide sm:text-xs">Cheat code</span>{word.detail}
          </p>
        </div>
      </article>
    </section>;
  }
  const card = (word: MeetWordConfig) => <li key={word.id} className={`rounded-2xl border border-white/25 bg-white p-4 text-left text-slate-950 shadow-[0_10px_0_rgba(8,47,73,.2)] ${singleWord ? "mx-auto flex w-full max-w-2xl items-center gap-4 sm:gap-7 sm:p-6" : ""}`}>
    {word.imageSrc ? <Image src={word.imageSrc} alt={word.imageAlt ?? ""} width={320} height={220} className={singleWord ? "h-28 w-28 shrink-0 rounded-xl object-contain sm:h-40 sm:w-44" : "mx-auto mb-2 h-36 w-full rounded-xl object-contain"} /> : null}
    <div className={singleWord ? "min-w-0 flex-1" : ""}>
      {word.label ? <p className="text-xs font-black uppercase tracking-[.14em] text-cyan-700">{word.label}</p> : null}
      {word.wordPartMeanings?.length ? <div className="mt-2 flex flex-wrap items-start gap-2" aria-label={`Parts of ${word.word}`}>{word.wordParts?.map((part, index) => <span key={`${part}-${index}`} className="contents">{index > 0 ? <span aria-hidden="true" className="text-xl font-black">+</span> : null}<span className="grid gap-1 text-center"><strong className="text-2xl text-cyan-800">{part}</strong><small className="max-w-28 text-xs font-semibold text-slate-600">{word.wordPartMeanings?.[index]}</small></span></span>)}</div> : null}
      <p className="mt-1 text-2xl font-black sm:text-3xl">{word.wordParts?.length && !word.wordPartMeanings?.length ? <><span className="text-cyan-800">{word.wordParts.join(" + ")}</span><span aria-hidden="true" className="mx-2 text-slate-400">→</span></> : null}{word.highlightStart !== undefined && word.highlightLength !== undefined ? <>{word.word.slice(0, word.highlightStart)}<span className="rounded bg-amber-200 px-0.5 text-amber-950">{word.word.slice(word.highlightStart, word.highlightStart + word.highlightLength)}</span>{word.word.slice(word.highlightStart + word.highlightLength)}</> : word.word}</p>
      {word.detail ? <p className="mt-1 text-sm font-semibold text-slate-600 sm:text-base">{word.detail}</p> : null}
      {word.provenance ? <p className="mt-2 text-xs font-bold text-amber-700">{word.provenance}</p> : null}
    </div>
  </li>;
  return (
    <section className="grid gap-5 text-center" aria-labelledby="meet-the-words-title" data-teaching-page-type="meet_words">
      <header className={props.config.homophoneStyle ? "mx-auto w-full max-w-2xl rounded-3xl border-2 border-indigo-300 bg-indigo-100 p-4 text-indigo-950 shadow-lg" : ""}>
        <p className={`text-xs font-black uppercase tracking-[.2em] ${props.config.homophoneStyle ? "" : "text-cyan-200"}`}>{props.wordIndex === undefined ? "Meet the Words" : "Cheat Codes to Remember"} · Page {props.pageNumber} of {props.pageCount}</p>
        <h1 id="meet-the-words-title" className={`mt-2 text-3xl font-black md:text-4xl ${props.config.homophoneStyle ? "" : "text-white"}`}>{props.config.title ?? "Today’s words"}</h1>
        {props.config.introduction ? <p className={`mx-auto mt-3 max-w-2xl text-lg leading-8 ${props.config.homophoneStyle ? "rounded-2xl bg-white/80 p-3" : "text-cyan-50"}`}>{props.config.introduction}</p> : null}
      </header>
      {familyColumns ? <div className="grid gap-4 sm:grid-cols-2" aria-label="Lesson word families">
        {[0, 3].map(start => <section key={words[start].id} aria-label={`${words[start].word} family`}>
          <ul className="grid gap-3" aria-label={`${words[start].word}: base, comparative, superlative`}>{words.slice(start, start + 3).map(card)}</ul>
        </section>)}
      </div> : <ul className={singleWord ? "mx-auto grid w-full max-w-2xl gap-3" : "grid gap-3 sm:grid-cols-2"} aria-label="Lesson words">{words.map(card)}</ul>}
    </section>
  );
}
