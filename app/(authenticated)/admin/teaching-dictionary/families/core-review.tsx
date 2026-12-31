"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  FamilyReviewContext,
  FamilyReviewAction,
  FamilyReviewPayload,
  FamilyReviewPreview,
  FamilyMemberChoice,
} from "@/lib/teaching-dictionary-manager/family-core-review";
import {
  getFamilyCoreReviewContext,
  previewFamilyCoreReview,
  saveFamilyCoreReview,
  searchFamilyMemberChoices,
} from "./actions";

export function CoreFamilyReview({
  familyKey,
  onSaved,
  autoOpen = false,
}: {
  familyKey: string;
  autoOpen?: boolean;
  onSaved: () => Promise<void>;
}) {
  const router = useRouter(),
    [context, setContext] = useState<FamilyReviewContext | null>(null),
    [action, setAction] = useState<FamilyReviewAction>("keep"),
    [opened, setOpened] = useState(autoOpen),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [pending, start] = useTransition();
  const [summary, setSummary] = useState(""),
    [primary, setPrimary] = useState(""),
    [target, setTarget] = useState(""),
    [targetPrimary, setTargetPrimary] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [preview, setPreview] = useState<FamilyReviewPreview | null>(null),
    [requestId, setRequestId] = useState("");
  const [word, setWord] = useState(""),
    [choices, setChoices] = useState<FamilyMemberChoice[]>([]),
    [choice, setChoice] = useState(""),
    [relationship, setRelationship] = useState("derived");
  const reset = () => {
    setPreview(null);
    setConfirmed(false);
    setError("");
    setNotice("");
    setRequestId(crypto.randomUUID());
  };
  const receiveContext = useCallback((data: FamilyReviewContext) => {
    setContext(data);
    setSummary(data.coreMeaning);
    setPrimary(data.primarySense ?? "");
    setSelected([
      ...new Set([
        ...data.acceptedSenseIds,
        ...(data.primarySense ? [data.primarySense] : []),
      ]),
    ]);
    setRequestId(crypto.randomUUID());
  }, []);
  const open = () => {
    setOpened(true);
    start(async () => {
      try {
        const r = await getFamilyCoreReviewContext(familyKey);
        if (r.ok) receiveContext(r.context);
        else setError(r.error);
      } catch {
        setError("The review could not load. Close and retry.");
      }
    });
  };
  useEffect(() => {
    let active = true;
    if (autoOpen)
      getFamilyCoreReviewContext(familyKey)
        .then((r) => {
          if (!active) return;
          if (r.ok) receiveContext(r.context);
          else setError(r.error);
        })
        .catch(() => {
          if (active) setError("The review could not load. Close and retry.");
        });
    return () => {
      active = false;
    };
  }, [autoOpen, familyKey, receiveContext]);
  const retained = context?.relatedFamilies.find((f) => f.key === target),
    required = new Set([
      ...(context?.acceptedSenseIds ?? []),
      ...(primary ? [primary] : []),
      ...(action === "merge"
        ? [
            ...(retained?.acceptedSenseIds ?? []),
            ...(targetPrimary ? [targetPrimary] : []),
          ]
        : []),
    ]);
  const picked = choice === "" ? undefined : choices[Number(choice)];
  const payload: FamilyReviewPayload =
    action === "member" && picked
      ? {
          wordId: picked.wordId,
          senseId: picked.senseId,
          morphologyId: picked.morphologyId,
          componentPartId: picked.componentPartId,
          relationshipKind: relationship,
        }
      : action === "retire"
        ? {}
        : {
            coreMeaning: summary.trim(),
            primarySense: primary,
            senseIds: [...new Set([...selected, ...required])].sort(),
            ...(action === "merge"
              ? { targetFamilyKey: target, targetPrimarySense: targetPrimary }
              : {}),
          };
  function check() {
    start(async () => {
      try {
        const r = await previewFamilyCoreReview({ familyKey, action, payload });
        if (!r.ok) {
          setError(r.error);
          return;
        }
        setPreview(r.preview);
        setError("");
      } catch {
        setError("The preview could not load. Retry.");
      }
    });
  }
  function save() {
    if (!preview || preview.blocked.length || !confirmed) return;
    start(async () => {
      try {
        const r = await saveFamilyCoreReview({
          familyKey,
          action,
          payload,
          fingerprint: preview.fingerprint,
          requestId,
          reason,
        });
        if (!r.ok) {
          setError(r.error);
          return;
        }
        setNotice(
          action === "merge"
            ? "Merged. The older key is retained under History."
            : action === "retire"
              ? "Retired to History. Original records are retained."
              : action === "member"
                ? "The reviewed meaning/component link is saved."
                : "The shared core and selected meanings are saved.",
        );
        setPreview(null);
        setConfirmed(false);
        await onSaved();
        router.refresh();
      } catch {
        setError(
          "The response was interrupted. Retry this same decision or reload to check the saved result.",
        );
      }
    });
  }
  return (
    <section
      className="mt-3 border-t border-[var(--border)] pt-3 text-sm"
      aria-label="Family review controls"
      data-family-review-controls
    >
      {!opened ? (
        <button
          type="button"
          className="font-semibold underline"
          onClick={open}
        >
          Review family →
        </button>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Review this family</h2>
            <button
              type="button"
              className="underline"
              disabled={pending}
              onClick={() => {
                setOpened(false);
                setContext(null);
                reset();
              }}
            >
              Close review
            </button>
          </div>
          {opened && !context && !error && (
            <p role="status">Loading reviewed base meanings…</p>
          )}
          {context && (
            <>
              {!context.isFreeBase ? (
                <p className="my-2">
                  This is a root family. Use its Dictionary root review to
                  decide its role.
                </p>
              ) : (
                <>
                  <label className="my-2 grid gap-1">
                    Decision
                    <select
                      className="rounded border bg-[var(--white)] p-2"
                      value={action}
                      disabled={pending}
                      onChange={(e) => {
                        setAction(e.target.value as FamilyReviewAction);
                        reset();
                      }}
                    >
                      <option value="keep">
                        Keep and confirm the shared core
                      </option>
                      <option value="merge">
                        Merge into an existing family
                      </option>
                      <option value="retire">Retire an unused family</option>
                      <option value="member">
                        Add an existing word/component
                      </option>
                    </select>
                  </label>
                  {action === "merge" && (
                    <label className="my-2 grid gap-1">
                      Retained family
                      <select
                        className="rounded border bg-[var(--white)] p-2"
                        value={target}
                        disabled={pending}
                        onChange={(e) => {
                          const f = context.relatedFamilies.find(
                            (f) => f.key === e.target.value,
                          );
                          setTarget(e.target.value);
                          setTargetPrimary(f?.primarySense ?? "");
                          setSummary(f?.description ?? context.coreMeaning);
                          reset();
                        }}
                      >
                        <option value="">
                          Choose a reviewed family for the same base
                        </option>
                        {context.relatedFamilies.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.description} · revision {f.revision}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {["keep", "merge"].includes(action) && (
                    <>
                      <label className="my-2 grid gap-1">
                        Shared core meaning
                        <textarea
                          maxLength={500}
                          rows={2}
                          className="rounded border bg-[var(--white)] p-2"
                          value={summary}
                          disabled={pending}
                          onChange={(e) => {
                            setSummary(e.target.value);
                            reset();
                          }}
                        />
                      </label>
                      <p className="my-2 text-xs">
                        Select related meanings that belong to this core.
                        Context or word class alone does not need another
                        family. Precise definitions and word parts stay
                        unchanged.
                      </p>
                      {!context.primarySense && (
                        <label className="my-2 grid gap-1">
                          Primary reference for this family
                          <select
                            className="rounded border bg-[var(--white)] p-2"
                            value={primary}
                            disabled={pending}
                            onChange={(e) => {
                              setPrimary(e.target.value);
                              reset();
                            }}
                          >
                            <option value="">
                              Choose an existing reviewed meaning
                            </option>
                            {context.meanings
                              .filter((m) => m.hasParts)
                              .map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.definition}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                      {action === "merge" &&
                        retained &&
                        !retained.primarySense && (
                          <label className="my-2 grid gap-1">
                            Primary reference for the retained family
                            <select
                              className="rounded border bg-[var(--white)] p-2"
                              value={targetPrimary}
                              disabled={pending}
                              onChange={(e) => {
                                setTargetPrimary(e.target.value);
                                reset();
                              }}
                            >
                              <option value="">
                                Choose an existing reviewed meaning
                              </option>
                              {context.meanings
                                .filter((m) => m.hasParts)
                                .map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.definition}
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                      <fieldset className="my-2 grid gap-2">
                        <legend className="mb-1 font-medium">
                          Reviewed meanings in this core
                        </legend>
                        {context.meanings.map((m) => (
                          <label key={m.id} className="flex gap-2">
                            <input
                              type="checkbox"
                              checked={
                                selected.includes(m.id) || required.has(m.id)
                              }
                              disabled={
                                pending || !m.hasParts || required.has(m.id)
                              }
                              onChange={(e) => {
                                setSelected((s) =>
                                  e.target.checked
                                    ? [...s, m.id]
                                    : s.filter((id) => id !== m.id),
                                );
                                reset();
                              }}
                            />
                            <span>
                              {m.definition}{" "}
                              <span className="text-xs text-[color:var(--mid)]">
                                ({m.partOfSpeech})
                                {!m.hasParts
                                  ? " · Review its word parts first"
                                  : ""}
                              </span>
                            </span>
                          </label>
                        ))}
                      </fieldset>
                      {!context.meanings.length && (
                        <p>
                          Reviewed Dictionary meanings and parts are needed
                          before this family can be confirmed.
                        </p>
                      )}
                    </>
                  )}
                  {action === "member" && (
                    <>
                      <label className="my-2 grid gap-1">
                        Existing word
                        <input
                          className="rounded border p-2"
                          maxLength={100}
                          value={word}
                          disabled={pending}
                          onChange={(e) => {
                            setWord(e.target.value);
                            setChoices([]);
                            setChoice("");
                            reset();
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="underline"
                        disabled={pending || !word.trim()}
                        onClick={() =>
                          start(async () => {
                            try {
                              const r = await searchFamilyMemberChoices(
                                familyKey,
                                word,
                              );
                              if (!r.ok) {
                                setError(r.error);
                                return;
                              }
                              setChoices(r.choices);
                              setChoice("");
                              reset();
                              if (!r.choices.length)
                                setError(
                                  "No matching reviewed base component. Open the word in the Dictionary to review its meaning and parts.",
                                );
                            } catch {
                              setError(
                                "The word search could not finish. Retry.",
                              );
                            }
                          })
                        }
                      >
                        Find reviewed meanings and components
                      </button>
                      {choices.length > 0 && (
                        <>
                          <label className="my-2 grid gap-1">
                            Meaning and component
                            <select
                              className="rounded border p-2"
                              value={choice}
                              disabled={pending}
                              onChange={(e) => {
                                setChoice(e.target.value);
                                reset();
                              }}
                            >
                              <option value="">
                                Choose the exact reviewed link
                              </option>
                              {choices.map((c, i) => (
                                <option
                                  value={String(i)}
                                  key={`${c.senseId}:${c.componentPartId}`}
                                >
                                  {c.definition} · {c.component}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="my-2 grid gap-1">
                            Relationship
                            <select
                              className="rounded border p-2"
                              value={relationship}
                              disabled={pending}
                              onChange={(e) => {
                                setRelationship(e.target.value);
                                reset();
                              }}
                            >
                              <option value="derived">
                                Derived word / compound component
                              </option>
                              <option value="regular_inflection">
                                Regular inflection
                              </option>
                              <option value="free_base">The family base</option>
                            </select>
                          </label>
                        </>
                      )}
                      <a
                        className="my-2 block underline"
                        href={`/admin/teaching-dictionary?q=${encodeURIComponent(word)}`}
                      >
                        Open the word in Dictionary →
                      </a>
                    </>
                  )}
                  {action === "retire" && (
                    <p className="my-2 text-xs">
                      Retirement preserves the original record under History.
                      Current links, older references and lesson dependencies
                      must have a reviewed destination first.
                    </p>
                  )}
                  <label className="my-2 grid gap-1">
                    Review note
                    <textarea
                      className="rounded border bg-[var(--white)] p-2"
                      rows={2}
                      maxLength={2000}
                      value={reason}
                      disabled={pending}
                      onChange={(e) => {
                        setReason(e.target.value);
                        reset();
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="rounded border px-3 py-2 font-semibold"
                    disabled={
                      pending ||
                      reason.trim().length < 8 ||
                      (["keep", "merge"].includes(action) &&
                        (!context.meanings.length ||
                          !primary ||
                          !summary.trim() ||
                          (action === "merge" && !targetPrimary))) ||
                      (action === "merge" && !target) ||
                      (action === "member" && !picked)
                    }
                    onClick={check}
                  >
                    Preview changes
                  </button>
                  {preview && (
                    <div
                      className="my-3 border-y py-3"
                      role="region"
                      aria-label="Family review impact"
                    >
                      <p className="font-semibold">
                        Review the effect before saving
                      </p>
                      <p className="my-1 text-xs">
                        {preview.impact.memberWords} related words ·{" "}
                        {preview.impact.approvalEvents} saved approval records ·{" "}
                        {preview.impact.legacyReferences} older member
                        references · {preview.impact.lessonBindings} related
                        lesson links · {preview.impact.savedSnapshots} saved
                        lesson references.
                      </p>
                      <p className="text-xs">
                        Workbook keys and original approvals are retained. Saved
                        lessons and levelling groups are not rewritten.
                      </p>
                      {preview.blocked.map((b) => (
                        <p key={b} className="my-2 text-amber-900">
                          {b}
                        </p>
                      ))}
                      {!preview.blocked.length && (
                        <>
                          <label className="my-2 flex gap-2">
                            <input
                              type="checkbox"
                              checked={confirmed}
                              disabled={pending}
                              onChange={(e) => setConfirmed(e.target.checked)}
                            />
                            <span>
                              I have reviewed these meanings, word parts and the
                              effect of this decision.
                            </span>
                          </label>
                          <button
                            type="button"
                            className="rounded border px-3 py-2 font-semibold"
                            disabled={pending || !confirmed}
                            onClick={save}
                          >
                            {pending ? "Saving…" : "Save reviewed decision"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
              <a
                className="my-2 block text-xs underline"
                href={
                  context.baseWordId
                    ? `/admin/teaching-dictionary/${context.baseWordId}?family_review=${familyKey}#td-family-review`
                    : `/admin/teaching-dictionary?q=${familyKey}`
                }
              >
                Review Dictionary facts →
              </a>
              {action === "retire" && (
                <a
                  className="my-2 block text-xs underline"
                  href={`/admin/teaching-dictionary/families/history-review?family=${familyKey}`}
                >
                  Review retained relationship mappings →
                </a>
              )}
            </>
          )}
        </>
      )}
      {pending && <p role="status">Checking the current reviewed facts…</p>}
      {error && (
        <p className="mt-2 text-rose-900" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-2">
          {notice}
        </p>
      )}
    </section>
  );
}
