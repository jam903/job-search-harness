import { describe, expect, it } from 'vitest';
import { DEFAULT_MATCH_WEIGHTS, salaryFit, scoreJob } from '../src/lib/matching';
import { findSkills } from '../src/lib/text';
import { job, profile } from './fixtures';

describe('skill recognition', () => {
  it('does not mistake "Java" for JavaScript or "C" for C++', () => {
    const text = 'We use JavaScript and C++ daily.';
    expect(findSkills(text, ['java', 'javascript', 'c', 'c++'])).toEqual(['javascript', 'c++']);
  });

  it('counts common aliases as the canonical skill (JS, Postgres, k8s)', () => {
    const text = 'Stack: JS, Postgres, k8s.';
    expect(findSkills(text, ['javascript', 'postgresql', 'kubernetes']).sort()).toEqual(
      ['javascript', 'kubernetes', 'postgresql'],
    );
  });

  it('matches skills at the end of a sentence ("...in Python.")', () => {
    expect(findSkills('Write services in Python.', ['python'])).toEqual(['python']);
  });

  it('ignores lowercase single letters in prose but catches "C" and "R" written as skills', () => {
    expect(findSkills('a c b r', ['c', 'r'])).toEqual([]);
    expect(findSkills('Experience with R and C required', ['c', 'r']).sort()).toEqual(['c', 'r']);
  });
});

describe('salary fit', () => {
  it('treats an unlisted salary as neutral, not as a mismatch', () => {
    expect(salaryFit(null, null, 90000, 120000)).toBe(0.5);
  });
  it('is 0 when the top of the range is below my minimum', () => {
    expect(salaryFit(60000, 80000, 90000, 120000)).toBe(0);
  });
  it('is 1 when the range reaches my target', () => {
    expect(salaryFit(100000, 130000, 90000, 120000)).toBe(1);
  });
  it('interpolates between minimum and target', () => {
    expect(salaryFit(null, 105000, 90000, 120000)).toBeCloseTo(0.5);
  });
  it('handles a target below the minimum (user typo) without dividing by zero', () => {
    expect(salaryFit(null, 95000, 100000, 80000)).toBe(0);
    expect(salaryFit(null, 100000, 100000, 80000)).toBe(1);
  });
});

describe('scoreJob', () => {
  it('ranks a job that fits skills, pay and interests above one that does not', () => {
    const p = profile();
    const good = job({
      description: 'Build healthcare dashboards with React, TypeScript and SQL.',
      salaryMin: 110000,
      salaryMax: 140000,
    });
    const poor = job({
      description: 'Maintain Java and Kubernetes infrastructure on AWS.',
      salaryMin: 60000,
      salaryMax: 75000,
    });
    const g = scoreJob(good, p, DEFAULT_MATCH_WEIGHTS);
    const b = scoreJob(poor, p, DEFAULT_MATCH_WEIGHTS);
    expect(g.score).toBeGreaterThan(b.score);
    expect(g.matchedSkills.sort()).toEqual(['react', 'sql', 'typescript']);
    expect(b.missingSkills).toEqual(expect.arrayContaining(['java', 'kubernetes', 'aws']));
  });

  it('respects weights: salary-only weighting ignores skills entirely', () => {
    const p = profile();
    const j = job({ description: 'Rust and Go only.', salaryMin: 130000, salaryMax: 150000 });
    expect(scoreJob(j, p, { skills: 0, salary: 100, interests: 0 }).score).toBe(100);
  });

  it('gives an empty profile a neutral score rather than crashing', () => {
    const j = job({ description: 'Python role' });
    const r = scoreJob(j, profile({ skills: [], interests: [], salaryMin: 0, salaryTarget: 0 }), DEFAULT_MATCH_WEIGHTS);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});
