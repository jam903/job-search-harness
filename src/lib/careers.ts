// Career exploration — ADR-0004 (QST-CAREER-DATA, provisional answer A).
import type { CareerPath, CareerWeights } from '../types';

export const DEFAULT_CAREER_WEIGHTS: CareerWeights = { salary: 1, stability: 1, growth: 1 };

/** Seed data. APPROXIMATE: median annual pay and projected 10-year employment change
 *  recalled from the US BLS Occupational Outlook Handbook (circa 2024–34 projections),
 *  not fetched live. Stability (1–5) is a heuristic judgment by the authoring model
 *  (layoff exposure, cyclicality, licensure/regulation). Verify at https://www.bls.gov/ooh/
 *  and edit in the app. */
const SEED: Array<[string, number, number, number, string]> = [
  ['Software Developer', 133000, 15, 4, 'Broad demand; tech layoffs cyclical'],
  ['Data Scientist', 112000, 34, 4, 'Among the fastest-growing occupations'],
  ['Information Security Analyst', 125000, 29, 5, 'Regulatory pressure keeps demand steady'],
  ['Computer & Information Research Scientist', 141000, 20, 4, 'Often requires graduate degree'],
  ['Computer & Information Systems Manager', 171000, 15, 4, 'Includes many product/engineering managers'],
  ['Operations Research Analyst', 91000, 21, 4, 'Optimization, analytics, logistics'],
  ['Actuary', 126000, 22, 5, 'Credentialed via exams; insurance is defensive'],
  ['Statistician', 104000, 8, 4, ''],
  ['Database Administrator / Architect', 123000, 4, 4, ''],
  ['Computer Systems Analyst', 104000, 9, 3, ''],
  ['Web Developer', 91000, 7, 3, ''],
  ['Web & Digital Interface (UX/UI) Designer', 98000, 7, 3, ''],
  ['Network & Computer Systems Administrator', 97000, -4, 3, 'Shrinking as infra moves to cloud'],
  ['Management Analyst (Consultant)', 101000, 9, 3, 'Project-based; sensitive to budgets'],
  ['Financial Analyst', 101000, 6, 3, 'Cyclical with markets'],
  ['Mechanical Engineer', 102000, 9, 4, ''],
  ['Electrical Engineer', 112000, 7, 4, ''],
  ['Industrial Engineer', 101000, 11, 4, ''],
  ['Biomedical Engineer', 107000, 5, 4, ''],
];

export function seedCareers(): CareerPath[] {
  return SEED.map(([title, medianSalary, growthPct, stability, notes], i) => ({
    id: `seed-${i}`,
    title,
    medianSalary,
    growthPct,
    stability,
    notes,
    custom: false,
  }));
}

export interface RankedCareer {
  path: CareerPath;
  score: number; // 0..100
  norms: { salary: number; stability: number; growth: number }; // each 0..1
}

function minMax(values: number[]): (v: number) => number {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return (v) => (hi === lo ? 1 : (v - lo) / (hi - lo));
}

export function rankCareers(paths: CareerPath[], w: CareerWeights): RankedCareer[] {
  if (!paths.length) return [];
  const nSalary = minMax(paths.map((p) => p.medianSalary));
  const nGrowth = minMax(paths.map((p) => p.growthPct));
  const wSum = w.salary + w.stability + w.growth;
  return paths
    .map((path) => {
      const norms = {
        salary: nSalary(path.medianSalary),
        stability: Math.min(1, Math.max(0, (path.stability - 1) / 4)),
        growth: nGrowth(path.growthPct),
      };
      const raw =
        wSum > 0 ? (w.salary * norms.salary + w.stability * norms.stability + w.growth * norms.growth) / wSum : 0;
      return { path, norms, score: Math.round(raw * 100) };
    })
    .sort((a, b) => b.score - a.score || a.path.title.localeCompare(b.path.title));
}
