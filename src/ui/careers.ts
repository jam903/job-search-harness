import { rankCareers, seedCareers } from '../lib/careers';
import { uid } from '../storage';
import { $, type Ctx, esc, money, num, scoreClass, val } from './dom';

let editingId: string | null = null;

export function renderCareers(root: HTMLElement, ctx: Ctx): void {
  const { state } = ctx;
  const w = state.careerWeights;
  const ranked = rankCareers(state.careers, w);
  const editing = state.careers.find((c) => c.id === editingId) ?? null;

  root.innerHTML = `
  <section class="card">
    <h2>Career explorer</h2>
    <p class="muted">Ranks career paths by what you value. Salary and growth are normalized across the list; stability is a 1–5 rating.</p>
    <p class="notice small">Seed figures are <b>approximate</b> (US BLS Occupational Outlook Handbook median pay and 10-year growth projections, recalled — not live) and stability ratings are heuristic. Verify at <a href="https://www.bls.gov/ooh/" target="_blank" rel="noopener noreferrer">bls.gov/ooh</a> and edit any row. (ADR-0004)</p>
    <form id="cw" class="grid3">
      <label>Salary <output>${w.salary}</output><input type="range" name="salary" min="0" max="5" step="1" value="${w.salary}"></label>
      <label>Stability <output>${w.stability}</output><input type="range" name="stability" min="0" max="5" step="1" value="${w.stability}"></label>
      <label>Growth <output>${w.growth}</output><input type="range" name="growth" min="0" max="5" step="1" value="${w.growth}"></label>
    </form>
  </section>

  <section class="card">
    <div class="table-wrap">
    <table>
      <thead><tr><th>#</th><th>Career path</th><th class="num">Median pay</th><th class="num">10-yr growth</th><th class="num">Stability</th><th class="num">Fit</th><th>Notes</th><th></th></tr></thead>
      <tbody>
      ${ranked
        .map(
          (r, i) => `<tr>
          <td>${i + 1}</td>
          <td>${esc(r.path.title)}${r.path.custom ? ' <span class="chip">yours</span>' : ''}</td>
          <td class="num">${money(r.path.medianSalary)}</td>
          <td class="num">${r.path.growthPct > 0 ? '+' : ''}${r.path.growthPct}%</td>
          <td class="num">${'●'.repeat(r.path.stability)}${'○'.repeat(5 - r.path.stability)}</td>
          <td class="num"><span class="score small ${scoreClass(r.score)}">${r.score}</span></td>
          <td class="muted small">${esc(r.path.notes)}</td>
          <td class="row-actions"><button type="button" class="small secondary" data-edit="${esc(r.path.id)}">Edit</button><button type="button" class="small danger" data-del="${esc(r.path.id)}">×</button></td>
        </tr>`,
        )
        .join('')}
      </tbody>
    </table>
    </div>
  </section>

  <section class="card">
    <h2>${editing ? 'Edit career path' : 'Add a career path'}</h2>
    <form id="cf" class="grid">
      <label class="span2">Title<input name="title" required value="${esc(editing?.title ?? '')}"></label>
      <label>Median pay (USD/yr)<input name="medianSalary" inputmode="numeric" required value="${editing?.medianSalary ?? ''}"></label>
      <label>Projected 10-yr growth (%)<input name="growthPct" inputmode="decimal" required value="${editing?.growthPct ?? ''}"></label>
      <label>Stability (1–5)<input name="stability" type="number" min="1" max="5" required value="${editing?.stability ?? 3}"></label>
      <label>Notes<input name="notes" value="${esc(editing?.notes ?? '')}"></label>
      <div class="span2 actions">
        <button type="submit">${editing ? 'Save changes' : 'Add path'}</button>
        ${editing ? '<button type="button" class="secondary" id="cancel">Cancel</button>' : ''}
        <button type="button" class="secondary" id="reset-seed">Restore seed list</button>
      </div>
    </form>
  </section>`;

  const cw = $(root, '#cw') as HTMLFormElement;
  cw.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    t.previousElementSibling!.textContent = t.value;
  });
  cw.addEventListener('change', () =>
    ctx.commit((s) => {
      s.careerWeights = {
        salary: Number(val(cw, '[name=salary]')),
        stability: Number(val(cw, '[name=stability]')),
        growth: Number(val(cw, '[name=growth]')),
      };
    }),
  );

  const cf = $(root, '#cf') as HTMLFormElement;
  cf.addEventListener('submit', (e) => {
    e.preventDefault();
    const entry = {
      title: val(cf, '[name=title]').trim(),
      medianSalary: num(val(cf, '[name=medianSalary]')) ?? 0,
      growthPct: Number(val(cf, '[name=growthPct]')) || 0,
      stability: Math.min(5, Math.max(1, Math.round(Number(val(cf, '[name=stability]')) || 3))),
      notes: val(cf, '[name=notes]').trim(),
    };
    const id = editingId;
    editingId = null;
    ctx.commit((s) => {
      const existing = s.careers.find((c) => c.id === id);
      if (existing) Object.assign(existing, entry, { custom: true });
      else s.careers.push({ id: uid(), custom: true, ...entry });
    });
  });

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.dataset.edit) {
      editingId = t.dataset.edit;
      ctx.commit(() => {}); // re-render into a fresh container
      document.getElementById('cf')?.scrollIntoView({ behavior: 'smooth' });
    } else if (t.dataset.del) {
      ctx.commit((s) => (s.careers = s.careers.filter((c) => c.id !== t.dataset.del)));
    } else if (t.id === 'cancel') {
      editingId = null;
      ctx.commit(() => {});
    } else if (t.id === 'reset-seed') {
      if (confirm('Restore the seed list? Your own added paths are kept; edits to seed rows are lost.'))
        ctx.commit((s) => (s.careers = [...seedCareers(), ...s.careers.filter((c) => c.custom && !c.id.startsWith('seed-'))]));
    }
  });
}
