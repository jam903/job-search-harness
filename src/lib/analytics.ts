// Application outcome analytics — ADR-0005 (QST-OUTCOME-METRICS, provisional answer B).
import type { Application, Status } from '../types';

const RESPONSE: Status[] = ['screening', 'interview', 'offer', 'rejected'];
const INTERVIEW: Status[] = ['interview', 'offer'];
export const STALE_DAYS = 30;

export interface Rates {
  submitted: number;
  responseRate: number | null; // null when nothing submitted
  interviewRate: number | null;
  offerRate: number | null;
}

export interface BreakdownRow extends Rates {
  key: string;
}

export interface Analytics extends Rates {
  total: number;
  byStatus: Record<Status, number>;
  medianDaysToResponse: number | null;
  bySource: BreakdownRow[];
  byScoreBucket: BreakdownRow[];
}

function reached(app: Application, statuses: Status[]): boolean {
  return app.status !== 'saved' && (statuses.includes(app.status) || app.history.some((h) => statuses.includes(h.status)));
}

/** Submitted = anything that has left "saved" (withdrawn-before-applying still counts if it was applied). */
export function isSubmitted(app: Application): boolean {
  return app.history.some((h) => h.status === 'applied') || (app.status !== 'saved' && app.status !== 'withdrawn');
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

export function daysToResponse(app: Application): number | null {
  const applied = app.history.find((h) => h.status === 'applied');
  const resp = app.history.find((h) => RESPONSE.includes(h.status));
  if (!applied || !resp) return null;
  return Math.max(0, daysBetween(applied.date, resp.date));
}

function rates(apps: Application[]): Rates {
  const sub = apps.filter(isSubmitted);
  const n = sub.length;
  const pct = (k: number) => (n ? k / n : null);
  return {
    submitted: n,
    responseRate: pct(sub.filter((a) => reached(a, RESPONSE)).length),
    interviewRate: pct(sub.filter((a) => reached(a, INTERVIEW)).length),
    offerRate: pct(sub.filter((a) => reached(a, ['offer'])).length),
  };
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function scoreBucket(score: number | null): string {
  if (score == null) return 'unscored';
  if (score >= 75) return '≥75';
  if (score >= 50) return '50–74';
  return '<50';
}

function groupBy(apps: Application[], key: (a: Application) => string, order?: string[]): BreakdownRow[] {
  const groups = new Map<string, Application[]>();
  for (const a of apps) {
    const k = key(a);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  const rows = [...groups.entries()].map(([k, g]) => ({ key: k, ...rates(g) })).filter((r) => r.submitted > 0);
  if (order) return rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return rows.sort((a, b) => b.submitted - a.submitted || a.key.localeCompare(b.key));
}

export function computeAnalytics(apps: Application[]): Analytics {
  const byStatus = Object.fromEntries(
    (['saved', 'applied', 'screening', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'] as Status[]).map(
      (s) => [s, apps.filter((a) => a.status === s).length],
    ),
  ) as Record<Status, number>;
  const days = apps.map(daysToResponse).filter((d): d is number => d != null);
  return {
    total: apps.length,
    byStatus,
    ...rates(apps),
    medianDaysToResponse: median(days),
    bySource: groupBy(apps, (a) => a.source.trim() || 'unspecified'),
    byScoreBucket: groupBy(apps, (a) => scoreBucket(a.matchScore), ['≥75', '50–74', '<50', 'unscored']),
  };
}

/** Applications still "applied" with no change for STALE_DAYS — suggest marking as ghosted. */
export function staleApplications(apps: Application[], today: string): Application[] {
  return apps.filter((a) => {
    if (a.status !== 'applied') return false;
    const last = a.history[a.history.length - 1];
    return last != null && daysBetween(last.date, today) >= STALE_DAYS;
  });
}
