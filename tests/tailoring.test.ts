import { describe, expect, it } from 'vitest';
import { extractKeywords, tailorResume } from '../src/lib/tailoring';
import { profile } from './fixtures';

const JD = `Data Analyst — Healthcare
We are looking for an analyst who knows SQL and Python and can build dashboards in Tableau.
You will partner with clinicians to build dashboards that improve patient outcomes.
Dashboards and reporting are central to the role.`;

const resume = profile({
  skills: ['React', 'Python', 'Excel', 'SQL'],
  experience: [
    {
      id: 'e1',
      title: 'Intern',
      company: 'Clinic',
      start: '2025',
      end: '2025',
      bullets: [
        'Organized team offsites',
        'Built React components for an internal tool',
        'Wrote SQL and Python scripts to automate patient reporting dashboards',
      ],
    },
  ],
});

describe('extractKeywords', () => {
  it('finds lexicon skills even when the profile lacks them', () => {
    const kw = extractKeywords(JD, resume.skills);
    expect(kw.skills).toEqual(expect.arrayContaining(['sql', 'python', 'tableau']));
  });
  it('surfaces repeated non-skill terms like "dashboards"', () => {
    expect(extractKeywords(JD, resume.skills).terms).toContain('dashboards');
  });
});

describe('tailorResume', () => {
  it('puts job-relevant skills first without dropping any', () => {
    const t = tailorResume(resume, JD);
    expect(t.skills.slice(0, 2)).toEqual(['Python', 'SQL']);
    expect([...t.skills].sort()).toEqual([...resume.skills].sort());
  });

  it('moves the most relevant bullet to the top and keeps ties in original order', () => {
    const t = tailorResume(resume, JD);
    expect(t.experience[0].bullets[0]).toMatch(/SQL and Python/);
    expect(t.experience[0].bullets.slice(1)).toEqual(['Organized team offsites', 'Built React components for an internal tool']);
  });

  it('hides (never deletes) low-relevance bullets when a cap is set', () => {
    const t = tailorResume(resume, JD, { maxBulletsPerRole: 1 });
    expect(t.experience[0].bullets).toHaveLength(1);
    expect(t.experience[0].hiddenBullets).toHaveLength(2);
    expect(resume.experience[0].bullets).toHaveLength(3); // master resume untouched
  });

  it('reports Tableau as a coverage gap and the rest as covered', () => {
    const t = tailorResume(resume, JD);
    expect(t.coverage.missing).toEqual(['tableau']);
    expect(t.coverage.matched).toEqual(expect.arrayContaining(['sql', 'python']));
    expect(t.coverage.pct).toBe(67);
  });
});

describe('PDF export', () => {
  it('produces a text-based (ATS-readable) PDF that paginates long resumes', async () => {
    const { buildResumePdf, resumeFileName } = await import('../src/lib/pdf');
    const long = profile({
      experience: Array.from({ length: 12 }, (_, i) => ({
        id: `e${i}`, title: `Role ${i}`, company: 'Co', start: '2020', end: '2021',
        bullets: Array.from({ length: 6 }, (_, k) => `Delivered SQL project ${i}-${k} that improved reporting accuracy`),
      })),
    });
    const doc = buildResumePdf(tailorResume(long, JD));
    const raw = doc.output();
    expect(raw.startsWith('%PDF')).toBe(true);
    expect(raw).toContain('(Test Person)'); // real text object, not an image
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(resumeFileName('Pat O\'Neil', 'Acme, Inc.')).toBe('Pat ONeil - Acme Inc.pdf');
  });
});
