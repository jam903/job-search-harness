# Job Search Harness

A personal job-search workbench: a single-page TypeScript app with **no backend** — all data lives in your browser's localStorage.

**Live site:** https://jam903.github.io/job-search-harness/

| Module | What it does | Decision record |
|---|---|---|
| **Profile** | Master resume (skills, experience, education), salary min/target, interests, match weights | [ADR-0001](docs/adr/0001-architecture-typescript-spa-with-localstorage-on-github-pages.md) |
| **Job Matching** | Paste a posting → 0–100 score from skills, salary fit, and interests, with matched skills and gaps | [ADR-0002](docs/adr/0002-job-matching-scoring-model.md) |
| **Resume Tailoring** | Reorders skills/bullets for a job, shows keyword coverage, **exports an ATS-readable PDF** | [ADR-0003](docs/adr/0003-resume-tailoring-and-pdf-export.md) |
| **Career Explorer** | Ranks career paths by your weighting of salary, stability, and growth; editable data | [ADR-0004](docs/adr/0004-career-exploration-data-and-scoring.md) |
| **Application Tracker** | Status pipeline with history; response/interview/offer rates by source and match score; CSV export | [ADR-0005](docs/adr/0005-application-tracker-and-outcome-analytics.md) |

Deployment and privacy reasoning: [ADR-0006](docs/adr/0006-deployment-and-privacy-private-repo-public-pages-site.md).

## Privacy

The site is public, but it holds **no personal data** — whatever you enter stays in the browser you enter it in. Use **Export backup** (top right) regularly; clearing site data erases everything. Never commit backups, exported PDFs, or CSVs (they're git-ignored).

## Develop

```bash
npm install
npm run dev      # http://localhost:5173/job-search-harness/
npm run check    # type-check + tests + production build (the verification gate)
```

Pushing to `main` runs the same gate in GitHub Actions and deploys to Pages.

## How this repo is run

This repo is built from [ADRs4AI/human-ai-collaboration-template-A](https://github.com/ADRs4AI/human-ai-collaboration-template-A): decisions live in `docs/adr/` as question cards (QST) with recommendations, and the human answers in the `ANS:` slots. See `CLAUDE.md` for the house rules and `docs/inbox/ONBOARDING.md` for crew onboarding.

```bash
grep -rn 'Status: unanswered' docs/adr/ --exclude-dir=templates   # questions awaiting your answer
```
