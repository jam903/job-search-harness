import { describe, expect, it } from 'vitest';
import { rankCareers, seedCareers } from '../src/lib/careers';
import { STORAGE_KEY, defaultState, loadState, normalizeState, saveState } from '../src/storage';
import type { CareerPath } from '../src/types';

const path = (title: string, medianSalary: number, growthPct: number, stability: number): CareerPath => ({
  id: title,
  title,
  medianSalary,
  growthPct,
  stability,
  notes: '',
  custom: true,
});

describe('rankCareers', () => {
  const paths = [path('HighPay', 200000, 0, 1), path('FastGrowth', 80000, 30, 3), path('Steady', 100000, 5, 5)];

  it('changes the top pick when the user changes what they value', () => {
    expect(rankCareers(paths, { salary: 1, stability: 0, growth: 0 })[0].path.title).toBe('HighPay');
    expect(rankCareers(paths, { salary: 0, stability: 0, growth: 1 })[0].path.title).toBe('FastGrowth');
    expect(rankCareers(paths, { salary: 0, stability: 1, growth: 0 })[0].path.title).toBe('Steady');
  });

  it('keeps scores within 0–100 even with all weights at zero', () => {
    for (const r of rankCareers(paths, { salary: 0, stability: 0, growth: 0 })) expect(r.score).toBe(0);
  });

  it('seed data is well-formed (stability 1–5, positive pay)', () => {
    for (const c of seedCareers()) {
      expect(c.stability).toBeGreaterThanOrEqual(1);
      expect(c.stability).toBeLessThanOrEqual(5);
      expect(c.medianSalary).toBeGreaterThan(0);
    }
  });
});

class MemStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

describe('storage', () => {
  it('round-trips state through localStorage', () => {
    const s = defaultState();
    s.profile.name = 'Round Trip';
    const mem = new MemStorage();
    saveState(s, mem);
    expect(loadState(mem).profile.name).toBe('Round Trip');
  });

  it('starts fresh (instead of crashing) when stored data is corrupt', () => {
    const mem = new MemStorage();
    mem.setItem(STORAGE_KEY, '{not json');
    expect(loadState(mem).jobs).toEqual([]);
  });

  it('rejects a backup from an unknown version on import', () => {
    expect(() => normalizeState({ version: 99 })).toThrow(/version/);
  });

  it('fills fields missing from an older backup with defaults', () => {
    const s = normalizeState({ version: 1, profile: { name: 'Old' } });
    expect(s.profile.name).toBe('Old');
    expect(s.profile.skills).toEqual([]);
    expect(s.careers.length).toBeGreaterThan(0);
  });
});
