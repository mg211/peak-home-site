/**
 * Outreach drip sequence definition.
 *
 * A "sequence" is a fixed 3-touch follow-up cadence. Each step has a
 * template and a day offset measured from enrollment time. Step 1 fires
 * immediately on enrollment; steps 2 and 3 are picked up by the worker
 * once `next_send_at` is reached.
 *
 * Stop conditions (enforced in worker.ts + repo.ts):
 *   - reply marked on any outreach attempt
 *   - bounce marked on any outreach attempt
 *   - business pipeline_status moves to "closed" or "dropped"
 *   - business has no valid email contact (sequence is stopped with reason)
 */

import type { TemplateKey } from "./templates";

export interface SequenceStep {
  outreach_step: number; // 1-indexed step number when sent
  template_key: TemplateKey;
  day_offset: number; // days from enrollment
}

export const SEQUENCE_STEPS: ReadonlyArray<SequenceStep> = [
  { outreach_step: 1, template_key: "ads_led", day_offset: 0 },
  { outreach_step: 2, template_key: "reviews_led", day_offset: 3 },
  { outreach_step: 3, template_key: "tracking_led", day_offset: 7 },
];

export const SEQUENCE_LENGTH = SEQUENCE_STEPS.length;

/**
 * Given the step we just sent (1-indexed), return the next step or null
 * if the sequence is complete.
 */
export function nextStepAfter(sent: number): SequenceStep | null {
  return SEQUENCE_STEPS.find((s) => s.outreach_step === sent + 1) ?? null;
}
