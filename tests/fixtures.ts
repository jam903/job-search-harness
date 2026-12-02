import type { Application, Job, Profile, Status } from '../src/types';
import { emptyProfile } from '../src/storage';

export function profile(over: Partial<Profile> = {}): Profile {
  return {
    ...emptyProfile(),
    name: 'Test Person',
    skills: ['Python', 'TypeScript', 'React', 'SQL'],
    interests: ['healthcare'],
    salaryMin: 90000,
    salaryTarget: 120000,
    ...over,
  };
}

export function job(over: Partial<Job> = {}): Job {
  return {
    id: 'j1',
    title: 'Software Engineer',
    company: 'Acme',
    location: '',
    url: '',
    salaryMin: null,
    salaryMax: null,
    description: '',
    addedAt: '2026-12-01',
    ...over,
  };
}

let n = 0;
export function app(steps: Array<[Status, string]>, over: Partial<Application> = {}): Application {
  const last = steps[steps.length - 1];
  return {
    id: `a${++n}`,
    jobId: null,
    company: 'Co',
    title: 'Role',
    source: 'LinkedIn',
    status: last[0],
    history: steps.map(([status, date]) => ({ status, date })),
    matchScore: null,
    notes: '',
    ...over,
  };
}
