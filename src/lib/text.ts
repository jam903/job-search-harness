// Text utilities shared by matching (ADR-0002) and tailoring (ADR-0003).
// Deliberately simple: case-insensitive phrase matching with a small alias table.

/** Common skills recognized in job descriptions even if absent from the profile,
 *  so "missing skills" can be reported. Extend freely. */
export const SKILL_LEXICON: string[] = [
  // languages
  'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'c', 'go', 'rust', 'ruby', 'php',
  'swift', 'kotlin', 'scala', 'r', 'matlab', 'sql', 'bash', 'html', 'css',
  // frameworks / platforms
  'react', 'angular', 'vue', 'node.js', 'express', 'django', 'flask', 'fastapi', 'spring',
  '.net', 'next.js', 'graphql', 'rest', 'tailwind',
  // data / ml
  'pandas', 'numpy', 'scikit-learn', 'pytorch', 'tensorflow', 'machine learning',
  'deep learning', 'nlp', 'computer vision', 'statistics', 'data analysis', 'data visualization',
  'tableau', 'power bi', 'excel', 'spark', 'hadoop', 'airflow', 'dbt', 'etl', 'llm',
  // infra
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'linux', 'git', 'ci/cd',
  'postgresql', 'mysql', 'mongodb', 'redis', 'kafka', 'microservices',
  // practice
  'agile', 'scrum', 'testing', 'unit testing', 'system design', 'distributed systems',
  'security', 'cloud', 'api design', 'figma', 'ux research', 'product management',
  'project management', 'jira', 'a/b testing', 'communication', 'leadership', 'mentoring',
  'stakeholder management', 'cad', 'solidworks', 'embedded systems', 'robotics',
];

/** alias → canonical form */
export const ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  node: 'node.js',
  nodejs: 'node.js',
  'react.js': 'react',
  reactjs: 'react',
  'vue.js': 'vue',
  golang: 'go',
  postgres: 'postgresql',
  k8s: 'kubernetes',
  ml: 'machine learning',
  'amazon web services': 'aws',
  'google cloud': 'gcp',
  sklearn: 'scikit-learn',
  'natural language processing': 'nlp',
  'ci cd': 'ci/cd',
  cicd: 'ci/cd',
};

export const STOPWORDS = new Set(
  (
    'a an and are as at be been but by can for from has have in into is it its of on or our ' +
    'that the their them they this to was we were will with you your who what when where which ' +
    'about across all also any more most other such than then there these those through using ' +
    'within work working team teams role job position candidate candidates experience years year ' +
    'ability strong excellent required requirements preferred plus including include includes ' +
    'skills skill knowledge understanding responsibilities qualifications company opportunity ' +
    'must should may well new help join looking based both each etc per via us one two three ' +
    'equal employer benefits salary apply status every own make makes how why not are able ' +
    'environment day days'
  ).split(/\s+/),
);

export function canonicalSkill(raw: string): string {
  const s = raw.trim().toLowerCase();
  return ALIASES[s] ?? s;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

const phraseCache = new Map<string, RegExp>();

/** Whole-phrase, case-insensitive test that respects tokens like "c++", "c#", "node.js".
 *  A phrase must not be glued to letters/digits/+/# on either side, so "java" does not
 *  match inside "javascript" and "c" does not match inside "c++". */
export function containsPhrase(text: string, phrase: string): boolean {
  const p = phrase.trim().toLowerCase();
  if (!p) return false;
  let re = phraseCache.get(p);
  if (!re) {
    re = new RegExp(`(?<![a-z0-9+#.])${escapeRegExp(p)}(?![a-z0-9+#]|\\.[a-z0-9])`, 'i');
    phraseCache.set(p, re);
  }
  return re.test(text);
}

/** All aliases (plus the canonical form) that should count as `canonical`. */
function formsOf(canonical: string): string[] {
  const forms = [canonical];
  for (const [alias, target] of Object.entries(ALIASES)) if (target === canonical) forms.push(alias);
  return forms;
}

/** Returns the canonical skills from `candidates` that appear in `text`. */
export function findSkills(text: string, candidates: Iterable<string>): string[] {
  const found = new Set<string>();
  for (const c of candidates) {
    const canon = canonicalSkill(c);
    if (!canon || found.has(canon)) continue;
    // Single-letter skills ("c", "r") are too ambiguous in prose — only count them
    // when written in a clearly skill-like way (uppercase, standalone, e.g. "C" or "R,").
    if (canon.length === 1) {
      if (new RegExp(`(?<![A-Za-z0-9+#])${canon.toUpperCase()}(?![A-Za-z0-9+#'’])`).test(text)) found.add(canon);
      continue;
    }
    if (formsOf(canon).some((f) => containsPhrase(text, f))) found.add(canon);
  }
  return [...found];
}

/** Lowercased content words (stopwords and very short tokens removed). */
export function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#./-]*/g) ?? [];
  return words
    .map((w) => w.replace(/[./-]+$/, ''))
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function uniqueCanonical(skills: Iterable<string>): string[] {
  return [...new Set([...skills].map(canonicalSkill).filter(Boolean))];
}
