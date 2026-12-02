<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Architecture: TypeScript SPA with localStorage on GitHub Pages

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: One Vite-built vanilla-TypeScript single-page app, no backend, one versioned localStorage document as the only data store, deployed to GitHub Pages by a GitHub Actions workflow.

---

## Originating Context

**Source**: Human request, 2026-12-02 (verbatim excerpt):

> Build this as a simple single-page application using TypeScript and local storage. Include the ability to export my resume as a PDF. Help me deploy it to GitHub Pages and provide the public URL when finished.

Four modules were requested: job matching (skills, salary, interests), resume tailoring from job descriptions, career exploration (salary, stability, growth), and an application tracker with outcome analysis. Each has its own ADR (0002–0005); deployment/privacy is ADR-0006.

**Agency Grant**: Implied "implement as you see fit" — the human asked for a deployed app at the end of the session, so recommendations below are implemented as provisional defaults and stay open for ratification.

---

## Explicitation

**What I understand**:

1. TypeScript + localStorage + SPA are *given*, not open — the open choices are the build tool, the UI layer, and the storage shape.
2. "Simple" is a requirement: the human should be able to read the code and run it with `npm install && npm run dev`.

**Assumptions**:

- One user, one browser. No sync across devices in v1 (a JSON export/import is the escape hatch).
- Data volumes are small (hundreds of jobs/applications) — well under localStorage's ~5 MB per origin.

**Confirm**: Jana Mourad.

---

## Questions

### QST-UI-LAYER: Which UI layer for the SPA?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: The app has five views (Profile, Jobs, Resume, Careers, Tracker) with forms and tables. The UI layer decides how much tooling a reader needs to understand the code, and how painful growth will be.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Vanilla TS + Vite**: plain DOM rendering with small helper functions; Vite only for bundling/dev server; zero runtime framework dependencies.
- **B — React + Vite**: component model and ecosystem; adds React, JSX, and hook semantics to learn and maintain.
- **C — Svelte/Vue + Vite**: lighter component frameworks; still a framework-specific syntax on top of TypeScript.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — Vanilla TS + Vite.** *Rationale*: the request says "simple single-page application using TypeScript" — the views are form-and-table screens with no complex shared reactive state, and all scoring logic lives in pure `src/lib/*.ts` modules that are framework-independent (and unit-tested) either way. Vite gives type-checked builds and a one-line Pages deploy without adding a runtime. *Confidence*: 0.75 — because the five views are each re-rendered wholesale from one store, which vanilla handles fine at this size; I have not measured how it feels past ~10 views. *If wrong*: if the UI grows interactive cross-view state (drag-and-drop kanban, live filters across modules) and the render helpers start reimplementing a framework, flip to **B**.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: A — Vanilla TS + Vite. Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen if the render helpers start reimplementing a framework.

---

### QST-STORAGE-SHAPE: One versioned localStorage document, or one key per collection?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: All personal data (profile, jobs, applications, custom careers) lives in localStorage. The shape decides how backups and future schema migrations work.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Single versioned document**: one key `jsh:v1` holding `{version, profile, jobs, applications, careers, careerWeights}`; whole-document JSON export/import for backup; a `version` field drives migrations.
- **B — Key per collection**: `jsh:profile`, `jsh:jobs`, … written independently; smaller writes, but backups and migrations must coordinate several keys.
- **C — IndexedDB**: larger quota and indexes; async API and noticeably more code for data this small.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — Single versioned document.** *Rationale*: data is tiny (est. <200 KB for hundreds of records), so write size is irrelevant; one document makes "Export backup / Import backup" a single `JSON.stringify` and gives one place (`src/storage.ts`) to run migrations. *Confidence*: 0.85 — because the volume estimate is generous and the human explicitly asked for local storage. *If wrong*: if a real backup approaches ~2 MB (e.g. many full job descriptions pasted), flip to **C**.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: A — Single versioned document. Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen if a backup file approaches ~2 MB.

---

## Decision

### Chosen: Vanilla TS + Vite, single versioned localStorage document

**Rationale**: See the recommendations above. The pure-logic / thin-UI split (`src/lib/` vs `src/ui/`) keeps the decision-bearing math testable regardless of how QST-UI-LAYER is answered.

**Trade-offs accepted**: No cross-device sync; data is lost if the browser's site data is cleared without a backup export.

### Consequences
- Verification gate is `npm run check` = `tsc --noEmit && vitest run && vite build` (CLAUDE.md Fifth Directive).
- The app shows a persistent "Export backup" control so the clear-site-data risk has a mitigation.

---

## Action Items

- [x] Scaffold Vite + TS project, `src/lib` (pure logic) and `src/ui` (views) - Owner: Waypoint
- [x] `src/storage.ts` with versioned document + JSON export/import - Owner: Waypoint
- [x] Ratify QST-UI-LAYER and QST-STORAGE-SHAPE - Owner: Jana Mourad (adopted 2026-12-02)

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: architecture recorded; two questions opened with recommendations implemented as provisional defaults
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: Jana Mourad delegated all open questions to the recommended defaults in the Claude Code session ("prioritize simplicity, privacy, usability, and minimal manual work; only ask if a decision has significant privacy, cost, or functionality consequences")
- Contributors: Jana Mourad (decision to adopt), Waypoint (Claude Opus 5.5 — re-checked each pick against the four criteria, transcribed the answers)
- Changes: QST-UI-LAYER = A and QST-STORAGE-SHAPE = A, recorded as "adopted, unevaluated" (not "agreed") so a later reader knows the picks were delegated, not weighed; "provisional" labels removed. Neither pick needed escalation: both keep all data local and cost nothing.
- Outcome: Draft → Implemented

---

## Links

- Related ADRs: [0002](0002-job-matching-scoring-model.md), [0003](0003-resume-tailoring-and-pdf-export.md), [0004](0004-career-exploration-data-and-scoring.md), [0005](0005-application-tracker-and-outcome-analytics.md), [0006](0006-deployment-and-privacy-private-repo-public-pages-site.md)
- Related code: `src/storage.ts`, `src/main.ts`
