"use client";

import { useEffect } from "react";
import { clearMorphologyResume, morphologyResumeKey } from "@/lib/adle/morphology/resume";
import { baseWordFamilyResumeKey } from "@/lib/adle/morphology/base-word-family-resume";
import { closedCompoundResumeKey } from "@/lib/adle/morphology/closed-compound-resume";

export function ClearCompletedMorphologyResume(props: { assignmentId: string; contentVersion: string }) {
  useEffect(() => {
    clearMorphologyResume(morphologyResumeKey(props.assignmentId, props.contentVersion));
    clearMorphologyResume(closedCompoundResumeKey(props.assignmentId, props.contentVersion));
    clearMorphologyResume(baseWordFamilyResumeKey(props.assignmentId, props.contentVersion));
    try {
      const prefix = `adle:specialist-pending:${props.assignmentId}:`;
      for (const key of Object.keys(window.localStorage)) if (key.startsWith(prefix)) window.localStorage.removeItem(key);
    } catch { /* Server completion stays authoritative if browser storage is unavailable. */ }
  }, [props.assignmentId, props.contentVersion]);
  return null;
}
