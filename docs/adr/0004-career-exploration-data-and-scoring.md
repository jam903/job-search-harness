<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Career exploration data and scoring

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: Career paths are ranked by a user-weighted score over normalized median salary, projected 10-year growth, and a 1–5 stability rating, from a small bundled seed dataset (approximate, US-BLS-derived) that the user can edit and extend.

---

## Originating Context

**Source**: Human request, 2026-12-02: "Career exploration based on salary, stability, and growth opportunities."

**Agency Grant**: Implement as you see fit; recommendations implemented as provisional defaults.

---

## Explicitation

**What I understand**:

1. *Salary* and *growth* have public sources (the US Bureau of Labor Statistics Occupational Outlook Handbook publishes median pay and 10-year employment projections). *Stability* has no single official number — it is a judgment (layoff exposure, cyclicality, automation risk).
2. A static site cannot call the BLS API without a key and CORS workarounds, so data must be bundled or user-entered.

**Assumptions**:

- US market. Figures are approximate and dated; the UI labels them as such and links to bls.gov/ooh for verification.
- Stability ratings in the seed data are the author's (Waypoint's) heuristic judgment and are editable.

**Confirm**: Jana Mourad.

---

## Questions

### QST-CAREER-DATA: Where should career salary/growth/stability data come from?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: The Careers page ranks paths by salary, stability, and growth. The ranking is only as good as its data, and a static site can't fetch live government data without a server.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Bundled seed + user edits**: ~18 occupations with approximate BLS median pay and projected growth plus a heuristic 1–5 stability rating, shipped in code; you can edit any row and add your own (saved in localStorage).
- **B — User-entered only**: start empty; you research and enter every path yourself. Fully trustworthy, but a blank page on day one.
- **C — Live API via a proxy**: fetch BLS/O*NET data through a serverless proxy; fresh data, but adds a backend, an API key, and hosting beyond GitHub Pages.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — Bundled seed + user edits.** *Rationale*: ADR-0001 rules out a backend, which removes C; A gives a useful page immediately while every number stays inspectable and overridable. The seed figures come from my training knowledge of the BLS Occupational Outlook Handbook (circa the 2024–34 projections), not a live pull — so they are labeled "approximate — verify" in the UI. *Confidence*: 0.65 — because the salary/growth figures may be off by several percent or out of date, and the stability ratings are my judgment, not data. *If wrong*: if you check a few rows against bls.gov and find them materially off, or if you'd rather not trust a model's stability ratings, flip to **B** (keep the scoring, drop the seed).

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: A — Bundled seed + user edits (approximate figures, labeled in-app, every row editable). Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen if a spot-check against bls.gov/ooh finds figures materially off.

---

## Decision

### Chosen: A — seed dataset + user edits, weighted ranking

- Each metric is min–max normalized across the visible paths to 0–1 (stability: (r−1)/4).
- Score = 100 × Σ wᵢ·normᵢ / Σ wᵢ with sliders for salary/stability/growth (default equal weights).

**Trade-offs accepted**: Data is approximate and static until edited.

---

## Open Follow-ups

- [ ] Unverified assumption: seed figures match current BLS OOH within ~10% — spot-check before relying on them.

---

## Action Items

- [x] `src/lib/careers.ts` seed data + scoring + tests - Owner: Waypoint
- [x] Careers view with weight sliders and add/edit path form - Owner: Waypoint
- [x] Ratify QST-CAREER-DATA - Owner: Jana Mourad (adopted 2026-12-02)

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: data source + scoring defined
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: Jana Mourad delegated all open questions to the recommended defaults ("prioritize simplicity, privacy, usability, and minimal manual work")
- Contributors: Jana Mourad (decision to adopt), Waypoint (Claude Opus 5.5 — re-checked the pick, transcribed)
- Changes: QST-CAREER-DATA = A, recorded as "adopted, unevaluated". A beats B on minimal manual work (useful on day one) and C on privacy/cost (no proxy, no key). The "spot-check the seed figures" follow-up stays open on purpose — adoption did not verify the numbers.
- Outcome: Draft → Implemented

---

## Links

- Related ADRs: [0001](0001-architecture-typescript-spa-with-localstorage-on-github-pages.md)
- Related code: `src/lib/careers.ts`, `src/ui/careers.ts`
- External: https://www.bls.gov/ooh/
