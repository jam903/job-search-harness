// Single versioned localStorage document — ADR-0001 (QST-STORAGE-SHAPE, provisional answer A).
import type { AppState, Profile } from './types';
import { DEFAULT_MATCH_WEIGHTS } from './lib/matching';
import { DEFAULT_CAREER_WEIGHTS, seedCareers } from './lib/careers';

export const STORAGE_KEY = 'jsh:v1';

export function emptyProfile(): Profile {
  return {
    name: '',
    email: '',
    phone: '',
    location: '',
    links: '',
    summary: '',
    skills: [],
    interests: [],
    salaryMin: 0,
    salaryTarget: 0,
    experience: [],
    education: [],
  };
}

export function defaultState(): AppState {
  return {
    version: 1,
    profile: emptyProfile(),
    matchWeights: { ...DEFAULT_MATCH_WEIGHTS },
    jobs: [],
    applications: [],
    careers: seedCareers(),
    careerWeights: { ...DEFAULT_CAREER_WEIGHTS },
  };
}

/** Merge a parsed (possibly partial/older) document onto defaults. Throws on wrong version. */
export function normalizeState(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') throw new Error('Not a Job Search Harness backup.');
  const r = raw as Partial<AppState> & { version?: unknown };
  if (r.version !== 1) throw new Error(`Unsupported backup version: ${String(r.version)}`);
  const d = defaultState();
  return {
    version: 1,
    profile: { ...d.profile, ...(r.profile ?? {}) },
    matchWeights: { ...d.matchWeights, ...(r.matchWeights ?? {}) },
    jobs: Array.isArray(r.jobs) ? r.jobs : [],
    applications: Array.isArray(r.applications) ? r.applications : [],
    careers: Array.isArray(r.careers) && r.careers.length ? r.careers : d.careers,
    careerWeights: { ...d.careerWeights, ...(r.careerWeights ?? {}) },
  };
}

export function loadState(storage: Storage = localStorage): AppState {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? normalizeState(JSON.parse(text)) : defaultState();
  } catch (err) {
    console.error('Could not load saved data; starting fresh.', err);
    return defaultState();
  }
}

export function saveState(state: AppState, storage: Storage = localStorage): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
