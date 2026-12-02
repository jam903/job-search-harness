// Deterministic resume tailoring — ADR-0003 (QST-TAILOR-ENGINE, provisional answer C: local now).
// Never invents content: it only reorders, optionally hides low-relevance bullets,
// and reports which job keywords the resume does / does not cover.
import type { Experience, Profile } from '../types';
import { SKILL_LEXICON, containsPhrase, findSkills, tokenize, uniqueCanonical } from './text';

export interface JobKeywords {
  skills: string[]; // recognized skills, canonical
  terms: string[]; // other frequent content words
}

export interface TailoredExperience extends Omit<Experience, 'bullets'> {
  bullets: string[];
  hiddenBullets: string[];
}

export interface TailoredResume {
  profile: Profile;
  skills: string[]; // job-relevant first
  experience: TailoredExperience[];
  keywords: JobKeywords;
  coverage: { matched: string[]; missing: string[]; pct: number };
}

export interface TailorOptions {
  /** Keep at most N bullets per role (most relevant first). 0 = keep all. */
  maxBulletsPerRole?: number;
  /** Number of frequent non-skill terms to extract. */
  termCount?: number;
}

export function extractKeywords(jobDescription: string, profileSkills: string[], termCount = 10): JobKeywords {
  const skills = findSkills(jobDescription, [...uniqueCanonical(profileSkills), ...SKILL_LEXICON]);
  const skillWords = new Set(skills.flatMap((s) => s.split(/\s+/)));
  const counts = new Map<string, number>();
  for (const t of tokenize(jobDescription)) {
    if (skillWords.has(t)) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const terms = [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, termCount)
    .map(([t]) => t);
  return { skills, terms };
}

/** Relevance of one bullet: skill hits count double, term hits single. */
export function bulletRelevance(bullet: string, kw: JobKeywords): number {
  const skillHits = findSkills(bullet, kw.skills).length;
  const termHits = kw.terms.filter((t) => containsPhrase(bullet, t)).length;
  return skillHits * 2 + termHits;
}

export function tailorResume(profile: Profile, jobDescription: string, opts: TailorOptions = {}): TailoredResume {
  const keywords = extractKeywords(jobDescription, profile.skills, opts.termCount ?? 10);
  const relevant = new Set(keywords.skills);

  // Skills: job-relevant first (in profile order), then the rest. Original casing is kept.
  const withCanon = profile.skills.map((s) => ({ s, canon: uniqueCanonical([s])[0] ?? '' }));
  const skills = [
    ...withCanon.filter((x) => relevant.has(x.canon)),
    ...withCanon.filter((x) => !relevant.has(x.canon)),
  ].map((x) => x.s);

  const max = opts.maxBulletsPerRole ?? 0;
  const experience: TailoredExperience[] = profile.experience.map((e) => {
    const ranked = e.bullets
      .map((b, i) => ({ b, i, r: bulletRelevance(b, keywords) }))
      .sort((a, b) => b.r - a.r || a.i - b.i); // stable: ties keep original order
    const keep = max > 0 ? ranked.slice(0, max) : ranked;
    const hide = max > 0 ? ranked.slice(max) : [];
    return { ...e, bullets: keep.map((x) => x.b), hiddenBullets: hide.map((x) => x.b) };
  });

  // Coverage: which job skills appear anywhere in the visible tailored resume?
  const resumeText = [
    profile.summary,
    skills.join(', '),
    ...experience.flatMap((e) => [e.title, ...e.bullets]),
  ].join('\n');
  const present = new Set(findSkills(resumeText, keywords.skills));
  const matched = keywords.skills.filter((s) => present.has(s));
  const missing = keywords.skills.filter((s) => !present.has(s));
  const pct = keywords.skills.length ? Math.round((matched.length / keywords.skills.length) * 100) : 0;

  return { profile, skills, experience, keywords, coverage: { matched, missing, pct } };
}
