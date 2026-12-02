import type { AppState } from '../types';

export type Tab = 'profile' | 'jobs' | 'resume' | 'careers' | 'tracker';

export interface Ctx {
  state: AppState;
  /** Mutate state, persist, and (by default) re-render the current view. */
  commit: (mutate: (s: AppState) => void, rerender?: boolean) => void;
  go: (tab: Tab, params?: Record<string, string>) => void;
  params: Record<string, string>;
  toast: (msg: string) => void;
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function money(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n) || n === 0) return '—';
  return '$' + Math.round(n).toLocaleString('en-US');
}

export function pct(r: number | null | undefined, digits = 0): string {
  return r == null ? '—' : `${(r * 100).toFixed(digits)}%`;
}

export function splitList(s: string): string[] {
  return s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function lines(s: string): string[] {
  return s
    .split('\n')
    .map((x) => x.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export function num(s: string): number | null {
  const cleaned = s.replace(/[$,\s]/g, '').replace(/k$/i, '000');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function $(root: ParentNode, sel: string): HTMLElement {
  const el = root.querySelector(sel);
  if (!el) throw new Error(`missing element ${sel}`);
  return el as HTMLElement;
}

export function val(root: ParentNode, sel: string): string {
  return ($(root, sel) as HTMLInputElement).value;
}

export function scoreClass(score: number): string {
  return score >= 75 ? 'good' : score >= 50 ? 'ok' : 'low';
}

export function bar(label: string, ratio: number): string {
  const w = Math.round(Math.max(0, Math.min(1, ratio)) * 100);
  return `<div class="bar-row"><span class="bar-label">${esc(label)}</span><span class="bar"><span style="width:${w}%"></span></span><span class="bar-val">${w}%</span></div>`;
}

export function chips(items: string[], cls = ''): string {
  if (!items.length) return '<span class="muted">none</span>';
  return items.map((i) => `<span class="chip ${cls}">${esc(i)}</span>`).join(' ');
}
