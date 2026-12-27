"use client";
import { validTeachingPageCount } from "@/lib/adle/teaching-page-policy";

import Image from "next/image";
import { PluralReadingPage, type PluralReadingLayout } from "./plural-reading-page";
import { IngDoublingTeaching } from "./ing-doubling-teaching";
import { RogueVerbsTeaching } from "./rogue-verbs-teaching";
import { MorphologyReadingPage } from "./morphology-reading-page";
import { LessonFooterAction } from "./lesson-footer";
import { TeachingSoundButton } from "@/components/adle/activities/shared/teaching-sound-button";
import { HearWordButton } from "@/components/adle/activities/shared/authored-audio";
import type { TeachingSoundKey } from "@/lib/adle/teaching-sounds";
import type { SuffixChoiceCard } from "@/lib/adle/morphology/suffix-choice-cards";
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
  ruleExample?: {
    before: { text: string; focus: string };
    after: { text: string; focus: string };
    note: string;
  };
  comparison?: { columns: readonly string[]; rows: readonly (readonly string[])[] };
  afterParagraphs?: readonly string[];
  comparisonFamilies?: readonly (readonly [string, string, string])[];
  comparisonNotes?: readonly string[];
  comparisonCard?: "breaker" | "rule1" | "rule2" | "rule3";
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
  pluralReading?: PluralReadingLayout;
  rogueVerbLayout?: "time" | "rogues" | "history" | "patterns";
  edSoundExamples?: readonly {sound:"t"|"d"|"id";words:readonly {word:string;senseId:string;ipa:string}[]}[];
  ingTeaching?: boolean;
  ingDoublingLayout?: "double-v1" | "keep-v1";
  ingDropEFormula?: boolean;
  ingDropESteps?: boolean;
  ingIeToYFormula?: boolean;
  ingIeToYSteps?: boolean;
  comparisonTeachingLayout?: "overview" | "rules";
  comparisonVersionsTable?: boolean;
  morphologyLayout?: "intro" | "row" | "table" | "rules" | "worked-rule";
  calloutOpen?: boolean;
  titleSound?: TeachingSoundKey;
  sectionSounds?: Readonly<Record<string, TeachingSoundKey>>;
  suffixTeachingLayout?: "discovery" | "rules";
  centered?: boolean;
  comparisonSuffix?: string;
  comparisonSuffixes?: readonly string[];
  comparisonClueEndings?: readonly string[];
  suffixCompact?: "discovery" | "rules";
  suffixExplanationEmphasis?: readonly string[];
  suffixFitAboveFold?: boolean;
  suffixDenseIntro?: boolean;
  suffixRulesStacked?: boolean;
  suffixColouredRules?: boolean;
  suffixChoiceCards?: readonly SuffixChoiceCard[];
  suffixMeaningHeading?: string;
  suffixWise?: boolean;
  suffixExampleGroups?: Array<{ heading: string; meaning: string; examples: readonly TeachingPageExample[] }>;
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
    | { kind: "maths_table"; columns: readonly string[]; rows: readonly (readonly string[])[]; label?: string; emphasis?: readonly string[] }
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
  audioSelection?: {senseId:string;ipa:string};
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
  comparisonOverviewVersion?: 2 | 3 | 4;
  pageCountPolicy?: "four_reading_pages_v1";
  pages: readonly TeachingPageConfig[];
  homophone?: { presentation: "word_pages" | "pair_pages"; groups: HomophoneTeachingGroup[]; concept?: HomophoneConcept };
  meetWords: {
    title?: string;
    introduction?: string;
    homophoneStyle?: boolean;
    centered?: boolean;
    presentation?: "combined" | "one_word_per_page";
    words: readonly MeetWordConfig[];
  };
}

export function validateTeachingPagesConfig(config: TeachingPagesConfig): boolean {
  return validTeachingPageCount(config.pages.length, config.pageCountPolicy)
    && config.pages.every((page) => page.type === "teaching" && page.id.trim() !== "" && page.title.trim() !== "")
    && config.meetWords.words.length > 0
    && config.meetWords.words.every((word) => word.id.trim() !== "" && word.word.trim() !== "")
    && (!config.homophone || (config.homophone.groups.length > 0
      && config.homophone.groups.every(group => group.id.trim() !== "" && group.words.length >= 2
        && group.words.every(word => word.word.trim() !== "" && word.definition.trim() !== "" && word.cheatCode.trim() !== ""))));
}

export function TeachingPages(props: {
  muted?: boolean;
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
      focusRef.current?.scrollTo({ top: 0 });
      focusRef.current?.closest(".word-lab-workspace")?.scrollTo({ top: 0 });
      focusRef.current?.closest(".word-lab-task")?.scrollTo({top:0,left:0});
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
          <MeetWords config={props.config.meetWords} muted={props.muted} pageNumber={pageIndex + 1} pageCount={total} wordIndex={oneWordPerPage ? pageIndex - props.config.pages.length : undefined} />
        ) : page ? (
          <TeachingPage muted={props.muted} page={page} pageNumber={pageIndex + 1} pageCount={total} />
        ) : null}
      </div>
      <LessonFooterAction><nav className={`flex items-center justify-between ${compactHomophonePage ? "flex-nowrap gap-2" : "flex-wrap gap-3"}`} aria-label="Teaching page navigation">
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
      </nav></LessonFooterAction>
    </section>
  );
}

function TeachingPage(props: { muted?: boolean; page: TeachingPageConfig; pageNumber: number; pageCount: number }) {
  const { page } = props;
  if(page.pluralReading)return <PluralReadingPage layout={page.pluralReading} title={page.title}/>;
  if(page.edSoundExamples)return <section className="ed-sound-teaching grid gap-3 text-center">
    <h1 className="text-2xl font-black text-slate-950">{page.title}</h1>
    {page.paragraphs.map(text=><p key={text} className="text-sm text-slate-700">{text}</p>)}
    <div className="grid gap-4 md:grid-cols-3">{page.edSoundExamples.map((group,index)=><section key={group.sound} className={`rounded-2xl border border-slate-200 p-3 text-slate-950 ${['bg-amber-50','bg-violet-50','bg-emerald-50'][index]}`}>
      <p className="text-sm font-black">We read <strong>-ed</strong> · We hear</p><h2 className="my-2 text-3xl font-black">/{group.sound==='id'?'ɪd':group.sound}/</h2>
      {group.words.map(word=><div key={word.word} className="flex items-center justify-between gap-2 py-1 text-lg font-black"><span>{word.word.slice(0,-2)}<strong className="text-pink-700">ed</strong></span><HearWordButton muted={props.muted} word={word.word} selection={{senseId:word.senseId,ipa:word.ipa}} fallbackPronunciation={{word:word.word,ipa:word.ipa}} label={`Hear ${word.word}`} iconOnly/></div>)}
    </section>)}</div><p className="rounded-2xl bg-amber-50 p-4 font-bold text-slate-950">{page.callout}</p>
  </section>;
  if (page.rogueVerbLayout) return <RogueVerbsTeaching {...props} />;
  if (page.morphologyLayout) return <MorphologyReadingPage {...props} />;
  if (page.prefixShapeShifters) return <PrefixShapeShifters pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  if (page.homophoneStandardIntro) return <HomophoneStandardIntroPage title={page.title} paragraphs={page.paragraphs}
    focus={page.homophoneFocus ?? ""} focusWords={page.highlightFocusWords ?? []} category={page.callout ?? ""}
    pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  if (page.homophoneConcept) return <HomophoneConceptPage concept={page.homophoneConcept} pageNumber={props.pageNumber} pageCount={props.pageCount} />;
  const feature = page.weakVowelFeature;
  return (
    <article className={`grid gap-5 text-left ${feature ? "weak-vowel-teaching-page" : ""} ${page.id === "base-word-intro-v1" ? "base-word-intro-page" : ""}`} data-ing-teaching={page.ingTeaching || undefined} data-comparison-teaching={page.comparisonTeachingLayout} data-comparison-tables={page.comparisonVersionsTable || undefined} data-teaching-page-type="reading" data-suffix-teaching={page.suffixTeachingLayout} data-suffix-wise={page.suffixWise || undefined} data-suffix-centered={page.centered || undefined} data-suffix-compact={page.suffixCompact} data-suffix-fit-above-fold={page.suffixFitAboveFold || undefined} data-suffix-intro-paragraphs={page.suffixFitAboveFold ? page.paragraphs.length : undefined} data-suffix-dense-intro={page.suffixDenseIntro || undefined} data-suffix-stacked-rules={page.suffixRulesStacked || undefined} data-suffix-coloured-rules={page.suffixColouredRules || undefined} aria-labelledby={`teaching-page-${page.id}`}>
      <header className="text-center">
        <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">
          {page.eyebrow ?? "Learn"} · Page {props.pageNumber} of {props.pageCount}
        </p>
        {page.titleSound ? <div className="teaching-title-with-sound"><h1 id={`teaching-page-${page.id}`} className="mt-2 text-3xl font-black text-white md:text-4xl">{page.title}</h1><TeachingSoundButton sound={page.titleSound} /></div>
          : <h1 id={`teaching-page-${page.id}`} className="mt-2 text-3xl font-black text-white md:text-4xl">{page.title}</h1>}
        {page.subtitle ? <p className="weak-vowel-secret-subtitle mt-1 text-lg font-bold">{page.subtitle}</p> : null}
      </header>
      {page.paragraphs.length > 0 ? (
        <div className={`mx-auto grid max-w-3xl gap-3 text-center text-lg leading-8 text-cyan-50 ${page.id === "base-word-intro-v1" ? "base-word-intro-copy rounded-3xl border-2 border-pink-200 bg-fuchsia-950/70 p-5 sm:p-7" : ""}`}>
          {page.suffixCompact === "discovery" && !page.suffixWise ? <h2 className="font-bold">{page.suffixMeaningHeading ?? "What does -ment mean?"}</h2> : null}
          {page.paragraphs.map((paragraph, index) => <p key={paragraph}>{page.highlightFocusWords?.length && index === page.paragraphs.length - 1 ? <HighlightedFocusWords text={paragraph} words={page.highlightFocusWords} /> : <ExplanationCopy text={paragraph} emphasis={page.suffixExplanationEmphasis} />}</p>)}
        </div>
      ) : null}
      {page.ingDropEFormula ? <div className="ing-drop-e-formula-panel">
        <p className="ing-drop-e-formula" aria-label="Make: remove the final e and add ing to make making"><span>mak<del>e</del></span><span>+</span><span>ing</span><span>→</span><span>making</span></p>
        <p className="ing-drop-e-instruction">Remove the silent <strong>e</strong> before adding <strong>-ing</strong>.</p>
      </div> : null}
      {page.ingDropESteps ? <ol className="ing-drop-e-steps"><li>Identify the silent <strong>e</strong> at the end of the base word.</li><li>Remove the <strong>e</strong>.</li><li>Add the suffix <strong>-ing</strong>.</li></ol> : null}
      {page.ingIeToYFormula ? <div className="ing-drop-e-formula-panel"><p className="ing-drop-e-formula" aria-label="Tie: replace ie with y, then add ing to make tying"><span>t<del>ie</del></span><span>→</span><span>ty</span><span>+</span><span>ing</span><span>→</span><span>tying</span></p></div> : null}
      {page.ingIeToYSteps ? <ol className="ing-drop-e-steps"><li>Identify the <strong>-ie</strong> at the end of the base word.</li><li>Replace the <strong>-ie</strong> with <strong>-y</strong>.</li><li>Add the suffix <strong>-ing</strong>.</li></ol> : null}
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
      {page.suffixExampleGroups ? <div className="suffix-paired-examples grid gap-3 sm:grid-cols-2">
        {page.suffixExampleGroups.map(group => <section key={group.heading} className="grid content-start gap-2" aria-label={`${group.heading}: ${group.meaning}`}>
          <h2 className="text-center text-xl font-black">{group.heading}</h2><p className="text-center font-semibold">{group.meaning}</p>
          <SuffixExampleCards examples={group.examples} label={`${group.heading} examples`} />
        </section>)}
      </div> : null}
      {page.examples?.length ? page.suffixTeachingLayout === "discovery" ? <div className="suffix-discovery-examples grid gap-3">
        {page.suffixCompact === "discovery" ? <h2 className="text-center font-bold">Watch the word and meaning change</h2> : null}
        <SuffixExampleCards examples={page.examples} emphasis={page.suffixExplanationEmphasis} />
      </div> : <ExampleGrid examples={page.examples} /> : null}
      {page.baseWordFeature?.kind === "maths_table" ? <BaseWordMathsTable columns={page.baseWordFeature.columns} rows={page.baseWordFeature.rows} label={page.baseWordFeature.label} emphasis={page.baseWordFeature.emphasis} /> : null}
      {page.baseWordFeature?.kind === "long_word_tiles" ? <BaseWordLongWordTiles word={page.baseWordFeature.word} parts={page.baseWordFeature.parts} /> : null}
      {page.ingIeToYSteps ? <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"><h2 className="text-xl font-black">Remember</h2><p>We must change both letters, not just remove the final <strong>e</strong>.</p><ul><li>tie → <del>tiing</del> → <strong>tying</strong></li><li>lie → <del>liing</del> → <strong>lying</strong></li></ul></section> : null}
      {page.ingDoublingLayout ? <IngDoublingTeaching layout={page.ingDoublingLayout} /> : null}
      {page.sections?.map((section, index) => (
        <section key={section.heading ?? index} data-comparison-card={section.comparisonCard} data-suffix-rule={page.suffixTeachingLayout === "rules" && section.heading?.startsWith("Rule ") ? index + 1 : undefined} className={page.comparisonVersionsTable ? "comparison-table-card grid content-start gap-3 rounded-3xl border-2 p-5" : section.tone === "gold" ? "teaching-gold-clue grid gap-3 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200 p-5 text-amber-950 shadow-[0_8px_0_rgba(180,83,9,.42)]" : "grid gap-3 rounded-3xl border border-cyan-300/30 bg-slate-950/35 p-5"}>
          {section.heading ? page.sectionSounds?.[section.heading]
            ? <div className="teaching-heading-with-sound"><h2 className="text-xl font-black">{section.heading}</h2><TeachingSoundButton sound={page.sectionSounds[section.heading]} /></div>
            : <h2 className={section.tone === "gold" ? "text-xl font-black text-amber-950" : "text-xl font-black text-white"}>{section.heading}</h2> : null}
          {index === 0 && page.suffixChoiceCards ? <SuffixChoiceCards cards={page.suffixChoiceCards} /> : <>
          {section.paragraphs.map((paragraph) => <p key={paragraph} data-spelling-example={page.suffixWise ? paragraph.startsWith("Correct:") ? "correct" : paragraph.startsWith("Incorrect:") ? "incorrect" : undefined : undefined} className={section.tone === "gold" ? "leading-relaxed text-amber-950" : "leading-relaxed text-cyan-50"}><ExplanationCopy text={paragraph} emphasis={page.suffixExplanationEmphasis} /></p>)}
          {section.comparisonFamilies ? page.comparisonVersionsTable ? <ComparisonVersionsTable heading={section.heading ?? "Comparison forms"} rows={section.comparisonFamilies} notes={section.comparisonNotes} /> : <ul className="comparison-teaching-families" aria-label={`${section.heading} examples`}>
            {section.comparisonFamilies.map((forms, row) => <li key={forms.join("→")}>
              {section.comparisonNotes?.[row] ? <p className="comparison-teaching-note">{section.comparisonNotes[row]}</p> : null}
              <p className="comparison-teaching-family">{forms.map((form, degree) => <span key={degree} className="comparison-teaching-form-with-arrow">
                {degree ? <span aria-hidden="true" className="comparison-teaching-arrow">→</span> : null}
                <strong data-comparison-degree={degree}>{form}</strong>
              </span>)}</p>
            </li>)}
          </ul> : null}
          {section.examples?.length ? <ExampleGrid examples={section.examples} /> : null}
          {section.comparison ? <table className="w-full text-left" aria-label={section.heading}>
            <thead><tr>{section.comparison.columns.map(column => <th key={column} scope="col" className="p-2">{column}</th>)}</tr></thead>
            <tbody>{section.comparison.rows.map(([base, word, detail]) => {
              let common = 0;
              while (common < base.length && base[common] === word[common]) common++;
              const suffix = page.comparisonSuffix ?? page.comparisonSuffixes?.find(suffix => word.endsWith(suffix));
              if (suffix && word.endsWith(suffix)) common = word.length - suffix.length;
              const clueEnding = section.comparison?.columns[0] === "Word family clue"
                ? page.comparisonClueEndings?.find(ending => base.endsWith(ending)) : undefined;
              const clueIndex = clueEnding ? base.length - clueEnding.length : -1;
              const detailSuffix = section.comparison?.columns[2] === "-less" && page.comparisonSuffixes?.find(suffix => detail?.endsWith(suffix));
              return <tr key={word}><td className="p-2">{clueIndex >= 0 ? <>{base.slice(0, clueIndex)}<strong>{base[clueIndex]}</strong>{base.slice(clueIndex + 1)}</> : base}</td><td className="p-2">{word.slice(0, common)}<strong>{word.slice(common)}</strong></td>{detail !== undefined ? <td className="p-2">{detailSuffix ? <>{detail.slice(0, -detailSuffix.length)}<strong>{detailSuffix}</strong></> : detail}</td> : null}</tr>;
            })}</tbody>
          </table> : null}
          </>}
          {section.afterParagraphs?.map(paragraph => <p key={paragraph}><ExplanationCopy text={paragraph} emphasis={page.suffixExplanationEmphasis} /></p>)}
        </section>
      ))}
    </article>
  );
}

function ComparisonVersionsTable({heading,rows,notes}:{heading:string;rows:NonNullable<TeachingPageSection["comparisonFamilies"]>;notes?:readonly string[]}) {
  return <div className="comparison-versions-table-wrap"><table className="comparison-versions-table" aria-label={`${heading} examples`}>
    <thead><tr>{notes ? <th scope="col">Spelling change</th> : null}<th scope="col">Base word</th><th scope="col">Comparative</th><th scope="col">Superlative</th></tr></thead>
    <tbody>{rows.map(([base,comparative,superlative],index)=><tr key={base}>
      {notes ? <td className="comparison-rule-note">{notes[index]}</td> : null}
      <th scope="row">{base}</th><td data-comparison-degree="1">{comparative}</td><td data-comparison-degree="2">{superlative}</td>
    </tr>)}</tbody>
  </table></div>;
}

function SuffixChoiceCards({ cards }: { cards: readonly SuffixChoiceCard[] }) {
  return <div className="suffix-choice-cards" aria-label="Choose an agent suffix">
    {cards.map(card => <div key={card.ending} className="suffix-choice-card" data-suffix-ending={card.ending}>
      <div className="suffix-choice-label">{card.ending === "er"
        ? <span className="suffix-popular-badge"><span aria-hidden="true">★ </span>{card.label}</span>
        : card.label}</div>
      <h3>{card.title}</h3>
      <p className="suffix-choice-explanation">{card.explanation}</p>
      <div className="suffix-choice-transformations">
        {card.examples.map(({ base, word }) => <p key={word} className="suffix-choice-transformation">
          <span>{base}</span><span aria-label="becomes">→</span>
          <span>{word.slice(0, -card.ending.length)}<strong>{card.ending}</strong></span>
        </p>)}
      </div>
    </div>)}
  </div>;
}

function BaseWordMathsTable(props: { columns: readonly string[]; rows: readonly (readonly string[])[]; label?: string; emphasis?: readonly string[] }) {
  return <div className="base-word-maths-panel overflow-x-auto rounded-3xl border border-cyan-200/50 bg-cyan-950/40 p-2 sm:p-4">
    <table className="w-full table-fixed border-separate border-spacing-1 text-left text-slate-950 sm:border-spacing-2" aria-label={props.label ?? "Base-word spelling maths"}>
      <thead><tr>{props.columns.map((heading) => <th key={heading} scope="col" className="break-words rounded-xl bg-cyan-200 p-1 text-xs font-black sm:p-3 sm:text-sm">{heading}</th>)}</tr></thead>
      <tbody>{props.rows.map((row) => <tr key={row[0]}>{row.map((word, index) => <td key={word} className={`break-words rounded-xl p-1 text-xs font-black sm:p-3 sm:text-lg ${index === 0 ? "bg-amber-100 text-amber-950" : "bg-white text-slate-950"}`}><ExplanationCopy text={word} emphasis={props.emphasis}/></td>)}</tr>)}</tbody>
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

function ExplanationCopy({ text, emphasis }: { text: string; emphasis?: readonly string[] }) {
  if (!emphasis?.length) return <>{text}</>;
  const escape = String.fromCharCode(92);
  const phrases = emphasis.map(phrase => [...phrase].map(character => character === escape || "^$.*+?()[]{}|".includes(character) ? escape + character : character).join(""));
  return <>{text.split(new RegExp(`(${phrases.join("|")})`, "giu")).map((part, index) =>
    emphasis.some(phrase => phrase.toLowerCase() === part.toLowerCase()) ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>)}</>;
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

function SuffixExampleCards(props: { examples: readonly TeachingPageExample[]; label?: string; emphasis?: readonly string[] }) {
  return <ul className="suffix-example-cards grid gap-3" aria-label={props.label ?? "Examples"}>{props.examples.map(example => {
    const sum = example.text.match(/^(.*?) \+ (.*?) → (.*?)$/);
    const chain = example.text.match(/^(.*?) → (.*?) → (.*?)$/);
    return <li key={example.text} className="suffix-example-card grid gap-3 rounded-2xl p-5">
      <p className="flex flex-wrap items-center gap-3 text-xl font-black">{sum ? <>
        <span className="suffix-base-tile rounded-xl px-3 py-2">{sum[1]}</span><span>+</span>
        <span className="suffix-affix-tile rounded-xl px-3 py-2">{sum[2]}</span><span aria-hidden="true">→</span><span>{sum[3]}</span>
      </> : chain ? chain.slice(1).map((word, index) => <span key={index} className="contents">
        {index > 0 ? <span aria-hidden="true">→</span> : null}
        <span className="grid gap-1 text-center"><span className="text-[.65rem] font-bold uppercase tracking-wide">{["Base word", "Adjective", "Adverb"][index]}</span>
          <span className={index === 0 ? "suffix-base-tile rounded-xl px-2 py-1" : index === 1 ? "suffix-affix-tile rounded-xl px-2 py-1" : "px-1 py-1"}>{word}</span></span>
      </span>) : example.text}</p>
      {example.explanation ? <p><ExplanationCopy text={example.explanation} emphasis={props.emphasis} /></p> : null}
    </li>;
  })}</ul>;
}

function ExampleGrid(props: { examples: readonly TeachingPageExample[] }) {
  return <ul className="teaching-examples grid gap-3 sm:grid-cols-2" aria-label="Examples">{props.examples.map((example) => (
    <li key={`${example.text}:${example.explanation ?? ""}`} className="teaching-example rounded-2xl bg-white p-4 text-left text-slate-950" data-transformation={example.text.includes("→") ? "true" : undefined}>
      <p className="text-lg font-black">{example.text}</p>
      {example.explanation ? <p className="mt-1 text-sm font-semibold text-slate-600">{example.explanation}</p> : null}
    </li>
  ))}</ul>;
}

export function MeetWords(props: { config: TeachingPagesConfig["meetWords"]; pageNumber: number; pageCount: number; wordIndex?: number; muted?:boolean }) {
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
  const card = (word: MeetWordConfig) => <li key={word.id} className={`meet-word-card rounded-2xl border border-white/25 bg-white p-4 text-center text-slate-950 ${singleWord ? "mx-auto flex w-full max-w-2xl items-center gap-4 sm:gap-7 sm:p-6" : ""}`}>
    {word.imageSrc ? <Image src={word.imageSrc} alt={word.imageAlt ?? ""} width={320} height={220} className={singleWord ? "h-28 w-28 shrink-0 rounded-xl object-contain sm:h-40 sm:w-44" : "mx-auto mb-2 h-36 w-full rounded-xl object-contain"} /> : null}
    <div className={`meet-word-content ${singleWord ? "min-w-0 flex-1" : ""}`}>
      {word.label ? <div className="meet-word-origin" data-word-audio-placement={word.audioSelection ? "base-label" : undefined}><p>{word.label}</p>{word.audioSelection ? <HearWordButton word={word.word} selection={word.audioSelection} muted={props.muted} iconOnly /> : null}</div> : null}
      <h2 className="meet-word-title">{word.highlightStart !== undefined && word.highlightLength !== undefined ? <>{word.word.slice(0, word.highlightStart)}<span className="rounded bg-amber-200 px-0.5 text-amber-950">{word.word.slice(word.highlightStart, word.highlightStart + word.highlightLength)}</span>{word.word.slice(word.highlightStart + word.highlightLength)}</> : word.word}</h2>
      {word.detail ? <p className="meet-word-definition">{word.detail}</p> : null}
      {word.wordParts?.length && word.wordPartMeanings?.length ? <div className="meet-word-parts-wrap">
        <table className="meet-word-parts" aria-label={`Word parts and meanings for ${word.word}`}>
          <thead><tr><th scope="col">Word part</th><th scope="col">Meaning</th></tr></thead>
          <tbody>{word.wordParts.map((part, index) => <tr key={`${part}-${index}`}>
            <th scope="row">{part}</th><td>{word.wordPartMeanings?.[index]}</td>
          </tr>)}</tbody>
        </table>
      </div> : word.wordParts?.length ? <p className="meet-word-parts-summary" aria-label={`Parts of ${word.word}`}>{word.wordParts.join(" + ")}</p> : null}
      {word.audioSelection && !word.label ? <HearWordButton word={word.word} selection={word.audioSelection} muted={props.muted} /> : null}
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
