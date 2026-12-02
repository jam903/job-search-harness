import { computeAnalytics, daysToResponse, STALE_DAYS, staleApplications, type BreakdownRow } from '../lib/analytics';
import { scoreJob } from '../lib/matching';
import { today, uid } from '../storage';
import { STATUSES, type Application, type Status } from '../types';
import { $, type Ctx, esc, pct, val } from './dom';

const SOURCES = ['LinkedIn', 'Company website', 'Referral', 'Handshake', 'Indeed', 'Recruiter', 'Career fair', 'Other'];

function breakdownTable(title: string, rows: BreakdownRow[]): string {
  if (!rows.length) return '';
  return `<h3>${esc(title)}</h3>
  <div class="table-wrap"><table>
    <thead><tr><th></th><th class="num">Submitted</th><th class="num">Response</th><th class="num">Interview</th><th class="num">Offer</th></tr></thead>
    <tbody>${rows
      .map(
        (r) =>
          `<tr><td>${esc(r.key)}</td><td class="num">${r.submitted}</td><td class="num">${pct(r.responseRate)}</td><td class="num">${pct(r.interviewRate)}</td><td class="num">${pct(r.offerRate)}</td></tr>`,
      )
      .join('')}</tbody>
  </table></div>`;
}

function toCsv(apps: Application[]): string {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['company', 'title', 'source', 'status', 'match_score', 'applied_date', 'days_to_response', 'history', 'notes'];
  const rows = apps.map((a) =>
    [
      a.company,
      a.title,
      a.source,
      a.status,
      a.matchScore ?? '',
      a.history.find((h) => h.status === 'applied')?.date ?? '',
      daysToResponse(a) ?? '',
      a.history.map((h) => `${h.date}:${h.status}`).join(' > '),
      a.notes,
    ]
      .map(q)
      .join(','),
  );
  return [head.join(','), ...rows].join('\n');
}

export function renderTracker(root: HTMLElement, ctx: Ctx): void {
  const { state } = ctx;
  const apps = state.applications;
  const a = computeAnalytics(apps);
  const stale = staleApplications(apps, today());
  const sorted = [...apps].sort((x, y) => (y.history.at(-1)?.date ?? '').localeCompare(x.history.at(-1)?.date ?? ''));

  root.innerHTML = `
  <section class="card">
    <h2>Outcomes</h2>
    ${a.submitted < 20 ? `<p class="notice small">${a.submitted} submitted so far — rates and breakdowns are noisy below ~20 applications.</p>` : ''}
    <div class="stats">
      <div class="stat"><span>${a.submitted}</span>submitted</div>
      <div class="stat"><span>${pct(a.responseRate)}</span>response rate</div>
      <div class="stat"><span>${pct(a.interviewRate)}</span>interview rate</div>
      <div class="stat"><span>${pct(a.offerRate)}</span>offer rate</div>
      <div class="stat"><span>${a.medianDaysToResponse ?? '—'}</span>median days to response</div>
    </div>
    <div class="status-strip">${STATUSES.map((s) => `<span class="chip st-${s}">${s}: ${a.byStatus[s]}</span>`).join(' ')}</div>
    ${breakdownTable('By source', a.bySource)}
    ${breakdownTable('By match score (does the score predict interviews?)', a.byScoreBucket)}
  </section>

  ${
    stale.length
      ? `<section class="card notice">
    <b>${stale.length} application(s)</b> have been "applied" for ${STALE_DAYS}+ days with no update:
    ${stale.map((s) => `${esc(s.company)} (${esc(s.title)})`).join(', ')}.
    <button type="button" class="small" id="mark-ghosted">Mark them ghosted</button>
  </section>`
      : ''
  }

  <section class="card">
    <h2>Add application</h2>
    <form id="app-form" class="grid">
      <label>Saved job (optional)
        <select name="jobId"><option value="">—</option>${state.jobs.map((j) => `<option value="${esc(j.id)}">${esc(j.title)} · ${esc(j.company)}</option>`).join('')}</select>
      </label>
      <label>Source<input name="source" list="sources" placeholder="LinkedIn, Referral…"></label>
      <datalist id="sources">${SOURCES.map((s) => `<option value="${s}">`).join('')}</datalist>
      <label>Company<input name="company"></label>
      <label>Title<input name="title"></label>
      <label>Status<select name="status">${STATUSES.map((s) => `<option ${s === 'applied' ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Date<input name="date" type="date" value="${today()}"></label>
      <label class="span2">Notes<input name="notes"></label>
      <div class="span2 actions"><button type="submit">Add</button></div>
    </form>
  </section>

  <section class="card">
    <div class="row-between"><h2>Applications <small class="muted">(${apps.length})</small></h2>
    ${apps.length ? '<button type="button" class="secondary small" id="csv">Export CSV</button>' : ''}</div>
    ${apps.length ? '' : '<p class="empty">Nothing tracked yet. Use “Track application” on a job, or add one above.</p>'}
    <div class="table-wrap"><table class="${apps.length ? '' : 'hidden'}">
      <thead><tr><th>Company / role</th><th>Source</th><th>Status</th><th class="num">Score</th><th>History</th><th>Notes</th><th></th></tr></thead>
      <tbody>
      ${sorted
        .map(
          (x) => `<tr data-id="${esc(x.id)}">
          <td><b>${esc(x.company)}</b><br><span class="muted small">${esc(x.title)}</span></td>
          <td><input class="inline" data-f="source" list="sources" value="${esc(x.source)}"></td>
          <td><select data-f="status" class="st-${x.status}">${STATUSES.map((s) => `<option ${s === x.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
          <td class="num">${x.matchScore ?? '—'}</td>
          <td class="small muted">${x.history.map((h) => `${esc(h.date)} ${esc(h.status)}`).join('<br>')}</td>
          <td><input class="inline" data-f="notes" value="${esc(x.notes)}"></td>
          <td><button type="button" class="small danger" data-del="${esc(x.id)}">×</button></td>
        </tr>`,
        )
        .join('')}
      </tbody>
    </table></div>
  </section>`;

  const form = $(root, '#app-form') as HTMLFormElement;
  const jobSel = form.querySelector<HTMLSelectElement>('[name=jobId]')!;
  jobSel.addEventListener('change', () => {
    const j = state.jobs.find((x) => x.id === jobSel.value);
    if (j) {
      (form.querySelector('[name=company]') as HTMLInputElement).value = j.company;
      (form.querySelector('[name=title]') as HTMLInputElement).value = j.title;
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const job = state.jobs.find((x) => x.id === jobSel.value) ?? null;
    const company = val(form, '[name=company]').trim();
    const title = val(form, '[name=title]').trim();
    if (!company && !title) {
      ctx.toast('Enter a company or title.');
      return;
    }
    const status = val(form, '[name=status]') as Status;
    const date = val(form, '[name=date]') || today();
    // Record "applied" before a later status so funnel + days-to-response work.
    const history =
      status !== 'saved' && status !== 'applied' ? [{ status: 'applied' as Status, date }, { status, date }] : [{ status, date }];
    ctx.commit((s) =>
      s.applications.push({
        id: uid(),
        jobId: job?.id ?? null,
        company,
        title,
        source: val(form, '[name=source]').trim(),
        status,
        history,
        matchScore: job ? scoreJob(job, s.profile, s.matchWeights).score : null,
        notes: val(form, '[name=notes]').trim(),
      }),
    );
  });

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    const id = t.closest<HTMLElement>('tr[data-id]')?.dataset.id;
    if (!id || !t.dataset.f) return;
    ctx.commit(
      (s) => {
        const app = s.applications.find((x) => x.id === id);
        if (!app) return;
        if (t.dataset.f === 'status') {
          const next = t.value as Status;
          // Moving past "applied" without ever recording it (e.g. saved → interview) would leave
          // no applied date, so days-to-response could never be computed. Record it implicitly,
          // matching what the Add-application form already does.
          const wasApplied = app.history.some((h) => h.status === 'applied');
          if (!wasApplied && next !== 'saved' && next !== 'applied' && next !== 'withdrawn')
            app.history.push({ status: 'applied', date: today() });
          app.status = next;
          app.history.push({ status: next, date: today() });
        } else if (t.dataset.f === 'source') app.source = t.value.trim();
        else if (t.dataset.f === 'notes') app.notes = t.value;
      },
      t.dataset.f === 'status' || t.dataset.f === 'source',
    );
  });

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.dataset.del && confirm('Delete this application?')) {
      ctx.commit((s) => (s.applications = s.applications.filter((x) => x.id !== t.dataset.del)));
    } else if (t.id === 'mark-ghosted') {
      const ids = new Set(stale.map((x) => x.id));
      ctx.commit((s) =>
        s.applications.forEach((x) => {
          if (ids.has(x.id)) {
            x.status = 'ghosted';
            x.history.push({ status: 'ghosted', date: today() });
          }
        }),
      );
    } else if (t.id === 'csv') {
      const blob = new Blob([toCsv(state.applications)], { type: 'text/csv' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `applications-${today()}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    }
  });
}
