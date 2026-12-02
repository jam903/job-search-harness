<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Resume tailoring and PDF export

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: Tailoring is deterministic and local: extract keywords from the job description, reorder skills and experience bullets by relevance, report keyword coverage and gaps; the result is exported as a text-based (ATS-readable) PDF generated in-browser with jsPDF.

---

## Originating Context

**Source**: Human request, 2026-12-02: "Resume tailoring based on job descriptions." and "Include the ability to export my resume as a PDF."

**Agency Grant**: Implement as you see fit; recommendations implemented as provisional defaults.

---

## Explicitation

**What I understand**:

1. "Tailoring" could mean *rewriting* text (needs an LLM) or *selecting and ordering* existing truthful content (deterministic). These differ in cost, privacy, and honesty risk.
2. The PDF is what recruiters and applicant-tracking systems (ATS) read, so its text must be selectable/parseable, not an image.

**Assumptions**:

- The master resume is structured data in the Profile (summary, skills, experience entries with bullets, education), not a free-form document.
- Tailoring never invents claims; it only emphasizes, reorders, and flags gaps for the human to address truthfully.

**Confirm**: Jana Mourad.

---

## Questions

### QST-TAILOR-ENGINE: Deterministic keyword tailoring, or LLM rewriting?
- Status: answered — adopted unevaluated on delegation, 2026-12-02; the "later" half is parked as QST-LLM-REWORD (deferred)
- Why asking: The Resume page takes a pasted job description and produces a tailored resume. The engine decides whether text is *rewritten* or only *reordered*, and whether your resume leaves your browser.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Deterministic, local**: extract job keywords; move matching skills first; rank bullets within each role by keyword overlap and optionally hide low-relevance bullets; show coverage % and missing keywords as suggestions. Nothing leaves the browser; no API key.
- **B — LLM rewriting (bring-your-own API key)**: send resume + job description to an LLM API from the browser to rewrite bullets. Stronger wording, but needs an API key stored in localStorage, sends personal data to a third party, and can introduce untrue claims.
- **C — A now, B as an opt-in later**: ship A; add an optional "suggest rewording" button behind an explicit key entry in a later iteration.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**C — Deterministic now, LLM opt-in later.** *Rationale*: the request constrains the app to a static SPA with local storage (ADR-0001) — a browser-held API key on a public Pages site (ADR-0006) is a real exposure, and A already delivers the measurable part of tailoring (keyword coverage, ordering) testably (`src/lib/tailoring.ts`). Keeping B as a later opt-in preserves the option without paying its privacy cost by default. *Confidence*: 0.7 — because I don't know how much you value polished rewording versus control and privacy. *If wrong*: if you find yourself hand-rewriting most bullets after every tailoring pass, the deterministic engine isn't saving enough work — build **B** next.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: C — deterministic, local tailoring only; no LLM and no API key in this app. Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Whether to ever add opt-in rewording is its own question: QST-LLM-REWORD below.

---

### QST-PDF-METHOD: How should the PDF be produced?
- Status: answered — adopted unevaluated on delegation, 2026-12-02
- Why asking: The export must work offline on a static site and produce a PDF that applicant-tracking systems can read.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — jsPDF text layout**: build the PDF programmatically with real text; one-click download named `Resume - <Company>.pdf`; layout is simple (single column, standard font).
- **B — Browser print-to-PDF**: a print stylesheet + `window.print()`; perfect CSS fidelity, but the user must pick "Save as PDF" in the print dialog every time, and output varies by browser.
- **C — HTML-to-canvas (html2pdf)**: pixel-faithful, but produces an image-based PDF that ATS parsers cannot read.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — jsPDF text layout.** *Rationale*: ATS-readability rules out C; A gives a true one-click export and deterministic output across browsers, and a single-column text resume is the format ATS guidance favors anyway. B is kept as a fallback (the preview pane has a print stylesheet). *Confidence*: 0.8 — because jsPDF's text API is mature and the layout is simple; I have not tested it with non-Latin characters (the built-in Helvetica font lacks them). *If wrong*: if your resume needs non-Latin characters or a two-column design, flip to **B**.

**ANS:** (by Jana Mourad, 2026-12-02)
Adopted, unevaluated: A — jsPDF text layout (one-click, ATS-readable; browser Print kept as fallback). Delegated to the recommendation under the criteria simplicity, privacy, usability, minimal manual work. Reopen if the resume needs non-Latin characters or a two-column design.

---

## Decision

### Chosen: deterministic local tailoring + jsPDF export

**Trade-offs accepted**: No automatic rewording; PDF styling is plain by design. Verified 2026-12-02: the PDF downloaded from the live site is one page of real, extractable text.

---

## Open Follow-ups

### QST-LLM-REWORD: Add an opt-in "suggest rewording" button that uses your own LLM API key?
- Status: deferred — parked by QST-TAILOR-ENGINE = C on 2026-12-02; reopen on the trigger in *If wrong*
- Why asking: Today tailoring only reorders and flags gaps; it never rewrites your text. An LLM could suggest stronger bullet wording, but your resume and the job description would be sent to a third-party API, and an API key would have to be stored in this browser.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Not now**: keep tailoring fully local; rewrite bullets by hand in the Profile when needed.
- **B — Opt-in button**: a "suggest rewording" button that is off by default and only works after you paste your own API key; suggestions are shown for you to accept or reject one by one, never applied silently.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — Not now.** *Rationale*: privacy and zero cost are this project's stated priorities (2026-12-02 delegation), and B is the only feature that would send personal data off-device and need a paid key. Deferral costs nothing: tailoring already covers ordering and keyword coverage (`src/lib/tailoring.ts`). *Confidence*: 0.7 — because I can't yet see how much rewording you'll actually do. *If wrong*: if you find yourself hand-rewriting most bullets after every tailoring pass, flip to **B** — and that decision should come to you, not be made on delegation, because it changes the privacy posture.

**ANS:** (by Jana Mourad)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

## Action Items

- [x] `src/lib/tailoring.ts` (keyword extraction, bullet ranking, coverage) + tests - Owner: Waypoint
- [x] `src/lib/pdf.ts` jsPDF export - Owner: Waypoint
- [x] Ratify QST-TAILOR-ENGINE and QST-PDF-METHOD - Owner: Jana Mourad (adopted 2026-12-02)

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: engine + export method recommended and implemented provisionally
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: Jana Mourad delegated all open questions to the recommended defaults ("prioritize simplicity, privacy, usability, and minimal manual work; only ask if a decision has significant privacy, cost, or functionality consequences")
- Contributors: Jana Mourad (decision to adopt), Waypoint (Claude Opus 5.5 — re-checked the picks, transcribed)
- Changes: QST-TAILOR-ENGINE = C and QST-PDF-METHOD = A, recorded as "adopted, unevaluated". C's "LLM later" half would have been a pending verdict hidden in answer prose, so it is minted as its own deferred question (QST-LLM-REWORD). No escalation needed: the adopted picks are the privacy-preserving, zero-cost options; the only privacy-changing option (B) is the one *not* taken, and its future flip is marked as needing the human.
- Outcome: Draft → Implemented

---

## Links

- Related ADRs: [0001](0001-architecture-typescript-spa-with-localstorage-on-github-pages.md), [0002](0002-job-matching-scoring-model.md), [0006](0006-deployment-and-privacy-private-repo-public-pages-site.md)
- Related code: `src/lib/tailoring.ts`, `src/lib/pdf.ts`, `src/ui/resume.ts`
