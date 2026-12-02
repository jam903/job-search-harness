<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Application tracker and outcome analytics

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: Applications move through a fixed status pipeline with a timestamped history; analytics compute a funnel (response → interview → offer rates), breakdowns by source and by match-score bucket, and median days to first response.

---

## Originating Context

**Source**: Human request, 2026-12-02: "An application tracker that helps me analyze my application outcomes."

**Agency Grant**: Implement as you see fit; recommendations implemented as provisional defaults.

---

## Explicitation

**What I understand**:

1. "Analyze outcomes" means answering *what's working*: which sources, which kinds of jobs, and whether the match score (ADR-0002) predicts interviews.
2. That needs per-application history (when did status change), not just the current status.

**Assumptions**:

- Pipeline: `saved → applied → screening → interview → offer`, with terminal side-exits `rejected`, `ghosted`, `withdrawn`.
- "Response" = the application ever reached screening/interview/offer/rejected (an explicit reply). "Ghosted" is set manually by the user — the app suggests it after 30 days without change but never sets it silently.

**Confirm**: Jana Mourad.

---

## Questions

### QST-OUTCOME-METRICS: Which outcome metrics should the tracker report?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: The Tracker page turns your applications into numbers you'll use to change strategy, so the metric set should match the questions you actually ask.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Funnel only**: counts per status, plus response, interview, and offer rates among submitted applications.
- **B — Funnel + breakdowns**: A, plus the same rates split by source (LinkedIn, referral, company site, …) and by match-score bucket (<50, 50–74, ≥75), plus median days to first response.
- **C — B + time series**: B, plus weekly applications sent and responses, for pacing.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**B — Funnel + breakdowns.** *Rationale*: the source split answers "where should I apply," and the score-bucket split is the only feedback loop that tests ADR-0002's formula against reality; both come from fields already captured (`source`, linked job's score, status history) in `src/lib/analytics.ts`. C's weekly series adds charting for a pacing question nobody asked yet. *Confidence*: 0.75 — because these are the standard job-search funnel questions, but with fewer than ~20 applications any split is noise (the UI says so). *If wrong*: if you want to track pace or weekly goals, flip to **C**; if the breakdowns stay empty because you don't record sources, drop to **A**.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: B — Funnel + breakdowns by source and match score, plus median days to response. Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen if weekly pacing goals become wanted.

---

## Decision

### Chosen: B — funnel + source/score breakdowns + response time

**Pipeline rule (added Iteration 2)**: changing a status past `applied` (e.g. `saved → interview`) records an implicit `applied` entry dated the same day, so days-to-response stays computable. Both entry paths (the Add form and the table's status select) follow it; regression test in `tests/ui.test.ts`.

**Trade-offs accepted**: No reminders/notifications (a static page can't send them).

---

## Action Items

- [x] `src/lib/analytics.ts` + tests - Owner: Waypoint
- [x] Tracker view: add/edit applications, status changes with history, analytics panel, CSV export - Owner: Waypoint
- [x] Ratify QST-OUTCOME-METRICS - Owner: Jana Mourad (adopted 2026-12-02)

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: pipeline + metrics defined
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: Jana Mourad delegated all open questions to the recommended defaults ("prioritize simplicity, privacy, usability, and minimal manual work"); also the browser-E2E finding that `saved → interview` left no applied date (commit "fix: favicon 404, …, implicit applied step, …")
- Contributors: Jana Mourad (decision to adopt), Waypoint (Claude Opus 5.5 — re-checked the pick, transcribed, recorded the pipeline rule)
- Changes: QST-OUTCOME-METRICS = B, recorded as "adopted, unevaluated"; implicit-applied pipeline rule written into the Decision
- Outcome: Draft → Implemented

---

## Links

- Related ADRs: [0002](0002-job-matching-scoring-model.md)
- Related code: `src/lib/analytics.ts`, `src/ui/tracker.ts`
