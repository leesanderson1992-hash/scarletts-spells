"use client";
import { useEffect, useRef } from "react";
import type { MorphologyLessonPayloadV1 } from "@/lib/adle/morphology/payload";
import type { GreekForgeProgress } from "@/lib/adle/morphology/greek-activity-progress";
import { meaningForgeBank, meaningForgeWord } from "@/lib/adle/morphology/meaning-forge";
import { GreekRootForge } from "./greek-root-forge";
import "./greek-root-preview.css";
import styles from "./meaning-forge-discovery.module.css";

/** Adapter over the shared Forge mechanics; no independent scoring or evidence. */
export function MeaningForgeDiscovery(props: {
  payload: MorphologyLessonPayloadV1; index: number; muted: boolean;
  progress?: Record<string, GreekForgeProgress>;
  onProgress: (wordId: string, progress: GreekForgeProgress) => void;
  onNext: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.closest(".word-lab-workspace")?.scrollTo({ top: 0 }); }, [props.index]);
  const word = props.payload.words.lesson[props.index];
  const target = word && meaningForgeWord(word);
  if (!target) return <p role="alert">This word needs reviewed parts and a meaning connection before it can enter the Forge.</p>;
  return <section className={styles.meaningForge} ref={ref} aria-label="Forge the meaning">
    <p className={styles.wordCount}>Word {props.index + 1} of {props.payload.words.lesson.length}</p>
    <h2>The Forge</h2>
    <div className={styles.introduction} aria-label="The Forge introduction">Welcome to The Forge, your job is to select the parts and forge them together trying to piece together the meanings. Some are really tricky, but, let’s give it a go!</div>
    <GreekRootForge key={word.canonicalWordId} word={target} words={props.payload.words.lesson.flatMap(entry => {
      const model = meaningForgeWord(entry); return model ? [model] : [];
    })} frozenBank={meaningForgeBank(word, props.payload.words.lesson)} muted={props.muted}
      presentation="prefix" autoAdvance={false} meaningConnection={word.partsMeaning!.explanation}
      continueLabel={props.index < props.payload.words.lesson.length - 1 ? "Forge the next word" : "Continue to Split"}
      initialProgress={props.progress?.[word.canonicalWordId]}
      onProgress={progress => props.onProgress(word.canonicalWordId, progress)} onNext={props.onNext} />
  </section>;
}
