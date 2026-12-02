// @vitest-environment jsdom
// End-to-end smoke test of the real UI wiring: fill profile → add job → see score →
// track it → tailor → change status → analytics update. Catches broken selectors/handlers
// that the pure-logic tests cannot.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { STORAGE_KEY } from '../src/storage';

function setInput(sel: string, value: string) {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(sel);
  if (!el) throw new Error(`no ${sel}`);
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
function click(sel: string) {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`no ${sel}`);
  el.click();
}
function submit(sel: string) {
  const form = document.querySelector<HTMLFormElement>(sel)!;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!);

describe('app smoke test', () => {
  beforeAll(async () => {
    const html = readFileSync('index.html', 'utf8');
    document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));
    window.confirm = () => true;
    window.scrollTo = () => {};
    await import('../src/main');
  });

  it('saves a profile', () => {
    setInput('[name=name]', 'Pat Example');
    setInput('[name=skills]', 'Python, SQL, React');
    setInput('[name=interests]', 'healthcare');
    setInput('[name=salaryMin]', '80000');
    setInput('[name=salaryTarget]', '110k');
    click('#add-exp');
    // typed fields survive adding an experience block
    expect((document.querySelector('[name=name]') as HTMLInputElement).value).toBe('Pat Example');
    setInput('[data-exp] [data-f=title]', 'Analyst Intern');
    setInput('[data-exp] [data-f=bullets]', '- Built SQL reports\n- Planned events');
    submit('#profile-form');
    const s = stored();
    expect(s.profile.salaryTarget).toBe(110000);
    expect(s.profile.experience[0].bullets).toEqual(['Built SQL reports', 'Planned events']);
  });

  it('adds and scores a job, then tracks it exactly once', () => {
    click('[data-tab=jobs]');
    setInput('#job-form [name=title]', 'Data Analyst');
    setInput('#job-form [name=company]', 'HealthCo');
    setInput('#job-form [name=salaryMax]', '120000');
    setInput('#job-form [name=description]', 'Healthcare analytics with SQL, Python and Tableau.');
    submit('#job-form');
    expect(document.querySelectorAll('.job')).toHaveLength(1);
    expect(Number(document.querySelector('.job .score')!.textContent)).toBeGreaterThan(50);
    click('[data-track]');
    expect(stored().applications).toHaveLength(1); // not duplicated by stacked listeners
    expect((document.querySelector('[data-track]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('tailors the resume for that job and shows the Tableau gap', () => {
    click('[data-tailor]');
    expect(document.querySelector('#tailor-out')!.textContent).toContain('tableau');
    expect(document.querySelector('#dl-pdf')).not.toBeNull();
  });

  it('records a status change in history and updates analytics', () => {
    click('[data-tab=tracker]');
    setInput('tr[data-id] [data-f=status]', 'interview');
    const app = stored().applications[0];
    expect(app.status).toBe('interview');
    expect(app.history.map((h: { status: string }) => h.status)).toEqual(['saved', 'applied', 'interview']);
    expect(document.querySelector('.stats')!.textContent).toContain('100%');
  });

  it('ranks careers and re-ranks when weights change', () => {
    click('[data-tab=careers]');
    const first = () => document.querySelector('tbody tr td:nth-child(2)')!.textContent;
    setInput('#cw [name=salary]', '5');
    setInput('#cw [name=stability]', '0');
    setInput('#cw [name=growth]', '0');
    expect(first()).toContain('Computer & Information Systems Manager');
  });
});

describe('Regression tests', () => {
  it('follows hash-only navigation such as back/forward or an edited URL (fixes deep-link bug)', () => {
    // Bug: the hash was read once at startup; navigating from .../#jobs to .../#tracker
    // in the same tab left the old view on screen. Found by the Chrome E2E script
    // (scripts/ephemeral/2026-12-02-browser-e2e.mjs), fixed with a hashchange listener in main.ts.
    location.hash = '#tracker';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(document.querySelector('[data-tab=tracker]')!.classList.contains('active')).toBe(true);
    expect(document.querySelector('#app-form')).not.toBeNull();
  });

  it('jumping a tracked job from "saved" straight to "interview" still yields a days-to-response figure', () => {
    // Bug: the table status change skipped the implicit "applied" step, so the history had no
    // applied date and "median days to response" showed "—" (seen in the E2E tracker screenshot).
    const median = () =>
      [...document.querySelectorAll('.stat')].find((s) => s.textContent!.includes('median days'))!.querySelector('span')!.textContent;
    expect(median()).toBe('0'); // same-day applied → interview from the earlier step
  });
});
