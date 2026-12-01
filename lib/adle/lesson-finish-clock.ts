import type { SupabaseClient } from '@supabase/supabase-js';
import type { IsoDate } from '@/lib/adle/review-scheduler';

export const LESSON_FINISH_DAY_POLICY = 'ADLE_LESSON_FINISH_DAY_V1' as const;
export interface LessonFinishClock {
  policyVersion: typeof LESSON_FINISH_DAY_POLICY | 'ADLE_LESSON_ASSIGNMENT_DAY_LEGACY';
  completedOn: IsoDate;
  observedAt: string;
  sealed: boolean;
  assignmentDate: IsoDate;
}

/** Read-only server clock. A successful completion transaction seals the anchor. */
export async function loadLessonFinishClock(input: {
  client: Pick<SupabaseClient, 'rpc'>;
  assignmentId: string;
  childId: string;
  parentUserId: string;
}): Promise<LessonFinishClock> {
  const { data, error } = await input.client.rpc('adle_lesson_finish_clock_v1', {
    p_assignment_id: input.assignmentId,
    p_child_id: input.childId,
    p_parent_user_id: input.parentUserId,
  });
  if (error || !data
    || !['ADLE_LESSON_FINISH_DAY_V1', 'ADLE_LESSON_ASSIGNMENT_DAY_LEGACY'].includes(data.policyVersion)
    || !/^\d{4}-\d{2}-\d{2}$/.test(data.completedOn)
    || !/^\d{4}-\d{2}-\d{2}$/.test(data.assignmentDate)
    || !Number.isFinite(Date.parse(data.observedAt))
    || typeof data.sealed !== 'boolean') {
    throw Error('adle_lesson_finish_clock_unavailable');
  }
  return data as LessonFinishClock;
}
