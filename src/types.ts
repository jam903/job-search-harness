// Domain types. The whole app state is one versioned document (ADR-0001, QST-STORAGE-SHAPE).

export interface Experience {
  id: string;
  title: string;
  company: string;
  start: string; // free text, e.g. "Jun 2024"
  end: string; // free text, e.g. "Present"
  bullets: string[];
}

export interface Education {
  id: string;
  school: string;
  degree: string;
  year: string;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  skills: string[];
  interests: string[];
  salaryMin: number; // annual, USD
  salaryTarget: number; // annual, USD
  experience: Experience[];
  education: Education[];
}

export interface MatchWeights {
  skills: number;
  salary: number;
  interests: number;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  salaryMin: number | null;
  salaryMax: number | null;
  description: string;
  addedAt: string; // ISO date
}

export const STATUSES = [
  'saved',
  'applied',
  'screening',
  'interview',
  'offer',
  'rejected',
  'ghosted',
  'withdrawn',
] as const;
export type Status = (typeof STATUSES)[number];

export interface StatusChange {
  status: Status;
  date: string; // ISO date (YYYY-MM-DD)
}

export interface Application {
  id: string;
  jobId: string | null;
  company: string;
  title: string;
  source: string;
  status: Status;
  history: StatusChange[];
  matchScore: number | null; // score of the linked job at time of applying
  notes: string;
}

export interface CareerPath {
  id: string;
  title: string;
  medianSalary: number; // annual USD
  growthPct: number; // projected 10-year employment change, %
  stability: number; // 1 (volatile) .. 5 (very stable) — heuristic, see ADR-0004
  notes: string;
  custom: boolean;
}

export interface CareerWeights {
  salary: number;
  stability: number;
  growth: number;
}

export interface AppState {
  version: 1;
  profile: Profile;
  matchWeights: MatchWeights;
  jobs: Job[];
  applications: Application[];
  careers: CareerPath[];
  careerWeights: CareerWeights;
}
