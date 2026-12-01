import { greekRootComponent, greekRootTreeParts } from './greek-root-ancestry';
import type { GreekRootReviewContent } from "@/components/adle/morphology/greek-root-review-content";
import { reviewPresentation, PHASES, TITLES, CUES } from "@/components/adle/morphology/greek-root-review-presentation";
import { greekForgeBank } from "@/lib/adle/morphology/greek-activity-progress";
import type { LatinRootPartRole } from "@/lib/adle/morphology/latin-root-morphology";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { LESSON_REFLECTION_MAX_RESPONSE_LENGTH } from "@/lib/adle/lesson-reflection";
import type { GreekRootCanonicalLessonV1 } from "@/lib/adle/morphology/greek-root-canonical";

// Preserve exact pilot choices. Additional reviewed words use deterministic spelling distractors.
// Release approval references remain external governed publication facts.
export const GREEK_PILOT_OPTIONS = {
  "biology": [
    {
      "id": "biology-spelling-1",
      "text": "biology"
    },
    {
      "id": "biology-spelling-2",
      "text": "biollogy"
    },
    {
      "id": "biology-spelling-3",
      "text": "biologgy"
    }
  ],
  "biography": [
    {
      "id": "biography-spelling-1",
      "text": "bioggraphy"
    },
    {
      "id": "biography-spelling-2",
      "text": "biography"
    },
    {
      "id": "biography-spelling-3",
      "text": "biographhy"
    }
  ],
  "geography": [
    {
      "id": "geography-spelling-1",
      "text": "geoggraphy"
    },
    {
      "id": "geography-spelling-2",
      "text": "geographhy"
    },
    {
      "id": "geography-spelling-3",
      "text": "geography"
    }
  ],
  "geology": [
    {
      "id": "geology-spelling-1",
      "text": "geology"
    },
    {
      "id": "geology-spelling-2",
      "text": "geollogy"
    },
    {
      "id": "geology-spelling-3",
      "text": "geologgy"
    }
  ],
  "geothermal": [
    {
      "id": "geothermal-spelling-1",
      "text": "geotthermal"
    },
    {
      "id": "geothermal-spelling-2",
      "text": "geothermal"
    },
    {
      "id": "geothermal-spelling-3",
      "text": "geothermmal"
    }
  ]
} as const;
export const GREEK_MEDIA_SHA256 = {
  "/adle/greek-roots/forge-selected-single.mp3": "1b3744b008fecfccbf54d90b0d34e50c6f4ba14104ca7c946f64bc2fb428bd01",
  "/adle/greek-roots/adie-gold-laurel.svg": "ac77952b55ae41db08fdf2cea8fa36fe0b65e119371e828ddfcbe6ef04a34c3a",
  "/adle/greek-roots/temple.svg": "35c4289f76fa52f3e1394e06847bb7816ee74b568e14ab9750eda9632297b970",
  "/adle/greek-roots/apollo-meadow.svg": "854e371319ba89ef6fcc4488e20d859fdad5d8f81f3b2e7688d83ff9e6cdf7aa",
  "/adle/greek-roots/hephaestus-forge.svg": "3e94b68ede1e31f15b29ecc56633e87f5ce04fdf7c2ca8c4cb90cde5cf99af33",
  "/adle/greek-roots/athena-olive-grove.svg": "6df6ce1fb8e53237e572ed8a135c7f36cb3587296a318bfcb0fb09e8e479d767"
} as const;
export const GREEK_DEVICE_AUDIO_POLICY = { version: "greek_device_en_gb_v1", language: "en-GB", provider: "device_speech_synthesis", dictationRate: 0.7, requireStart: true, requireEnd: true, requireBritishVoice: true, startTimeoutMs: 15000, endTimeoutMs: 90000, failureBlocksCheck: true, muteBlocksCheck: true, paidProvider: false } as const;
export function greekSpellingOptions(spelling: string) {
  const pilot=GREEK_PILOT_OPTIONS[spelling as keyof typeof GREEK_PILOT_OPTIONS];
  if(pilot)return pilot.map(o=>({...o}));
  const texts=[spelling,spelling[0]+spelling,spelling+spelling.at(-1)];
  if(new Set(texts).size!==3)throw Error('greek_spelling_options_unavailable');
  return texts.map((text,i)=>({id:`${spelling}-spelling-${i+1}`,text}));
}
export function canonicalGreekPresentation(lesson: Pick<GreekRootCanonicalLessonV1, "facts" | "roster" | "contentVersion">): GreekRootReviewContent {
  return { id: lesson.contentVersion, families: lesson.facts.families.map(f => ({ id: f.familyKey, root: f.root, meaning: f.meaning })),
    words: lesson.facts.words.map(w => ({ id: w.canonicalWordId, word: w.spelling, definition: w.definition, sentence: w.sentence, familyId: lesson.roster.find(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId)!.familyKey, wordSum: w.wordSum,
      parts: structuredClone(w.parts), ...(w.rootAncestry?{treeParts:greekRootTreeParts(w,lesson.roster.find(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId)!.componentPartId)}:{}), targetFamilyComponent: { partId: lesson.roster.find(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId)!.componentPartId, displayRange: structuredClone(greekRootComponent(w,lesson.roster.find(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId)!.componentPartId).displayRange) },
      apollo: { options: greekSpellingOptions(w.spelling) } })) };
}
export function greekTeachingAuthority(lesson: Pick<GreekRootCanonicalLessonV1, "facts" | "roster" | "contentVersion">) {
  const content = canonicalGreekPresentation(lesson), parts = content.words.flatMap(w => w.parts.map(p => ({ text: p.surfaceText, role: p.kind as LatinRootPartRole, gloss: p.gloss })));
  return { version: "greek_root_teaching_v1", phases: [...PHASES], titles: [...TITLES], cues: [...CUES], oracle: reviewPresentation(content).TEACHING,
    reflectionPrompt: "What helped you spell these Greek-root words?", reflectionMaxLength: LESSON_REFLECTION_MAX_RESPONSE_LENGTH,
    archery: { untimed: true, choices: content.words.map(w => ({ canonicalWordId: w.id, options: w.apollo.options.map(o => ({ id: o.id!, text: o.text })), correctChoiceId: w.apollo.options.find(o => o.text === w.word)!.id! })), correctFeedbackMs: 1800, wrongFeedbackMs: 3500 },
    forge: { banks: content.words.map(w => ({ canonicalWordId: w.id, expectedIds: w.parts.map(p => p.id), bank: greekForgeBank(w.parts.map(p => ({ id: p.id, text: p.surfaceText, role: p.kind as LatinRootPartRole, gloss: p.gloss })), parts) })), recording: "/adle/greek-roots/forge-selected-single.mp3", advanceMs: 1500, waitForAudioEnd: false },
    audio: { ...GREEK_DEVICE_AUDIO_POLICY }, utterances: lesson.facts.words.map(w => ({ canonicalWordId: w.canonicalWordId, sentence: w.sentence, targetTokenIndex: w.targetTokenIndex, utteranceSha256: fingerprintSnapshotValue({ text: w.sentence, language: "en-GB", rate: 0.7 }) })), media: { ...GREEK_MEDIA_SHA256 } };
}
