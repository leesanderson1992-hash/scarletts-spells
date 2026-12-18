import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { britishPronunciationSample, hasBritishPronunciationSample, britishRecordingPronunciation, pronunciationAudioKey } from "./pronunciation-playback";
import type { DictionarySenseSet } from "./senses";

export type BritishRecordingKind = "word" | "sentence";
export type BritishRecording = { src: string; sha256: string; source: "dictionary" | "schwa_route" };

/** A pronunciation reference is not an approved recording. Only resolve it for
 * a single approved pronunciation; a spelling alone cannot select a sense. */
export type BritishAudioSelection = { senseId: string; ipa: string };
export async function britishPronunciationReferenceForText(input: { client: SupabaseClient; text: string; selection?: BritishAudioSelection }) {
  if (!hasBritishPronunciationSample(input.text)) return null;
  const words = await input.client.from("canonical_teaching_dictionary_words").select("id")
    .eq("normalised_word", input.text.trim().toLowerCase()).eq("row_status", "active")
    .eq("review_status", "approved_for_first_exposure").eq("dialect_code", "en-GB").limit(2);
  if (words.error || words.data.length !== 1) return null;
  const reviewed = await input.client.from("teaching_dictionary_reviewed_sense_sets").select("sense_set")
    .eq("canonical_word_id", words.data[0].id).maybeSingle();
  if (reviewed.error || !reviewed.data) return null;
  const set = reviewed.data.sense_set as DictionarySenseSet;
  if (input.selection) {
    const sense = set.senses.find(row => row.id === input.selection!.senseId);
    const pronunciation = set.pronunciations.find(row => row.id === sense?.pronunciationId);
    if (!pronunciation || pronunciationAudioKey(pronunciation.ipa, pronunciation.spokenSyllableCount) !==
        pronunciationAudioKey(input.selection.ipa, pronunciation.spokenSyllableCount)) return null;
    return britishPronunciationSample(input.text, pronunciation.ipa, pronunciation.spokenSyllableCount);
  }
  const used = new Set(set.senses.map(sense => sense.pronunciationId).filter(Boolean));
  const ipas = [...new Set(set.pronunciations.filter(row => used.has(row.id)).map(row => row.ipa))];
  return ipas.length === 1 ? britishPronunciationSample(input.text, ipas[0]) : null;
}

/** A changed word or sentence cannot silently inherit approval for old audio. */
export async function approvedBritishRecording(input: {
  client: SupabaseClient; wordId: string; kind: BritishRecordingKind; text: string;
}): Promise<BritishRecording | null> {
  const { client, wordId, kind, text } = input;
  const global = await client.from("teaching_dictionary_british_recording_versions")
    .select("recording_src,sha256").eq("canonical_word_id", wordId).eq("kind", kind)
    .eq("spoken_text", text).order("approved_at", { ascending: false })
    .order("id", { ascending: false }).limit(1).maybeSingle();
  if (global.error) throw new Error("DICTIONARY_RECORDING_READ_FAILED");
  if (global.data) {
    const recordedIpa = kind === "word" ? britishRecordingPronunciation(global.data.recording_src) : undefined;
    if (recordedIpa) {
      const reviewed = await client.from("teaching_dictionary_reviewed_sense_sets").select("sense_set")
        .eq("canonical_word_id", wordId).maybeSingle();
      if (reviewed.error) throw new Error("DICTIONARY_RECORDING_PRONUNCIATION_READ_FAILED");
      const set = reviewed.data?.sense_set as DictionarySenseSet | undefined;
      if (set) {
        const used = new Set(set.senses.map(sense => sense.pronunciationId).filter(Boolean));
        const ipas = [...new Set(set.pronunciations.filter(row => used.has(row.id)).map(row => row.ipa))];
        if (ipas.length !== 1 || !britishPronunciationSample(text, ipas[0]) ||
          britishPronunciationSample(text, ipas[0])?.src !== global.data.recording_src) return null;
      } else {
        const metadata = await client.from("canonical_teaching_dictionary_word_metadata").select("phoneme_hint")
          .eq("canonical_word_id", wordId).eq("row_status", "active").eq("review_status", "approved_for_first_exposure")
          .order("created_at", {ascending:false}).limit(1).maybeSingle();
        if (metadata.error) throw new Error("DICTIONARY_RECORDING_PRONUNCIATION_READ_FAILED");
        if (britishPronunciationSample(text, metadata.data?.phoneme_hint ?? "")?.src !== global.data.recording_src) return null;
      }
    }
    return { src: global.data.recording_src, sha256: global.data.sha256, source: "dictionary" };
  }

  // Existing Schwa clips were reviewed for a particular route. Reuse one only
  // when its dictionary fingerprint is current and all matching route clips
  // agree. A route using device voice does not become a British clip here.
  const fingerprint = await client.rpc("teaching_dictionary_route_dictionary_fingerprint", { p_word: wordId });
  if (fingerprint.error || typeof fingerprint.data !== "string") return null;
  const publications = await client.from("adle_weak_vowel_content_publications")
    .select("content_version_id,micro_skill_key,published_at,dictionary_fingerprint")
    .eq("canonical_word_id", wordId).eq("dictionary_fingerprint", fingerprint.data)
    .order("published_at", { ascending: false }).order("content_version_id", { ascending: false }).limit(100);
  if (publications.error) throw new Error("DICTIONARY_SCHWA_RECORDING_READ_FAILED");
  const keys = [...new Set(publications.data.map(row => row.micro_skill_key))];
  if (!keys.length) return null;
  const skills = await client.from("micro_skill_catalog").select("micro_skill_key")
    .in("micro_skill_key", keys).eq("is_active", true).eq("is_assignable", true);
  if (skills.error) throw new Error("DICTIONARY_SCHWA_SKILL_READ_FAILED");
  const activeKeys = new Set(skills.data.map(row => row.micro_skill_key));
  const latest = new Map<string, string>();
  for (const row of publications.data) if (activeKeys.has(row.micro_skill_key) && !latest.has(row.micro_skill_key))
    latest.set(row.micro_skill_key, row.content_version_id);
  if (!latest.size) return null;
  const versions = await client.from("teaching_dictionary_route_content_versions")
    .select("id,content").in("id", [...latest.values()]);
  if (versions.error) throw new Error("DICTIONARY_SCHWA_RECORDING_CONTENT_FAILED");
  const clips = versions.data.map((row) => {
    const content = row.content as { content?: { weakVowel?: {
      wordRecording?: { src?: string; sha256?: string };
      sentenceRecording?: { src?: string; sha256?: string };
    } } };
    return kind === "word" ? content.content?.weakVowel?.wordRecording : content.content?.weakVowel?.sentenceRecording;
  }).filter((clip): clip is { src: string; sha256: string } => Boolean(clip?.src?.startsWith("/audio/") && clip.sha256));
  const identities = new Set(clips.map((clip) => `${clip.src}:${clip.sha256}`));
  return identities.size === 1 ? { ...clips[0], source: "schwa_route" } : null;
}

/** Resolve an exact approved dictionary text; ambiguous words keep device speech. */
export async function britishRecordingForText(input: {
  client: SupabaseClient; text: string; kind: BritishRecordingKind;
}): Promise<BritishRecording | null> {
  const { client, text, kind } = input;
  if (!text.trim() || text.length > 500) return null;
  if (kind === "word") {
    const words = await client.from("canonical_teaching_dictionary_words")
      .select("id,display_word").eq("normalised_word", text.trim().toLocaleLowerCase("en-GB"))
      .eq("row_status", "active").eq("review_status", "approved_for_first_exposure")
      .eq("dialect_code", "en-GB").limit(2);
    if (words.error) throw new Error("DICTIONARY_AUDIO_WORD_LOOKUP_FAILED");
    if (words.data.length !== 1 || words.data[0].display_word.toLocaleLowerCase("en-GB") !== text.trim().toLocaleLowerCase("en-GB")) return null;
    return approvedBritishRecording({ client, wordId: words.data[0].id, kind, text: words.data[0].display_word });
  }
  // Look up the complete approved utterance, then verify its current Dictionary
  // authority. New sense sentences need not have a historical dictation row.
  const recordings = await client.from("teaching_dictionary_british_recording_versions")
    .select("canonical_word_id,recording_src,sha256").eq("kind", "sentence").eq("spoken_text", text.trim())
    .order("approved_at", { ascending: false }).order("id", { ascending: false }).limit(100);
  if (recordings.error) throw new Error("DICTIONARY_AUDIO_SENTENCE_LOOKUP_FAILED");
  const ids = [...new Set(recordings.data.map(row => row.canonical_word_id))];
  if (ids.length) {
    const [words, senses, legacy] = await Promise.all([
      client.from("canonical_teaching_dictionary_words").select("id").in("id", ids)
        .eq("row_status", "active").eq("review_status", "approved_for_first_exposure").eq("dialect_code", "en-GB"),
      client.from("teaching_dictionary_reviewed_sense_sets").select("canonical_word_id,sense_set").in("canonical_word_id", ids),
      client.from("canonical_teaching_dictionary_dictation_sentences").select("canonical_word_id")
        .in("canonical_word_id", ids).eq("dictation_sentence", text.trim()).eq("row_status", "active")
        .eq("review_status", "approved_for_first_exposure"),
    ]);
    if (words.error || senses.error || legacy.error) throw new Error("DICTIONARY_AUDIO_SENTENCE_AUTHORITY_FAILED");
    const currentWords = new Set(words.data.map(row => row.id));
    for (const clip of recordings.data) {
      if (!currentWords.has(clip.canonical_word_id)) continue;
      const reviewed = senses.data.find(row => row.canonical_word_id === clip.canonical_word_id);
      const matches = reviewed
        ? (reviewed.sense_set as DictionarySenseSet).senses.some(sense => sense.partOfSpeech !== "root" && sense.dictationSentence?.trim() === text.trim())
        : legacy.data.some(row => row.canonical_word_id === clip.canonical_word_id);
      if (matches) return { src: clip.recording_src, sha256: clip.sha256, source: "dictionary" };
    }
  }
  const sentences = await client.from("canonical_teaching_dictionary_dictation_sentences")
    .select("canonical_word_id,dictation_sentence").eq("dictation_sentence", text.trim())
    .eq("row_status", "active").eq("review_status", "approved_for_first_exposure").limit(2);
  if (sentences.error) throw new Error("DICTIONARY_AUDIO_SENTENCE_LOOKUP_FAILED");
  if (sentences.data.length !== 1) return null;
  const wordId = sentences.data[0].canonical_word_id;
  const [word, reviewed] = await Promise.all([
    client.from("canonical_teaching_dictionary_words").select("id").eq("id", wordId).eq("row_status", "active")
      .eq("review_status", "approved_for_first_exposure").eq("dialect_code", "en-GB").maybeSingle(),
    client.from("teaching_dictionary_reviewed_sense_sets").select("sense_set").eq("canonical_word_id", wordId).maybeSingle(),
  ]);
  if (word.error || reviewed.error) throw new Error("DICTIONARY_AUDIO_SENTENCE_WORD_LOOKUP_FAILED");
  if (!word.data || reviewed.data && !(reviewed.data.sense_set as DictionarySenseSet).senses.some(sense =>
    sense.partOfSpeech !== "root" && sense.dictationSentence?.trim() === text.trim())) return null;
  return approvedBritishRecording({ client, wordId, kind, text: sentences.data[0].dictation_sentence });
}
