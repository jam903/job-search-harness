// Job match scoring — ADR-0002 (QST-MATCH-FORMULA, provisional answer B).
import type { Job, MatchWeights, Profile } from '../types';
import { SKILL_LEXICON, containsPhrase, findSkills, uniqueCanonical } from './text';

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = { skills: 50, salary: 30, interests: 20 };

export interface MatchResult {
  score: number; // 0..100, rounded
  components: { skills: number; salary: number; interests: number }; // each 0..1
  matchedSkills: string[];
  missingSkills: string[];
  interestHits: string[];
}

/** 0..1. Missing salary info is neutral (0.5): absence of data is not a mismatch. */
export function salaryFit(
  jobMin: number | null,
  jobMax: number | null,
  wantMin: number,
  wantTarget: number,
): number {
  const top = jobMax ?? jobMin;
  if (top == null || (wantMin <= 0 && wantTarget <= 0)) return 0.5;
  const floor = wantMin > 0 ? wantMin : wantTarget;
  const target = Math.max(wantTarget, floor);
  if (top < floor) return 0;
  if (top >= target) return 1;
  return (top - floor) / (target - floor);
}

export function scoreJob(job: Job, profile: Profile, weights: MatchWeights): MatchResult {
  const text = `${job.title}\n${job.description}`;
  const mine = uniqueCanonical(profile.skills);
  const recognized = findSkills(text, [...mine, ...SKILL_LEXICON]);
  const mineSet = new Set(mine);
  const matchedSkills = recognized.filter((s) => mineSet.has(s));
  const missingSkills = recognized.filter((s) => !mineSet.has(s));

  const skills = recognized.length ? matchedSkills.length / recognized.length : 0.5;
  const salary = salaryFit(job.salaryMin, job.salaryMax, profile.salaryMin, profile.salaryTarget);

  const interests = profile.interests.map((i) => i.trim()).filter(Boolean);
  const interestHits = interests.filter((i) => containsPhrase(text, i));
  const interestScore = interests.length ? Math.min(1, interestHits.length / 2) : 0.5;

  const wSum = weights.skills + weights.salary + weights.interests;
  const raw =
    wSum > 0
      ? (weights.skills * skills + weights.salary * salary + weights.interests * interestScore) / wSum
      : 0;

  return {
    score: Math.round(raw * 100),
    components: { skills, salary, interests: interestScore },
    matchedSkills,
    missingSkills,
    interestHits,
  };
}
