import './style.css';
import { loadState, normalizeState, saveState, today } from './storage';
import type { AppState } from './types';
import type { Ctx, Tab } from './ui/dom';
import { renderProfile } from './ui/profile';
import { renderJobs } from './ui/jobs';
import { renderResume } from './ui/resume';
import { renderCareers } from './ui/careers';
import { renderTracker } from './ui/tracker';

const TABS: Array<[Tab, string]> = [
  ['profile', 'Profile'],
  ['jobs', 'Job Matching'],
  ['resume', 'Resume Tailoring'],
  ['careers', 'Career Explorer'],
  ['tracker', 'Application Tracker'],
];
const VIEWS: Record<Tab, (root: HTMLElement, ctx: Ctx) => void> = {
  profile: renderProfile,
  jobs: renderJobs,
  resume: renderResume,
  careers: renderCareers,
  tracker: renderTracker,
};

let state: AppState = loadState();
let current: Tab = 'profile';
let params: Record<string, string> = {};

const app = document.getElementById('app')!;
const nav = document.getElementById('tabs')!;

function toast(msg: string): void {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function commit(mutate: (s: AppState) => void, rerender = true): void {
  mutate(state);
  try {
    saveState(state);
  } catch (err) {
    toast('Could not save — browser storage may be full or disabled.');
    console.error(err);
  }
  if (rerender) render();
}

function go(tab: Tab, p: Record<string, string> = {}): void {
  current = tab;
  params = p;
  history.replaceState(null, '', `#${tab}`);
  render();
  window.scrollTo({ top: 0 });
}

function render(): void {
  nav.innerHTML = TABS.map(
    ([id, label]) => `<button type="button" data-tab="${id}" class="tab${id === current ? ' active' : ''}" aria-current="${id === current ? 'page' : 'false'}">${label}</button>`,
  ).join('');
  // On phones the tab row scrolls horizontally; keep the active tab visible.
  // (Optional-call: jsdom has no scrollIntoView.)
  nav.querySelector<HTMLElement>('.active')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  // Fresh container per render: views attach listeners to their root, and reusing
  // #app would stack duplicate handlers (one click → N actions).
  const view = document.createElement('div');
  app.replaceChildren(view);
  VIEWS[current](view, { state, commit, go, params, toast });
}

nav.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tab]');
  if (btn) go(btn.dataset.tab as Tab);
});

document.getElementById('export-backup')!.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jsh-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById('import-backup')!.addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const next = normalizeState(JSON.parse(await file.text()));
    if (!confirm('Replace ALL current data with this backup?')) return;
    state = next;
    saveState(state);
    toast('Backup imported.');
    render();
  } catch (err) {
    alert(`Import failed: ${(err as Error).message}`);
  } finally {
    input.value = '';
  }
});

const fromHash = location.hash.slice(1) as Tab;
if (fromHash in VIEWS) current = fromHash;
render();

// Follow hash-only navigation (back/forward, edited URL, in-page #links). Without this,
// changing #careers → #tracker in the address bar did nothing (found by browser E2E).
window.addEventListener('hashchange', () => {
  const t = location.hash.slice(1) as Tab;
  if (t in VIEWS && t !== current) {
    current = t;
    params = {};
    render();
  }
});
