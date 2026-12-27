"use client";
import { LessonFooterAction } from "@/components/adle/first-impression/lesson-footer";

import { useLayoutEffect, useId, useRef, type ReactNode } from "react";
import { DiffReveal } from "./shared/diff-reveal";

import {
  LESSON_REFLECTION_MAX_RESPONSE_LENGTH,
  type LessonReflectionContextRecap,
  type NormalizedLessonReflectionMistake,
  type NormalizedLessonReflectionSentenceComparison,
} from "@/lib/adle/lesson-reflection";

export interface LessonReflectionSpecialistRecap {
  id: string;
  heading: string;
  content: ReactNode;
  position?: "before_mistakes" | "after_response";
}

export interface LessonReflectionProps {
  /** A paged review uses the same feedback before its separate response page. */
  reviewOnly?: boolean;
  mistakes: readonly NormalizedLessonReflectionMistake[];
  prompt: string;
  responseHelpText?: string | null;
  responsePlaceholder?: string;
  response: string;
  onResponseChange: (value: string) => void;
  onComplete?: () => void;
  completionType?: "button" | "submit";
  completionLabel?: string;
  completionForm?: string;
  pendingLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  successMessage?: string;
  contextRecap?: LessonReflectionContextRecap;
  contextEyebrow?: string;
  sentenceComparisons?: readonly NormalizedLessonReflectionSentenceComparison[];
  specialistRecaps?: readonly LessonReflectionSpecialistRecap[];
  showMistakeSection?: boolean;
  highlightDifferences?: boolean;
  appearance?: "weak-vowel-neon";
}

function SpecialistRecaps(props: {
  recaps: readonly LessonReflectionSpecialistRecap[];
  position: NonNullable<LessonReflectionSpecialistRecap["position"]>;
}) {
  return props.recaps
    .filter((recap) => (recap.position ?? "before_mistakes") === props.position)
    .map((recap) => (
      <section key={recap.id} className="grid gap-4" aria-labelledby={`lesson-reflection-recap-${recap.id}`}>
        <h2 id={`lesson-reflection-recap-${recap.id}`} className="text-center text-2xl font-black text-white">
          {recap.heading}
        </h2>
        {recap.content}
      </section>
    ));
}

export function LessonReflection(props: LessonReflectionProps) {
  const reflectionRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (props.autoFocus === true) return;
    const reflection = reflectionRef.current;
    reflection?.focus({ preventScroll: true });
    reflection?.querySelector(".lesson-reflection-content")?.scrollTo({ top: 0, left: 0, behavior: "instant" });
    reflection?.closest(".word-lab-task")?.scrollTo({ top: 0, left: 0, behavior: "instant" });
    reflection?.closest(".word-lab-workspace")?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [props.autoFocus]);
  const instanceId = useId();
  const titleId = `${instanceId}-title`;
  const responseId = `${instanceId}-response`;
  const responseHelpId = `${instanceId}-response-help`;
  const statusId = `${instanceId}-response-status`;
  const responseReady = props.response.trim().length > 0;
  const responseHelpText = props.responseHelpText === null ? null : props.responseHelpText ?? `Write about what you learned${props.mistakes.length ? " or what you will remember next time" : "."}`;
  const recaps = props.specialistRecaps ?? [];
  return (
    <div ref={reflectionRef} tabIndex={-1} className="grid gap-5 text-cyan-50" data-lesson-reflection="canonical" data-reflection-appearance={props.appearance}>
      <div className="lesson-reflection-content grid gap-5">
      <SpecialistRecaps recaps={recaps} position="before_mistakes" />
      {props.showMistakeSection !== false ? <section className="reflection-panel reflection-panel-pink rounded-3xl border border-cyan-300/40 bg-slate-950/45 p-5" aria-labelledby={titleId}>
        <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">Look back</p>
        <h2 id={titleId} className="mt-2 text-3xl font-black text-white">{props.appearance === "weak-vowel-neon" ? "Spellings to revisit" : "What went wrong"}</h2>
        {props.mistakes.length ? (
          <>
            <p className="mt-2 text-cyan-100">Let&apos;s look at the spellings that need another careful check.</p>
            <div className="mt-4 grid gap-3">
              {props.mistakes.map((mistake) => (
                <article key={mistake.id} className="reflection-review-card rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-slate-950" aria-label={`Compare your spelling of ${mistake.correctSpelling}`}>
                  {mistake.activityLabel ? <p className="text-xs font-bold">{mistake.activityLabel}</p> : null}
                  <h3 className="text-xl font-black">{mistake.correctSpelling}</h3>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="reflection-review-attempt rounded-xl bg-white/80 p-3">
                      <dt className="text-xs font-black uppercase tracking-wide text-amber-900">{mistake.kind === "omission" ? "Missing word" : "You wrote"}</dt>
                      <dd className="mt-1 break-words text-lg font-bold">{mistake.kind === "omission" ? "Not included in your sentence" : mistake.attempt || "nothing yet"}</dd>
                    </div>
                    <div className="reflection-review-answer rounded-xl bg-emerald-100 p-3">
                      <dt className="text-xs font-black uppercase tracking-wide text-emerald-900">{mistake.kind === "omission" ? "Word to include" : "Correct spelling"}</dt>
                      <dd className="mt-1 break-words text-lg font-black text-emerald-950">{mistake.correctSpelling}</dd>
                    </div>
                  </dl>
                  {props.highlightDifferences && mistake.kind !== "omission" ? <div className="mt-3"><DiffReveal attempt={mistake.attempt} expected={mistake.correctSpelling} /></div> : null}
                  {mistake.sentenceComparison ? (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-white/70 p-3 text-sm">
                      <p><span className="font-black">You wrote the sentence:</span> “{mistake.sentenceComparison.attempt || "nothing yet"}”</p>
                      <p className="mt-2"><span className="font-black">Correct sentence:</span> “{mistake.sentenceComparison.correct}”</p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </>
        ) : (
          <p className="reflection-review-success mt-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 font-semibold text-emerald-950" role="status">
            {props.successMessage ?? "You checked each spelling carefully. Use your reflection to explain what helped you."}
          </p>
        )}
      </section> : null}

      {props.sentenceComparisons?.length ? (
        <section className="reflection-panel reflection-panel-blue rounded-3xl border border-cyan-300/40 bg-slate-950/45 p-5" aria-labelledby={`${instanceId}-sentence-comparison-heading`} data-reflection-sentence-comparisons="feedback-only">
          <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">Sentence check</p>
          <h2 id={`${instanceId}-sentence-comparison-heading`} className="mt-2 text-xl font-black text-white">Notice the whole sentence</h2>
          <p className="mt-2 text-cyan-100">This helps you notice capitals and punctuation. It does not change your spelling result.</p>
          <div className="mt-4 grid gap-3">
            {props.sentenceComparisons.map((comparison) => (
              <article key={comparison.id} className="reflection-sentence-card rounded-2xl border border-cyan-200/50 bg-white/10 p-4">
                {props.highlightDifferences ? <DiffReveal attempt={comparison.attempt} expected={comparison.correct} mode="sentence" /> : <><p><span className="font-black text-white">Your sentence:</span> “{comparison.attempt || "nothing yet"}”</p>
                <p className="mt-2"><span className="font-black text-white">Correct sentence:</span> “{comparison.correct}”</p></>}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {props.contextRecap?.items.length ? (
        <section className="reflection-panel reflection-panel-purple rounded-3xl border border-cyan-300/40 bg-slate-950/45 p-5" aria-labelledby={`${instanceId}-context-heading`} data-reflection-context-recap="recap-only">
          <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-200">{props.contextEyebrow ?? "Sentence recap"}</p>
          <h2 id={`${instanceId}-context-heading`} className="mt-2 text-xl font-black text-white">{props.contextRecap.heading}</h2>
          {props.contextRecap.introduction ? <p className="mt-2 text-cyan-100">{props.contextRecap.introduction}</p> : null}
          <ul className="mt-3 grid gap-2">
            {props.contextRecap.items.map((item) => <li key={item.id} className="reflection-guided-item rounded-xl bg-white/10 p-3 font-semibold text-cyan-50">{item.text}</li>)}
          </ul>
          {props.contextRecap.overflowText ? <p className="mt-2 text-sm font-semibold text-cyan-100">{props.contextRecap.overflowText}</p> : null}
        </section>
      ) : null}

      {!props.reviewOnly && <label htmlFor={responseId} className="reflection-panel reflection-panel-blue grid gap-2 rounded-3xl border border-cyan-300/40 bg-slate-950/45 p-5 text-lg font-black text-white">
        {props.prompt}
        {responseHelpText ? <span id={responseHelpId} className="text-sm font-semibold text-cyan-100">{responseHelpText}</span> : null}
        <textarea
          id={responseId}
          required
          maxLength={LESSON_REFLECTION_MAX_RESPONSE_LENGTH}
          autoFocus={props.autoFocus === true}
          value={props.response}
          disabled={props.disabled || props.pending}
          onChange={(event) => props.onResponseChange(event.target.value)}
          aria-describedby={responseHelpText ? `${responseHelpId} ${statusId}` : statusId}
          placeholder={props.responsePlaceholder ?? "I learned that..."}
          className="min-h-32 w-full rounded-2xl border-4 border-cyan-300 bg-white p-4 text-lg font-semibold text-slate-950 placeholder:text-slate-500 shadow-inner outline-none focus:border-amber-300 focus:ring-4 focus:ring-amber-200 disabled:opacity-70"
        />
        <span id={statusId} className="text-right text-xs font-semibold text-cyan-100" aria-live="polite">
          {props.response.length} of {LESSON_REFLECTION_MAX_RESPONSE_LENGTH} characters{responseReady ? "" : " · Write one thing to finish"}
        </span>
      </label>}

      <SpecialistRecaps recaps={recaps} position="after_response" />
      </div>
      <LessonFooterAction><button
        type={props.completionType ?? "button"}
        form={props.completionForm}
        disabled={props.disabled || props.pending || (!props.reviewOnly && !responseReady)}
        onClick={props.onComplete}
        aria-describedby={props.reviewOnly ? undefined : statusId}
        className="min-h-12 rounded-full bg-cyan-300 px-6 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {props.pending ? props.pendingLabel ?? "Saving your Word Lab…" : props.completionLabel ?? "Finish Word Lab"}
      </button></LessonFooterAction>
    </div>
  );
}
