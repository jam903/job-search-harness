import { describe, expect, it } from 'vitest';
import { computeAnalytics, daysToResponse, isSubmitted, staleApplications } from '../src/lib/analytics';
import { app } from './fixtures';

describe('outcome funnel', () => {
  const apps = [
    app([['saved', '2026-11-01']]), // never applied: excluded from rates
    app([['applied', '2026-11-01'], ['screening', '2026-11-08'], ['interview', '2026-11-15'], ['offer', '2026-11-25']], { matchScore: 82 }),
    app([['applied', '2026-11-01'], ['rejected', '2026-11-05']], { source: 'Referral', matchScore: 60 }),
    app([['applied', '2026-11-01'], ['ghosted', '2026-12-01']], { matchScore: 40 }),
    app([['applied', '2026-11-01'], ['interview', '2026-11-11'], ['rejected', '2026-11-20']], { source: 'Referral', matchScore: 78 }),
  ];
  const a = computeAnalytics(apps);

  it('counts only submitted applications in the denominators', () => {
    expect(a.total).toBe(5);
    expect(a.submitted).toBe(4);
  });

  it('a rejection after an interview still counts as an interview', () => {
    expect(a.interviewRate).toBeCloseTo(2 / 4);
  });

  it('ghosting is not a response; a rejection is', () => {
    expect(a.responseRate).toBeCloseTo(3 / 4);
    expect(a.offerRate).toBeCloseTo(1 / 4);
  });

  it('median days to first response uses the first reply, not the final outcome', () => {
    // responses at 7, 4, 10 days → median 7
    expect(a.medianDaysToResponse).toBe(7);
  });

  it('splits by source and by match-score bucket', () => {
    const ref = a.bySource.find((r) => r.key === 'Referral')!;
    expect(ref.submitted).toBe(2);
    expect(ref.interviewRate).toBeCloseTo(0.5);
    expect(a.byScoreBucket.map((r) => r.key)).toEqual(['≥75', '50–74', '<50']);
    expect(a.byScoreBucket[0].interviewRate).toBe(1);
  });

  it('reports null rates (shown as —) instead of NaN when nothing is submitted', () => {
    const empty = computeAnalytics([app([['saved', '2026-11-01']])]);
    expect(empty.responseRate).toBeNull();
    expect(empty.medianDaysToResponse).toBeNull();
  });
});

describe('submission and staleness', () => {
  it('a job withdrawn before applying is not a submission', () => {
    expect(isSubmitted(app([['saved', '2026-11-01'], ['withdrawn', '2026-11-03']]))).toBe(false);
    expect(isSubmitted(app([['applied', '2026-11-01'], ['withdrawn', '2026-11-03']]))).toBe(true);
  });

  it('days to response is null until someone replies', () => {
    expect(daysToResponse(app([['applied', '2026-11-01']]))).toBeNull();
  });

  it('flags applications with no update for 30+ days, but not recent ones', () => {
    const old = app([['applied', '2026-10-01']]);
    const recent = app([['applied', '2026-11-20']]);
    expect(staleApplications([old, recent], '2026-12-02')).toEqual([old]);
  });
});
