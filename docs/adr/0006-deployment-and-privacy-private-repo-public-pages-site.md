<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Deployment and privacy: private repo, public Pages site

- **Date**: 2026-12-02
- **Iteration**: 2
- **Status**: Accepted
- **Deciders**: Jana Mourad (human), Waypoint (Claude Opus 5.5)

**TL;DR**: A GitHub Actions workflow builds with Vite and deploys to GitHub Pages; the site URL is public even though the repo is private, which is acceptable only because no personal data is ever committed — it lives in each visitor's own browser storage.

---

## Originating Context

**Source**: Human request, 2026-12-02: "create a job search harness as a private GitHub repository" … "Help me deploy it to GitHub Pages and provide the public URL when finished."

**Agency Grant**: Deploy as you see fit; surface doubts (Secondary Directive).

---

## Explicitation

**What I understand**:

1. The repo is private; the site is meant to be reachable at a public URL. GitHub allows Pages from a private repo only on paid plans (Pro / Team / Enterprise, including the free GitHub Education Pro benefit), and outside Enterprise "private Pages" access control, the published site is **public**.
2. Therefore the *code* is published, but the code contains no personal data: resume, jobs, and applications are stored in localStorage on whichever device uses the app.

**Assumptions**:

- The human's account has a plan that allows Pages on private repos (to be verified when enabling Pages — if refused, see QST-PAGES-PLAN).
- No secrets exist in this project (ADR-0003 deliberately avoids API keys).

**Confirm**: Jana Mourad.

---

## Questions

### QST-PAGES-PLAN: If GitHub refuses Pages for the private repo, what should we do?
- Status: answered — Pages enablement was refused (HTTP 422 "Your current plan does not support GitHub Pages for this repository", 2026-12-02); human chose B
- Why asking: Pages on a private repo needs a paid or education plan. If enabling it fails, one of these paths is needed to get a public URL.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Claim GitHub Education Pro**: as a Penn student, apply at education.github.com (free); keeps the repo private. Approval can take days.
- **B — Make the repo public**: works immediately on the free plan; exposes the code and ADRs (still no personal data).
- **C — Public deploy-only repo**: keep this repo private; a workflow pushes only the built `dist/` to a second public repo that serves Pages.

**Recommendation**: (by Waypoint, Claude Opus 5.5, 2026-12-02)

**A — Claim Education Pro (only if needed).** *Rationale*: it satisfies "private repository" as stated with zero architectural change; the workflow in `.github/workflows/deploy.yml` already works once the plan allows it. *Confidence*: 0.7 — because eligibility depends on your enrollment status, which I can't verify. *If wrong*: if you need the URL today or aren't eligible, flip to **B** (simplest) — the repo contains no personal data, so the exposure is just the code and decision records.

**ANS:** (by Jana Mourad, 2026-12-02)
B — Make the repo public.

---
NOT: answer given in the Claude Code session dialog and transcribed here by Waypoint (Claude Opus 5.5). Walk-back disclosed: by the time the refusal was observed, the dialog listed B as recommended (the URL was wanted today — this card's own `If wrong` clause), not the A written above.

## Decision

### Chosen: Actions-based Pages deploy (`build_type=workflow`), `base: '/job-search-harness/'`

**Rationale**: The Actions flow runs the same `npm run check` gate as local development before deploying, so a broken build can't ship.

**Trade-offs accepted**: The site URL is publicly reachable; anyone who opens it gets an *empty* app backed by their own browser storage.

### Consequences
- Never commit a real resume, `.json` backup, or exported PDF to the repo — `.gitignore` excludes `*.pdf` and `jsh-backup*.json` as a guard.

---

## Action Items

- [x] `.github/workflows/deploy.yml` - Owner: Waypoint
- [x] Enable Pages with `gh api -X POST repos/jam903/job-search-harness/pages -f build_type=workflow` - Owner: Waypoint
- [ ] Answer QST-PAGES-PLAN only if Pages enablement was refused - Owner: Jana Mourad

---

## Iterations

### Iteration 1 (2026-12-02)
- Trigger: initial draft from the human's founding request
- Contributors: Waypoint (Claude Opus 5.5)
- Changes: deploy path + privacy reasoning recorded
- Outcome: Draft

### Iteration 2 (2026-12-02)
- Trigger: `gh api -X POST repos/jam903/job-search-harness/pages -f build_type=workflow` → HTTP 422 (plan does not support Pages on private repos)
- Contributors: Jana Mourad (answer), Waypoint (Claude Opus 5.5)
- Changes: QST-PAGES-PLAN answered B; repo visibility changed private → public; Pages enabled. The repo-was-private premise in the title and Explicitation is now historical — the privacy argument (no personal data in the repo) is what carries the decision.
- Outcome: Draft → Accepted

---

## Links

- Related ADRs: [0001](0001-architecture-typescript-spa-with-localstorage-on-github-pages.md), [0003](0003-resume-tailoring-and-pdf-export.md)
- Related code: `.github/workflows/deploy.yml`, `vite.config.ts`
