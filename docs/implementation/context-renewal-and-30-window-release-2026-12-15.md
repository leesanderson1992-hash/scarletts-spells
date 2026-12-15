# Context renewal and 30-window scan release

The owner explicitly authorised increasing Luna's passage scan ceiling to 30
windows on 15 December 2026. The model, endpoint, retention/data-sharing terms,
daily request and spend limits remain unchanged. Configuration and runtime
fingerprints change and require a new exact-commit provider approval.

Automatic dashboard prompts now include only approvals that are expiring within
the existing seven-day renewal period or have expired. Never-authorised, current
and declined profiles do not trigger an automatic popup. The explicit Manage
writing context choices link continues to show every profile.

The shared scan planner accepts up to 30 windows and rejects 31 without sending
a partial scan. Review messages use that shared limit. The worker's resumable
execution, per-window validation, 32-request submission guard and budget controls
remain in effect. Long scans may resume over multiple worker runs.

Focused checks cover 21/30/31-window boundaries, renewal statuses, verified
coordinates, and a slow 30-window worker run that resumes without duplicate sends.
Production activation uses the repository's exact-SHA provider approval,
authenticated readback, scheduler cutover and safety-monitor procedure.
