"use client";

import { ReviewActionSubmitButton } from "./review-action-submit-button";

export function ReviewSendBackButton() {
  return <ReviewActionSubmitButton disabled={false}
    pendingLabel="Sending back…"
    pendingMessage="Saving feedback and returning the work. Please wait."
    className="brand-secondary-btn justify-center disabled:cursor-wait disabled:opacity-60">
    Send back to child
  </ReviewActionSubmitButton>;
}
