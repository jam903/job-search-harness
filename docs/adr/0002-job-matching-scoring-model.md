<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Job matching scoring model

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: Each saved job gets a transparent 0–100 match score = weighted sum of skill coverage, salary fit, and interest overlap, with the weights user-adjustable and the per-component breakdown always shown.

---

## Originating Context

**Source**: Human request, 2026-12-02: "Job matching based on my skills, salary expectations, and interests."

**Agency Grant**: Implement as you see fit; recommendations implemented as provisional defaults.

---

## Explicitation

**What I understand**:

1. Jobs come from the human — pasted title/company/salary range/description. There is no job-board API (none is free, keyless, and CORS-friendly for a static site).
2. The score must be *explainable*: the human will decide where to apply from it, so "why 72?" must be answerable on screen.

**Assumptions**:

- Skills are matched by case-insensitive whole-phrase search of the profile's skill list (plus simple aliases like `js`→`javascript`) inside the job title + description.
- Jobs without a posted salary get a neutral salary score (0.5), not zero — absence of data is not a mismatch.

**Confirm**: Jana Mourad.

---

## Questions

### QST-MATCH-FORMULA: How should the match score combine skills, salary, and interests?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: This formula ranks every job you save. Components: *skills* = share of the job's recognized skills you have; *salary* = how the posted range compares to your minimum and target salary; *interests* = whether your interest keywords appear in the posting.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Fixed weighted sum**: 50% skills, 30% salary, 20% interests; simple and predictable, but one size fits all.
- **B — Weighted sum with adjustable weights**: same components, default 50/30/20, sliders on the Profile page let you shift emphasis (e.g. salary-first while job-hunting urgently).
- **C — Hard filters + ranking**: jobs below your minimum salary are hidden entirely, the rest ranked by skills; strict, but hides near-misses you might negotiate.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**B — Adjustable weighted sum.** *Rationale*: the three inputs named in the request are commensurable as 0–1 ratios (`src/lib/matching.ts`), and the breakdown display makes any weighting auditable; adjustable weights cost one form row and let priorities change mid-search without a code change. C's hard filter was rejected because a posted range is often negotiable and hiding it loses information. *Confidence*: 0.7 — because the 50/30/20 default is a judgment call, not fitted to your outcomes. *If wrong*: once ADR-0005's tracker shows ~20+ outcomes, if score buckets do not separate interview rates at all, the components are wrong (not just the weights) — revisit with a new question; if you never touch the sliders, simplify to **A**.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: B — Adjustable weighted sum, default 50/30/20. Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen once the tracker holds ~20+ outcomes and the match-score buckets do not separate interview rates.

---

## Decision

### Chosen: B — weighted sum with adjustable weights

- `skillScore` = matched / (skills recognized in the job), where recognized = your skills ∪ a built-in tech/business skill lexicon found in the posting. If none recognized → 0.5 (neutral).
- `salaryScore`: no salary → 0.5; max < your minimum → 0; ≥ target → 1; between → linear.
- `interestScore` = min(1, interest keywords found / 2) — two hits is a strong signal.
- Score = 100 × Σ weightᵢ·componentᵢ / Σ weightᵢ.

**Trade-offs accepted**: Keyword matching misses synonyms not in the alias table; it is a triage aid, not a judgment.

---

## Action Items

- [x] `src/lib/matching.ts` + tests - Owner: Waypoint
- [x] Jobs view showing score, breakdown, matched and missing skills - Owner: Waypoint
- [x] Ratify QST-MATCH-FORMULA - Owner: Jana Mourad (adopted 2026-12-02)
- [ ] At ~20 tracked outcomes, check ADR-0005's "By match score" table against this formula - Owner: Jana Mourad / any seat

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: scoring model defined
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: Jana Mourad delegated all open questions to the recommended defaults ("prioritize simplicity, privacy, usability, and minimal manual work")
- Contributors: Jana Mourad (decision to adopt), Waypoint (Claude Opus 5.5 — re-checked the pick, transcribed)
- Changes: QST-MATCH-FORMULA = B, recorded as "adopted, unevaluated". Fits "minimal manual work": the defaults work untouched, sliders are optional. Added a check-in action tied to the falsifier.
- Outcome: Draft → Implemented

---

## Links

- Related ADRs: [0001](0001-architecture-typescript-spa-with-localstorage-on-github-pages.md), [0005](0005-application-tracker-and-outcome-analytics.md)
- Related code: `src/lib/matching.ts`, `src/lib/text.ts`, `src/ui/jobs.ts`
