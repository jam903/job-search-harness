import { tailorResume, type TailoredResume } from '../lib/tailoring';
import { buildResumePdf, resumeFileName } from '../lib/pdf';
import { $, chips, type Ctx, esc } from './dom';

// Transient (not persisted): the last tailoring result for this page view.
let last: { result: TailoredResume; company: string; jd: string; jobId: string; max: number } | null = null;

function preview(t: TailoredResume): string {
  const p = t.profile;
  const contact = [p.email, p.phone, p.location, p.links].filter(Boolean).map(esc).join(' | ');
  return `
  <div class="resume-preview">
    <h1>${esc(p.name || 'Your Name')}</h1>
    ${contact ? `<div class="contact">${contact}</div>` : ''}
    ${p.summary ? `<h4>Summary</h4><p>${esc(p.summary)}</p>` : ''}
    ${t.skills.length ? `<h4>Skills</h4><p>${t.skills.map((s) => (t.keywords.skills.includes(s.toLowerCase()) ? `<mark>${esc(s)}</mark>` : esc(s))).join(' · ')}</p>` : ''}
    ${t.experience.length ? '<h4>Experience</h4>' : ''}
    ${t.experience
      .map(
        (e) => `<div class="role"><b>${esc(e.title)}${e.company ? ', ' + esc(e.company) : ''}</b> <i>${esc([e.start, e.end].filter(Boolean).join(' – '))}</i>
      <ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      ${e.hiddenBullets.length ? `<div class="muted small">${e.hiddenBullets.length} lower-relevance bullet(s) hidden for this job</div>` : ''}</div>`,
      )
      .join('')}
    ${p.education.length ? `<h4>Education</h4>${p.education.map((ed) => `<div>${esc([ed.degree, ed.school, ed.year].filter(Boolean).join(', '))}</div>`).join('')}` : ''}
  </div>`;
}

export function renderResume(root: HTMLElement, ctx: Ctx): void {
  const { state } = ctx;
  const jobId = ctx.params.jobId ?? last?.jobId ?? '';
  const job = state.jobs.find((j) => j.id === jobId);
  const jd = job ? job.description : (last?.jd ?? '');
  const max = last?.max ?? 0;
  const hasResume = state.profile.experience.length || state.profile.skills.length;

  root.innerHTML = `
  <section class="card">
    <h2>Tailor your resume</h2>
    <p class="muted">Reorders your skills and bullets to put what this job asks for first, and shows which job keywords your resume covers. It never invents content — gaps are suggestions to address <em>only if true</em>. (ADR-0003)</p>
    ${hasResume ? '' : `<p class="notice">Fill in skills and experience on the <a href="#profile" data-go="profile">Profile</a> tab first.</p>`}
    <form id="tailor-form" class="grid">
      <label class="span2">Saved job
        <select name="jobId">
          <option value="">— paste a description below —</option>
          ${state.jobs.map((j) => `<option value="${esc(j.id)}" ${j.id === jobId ? 'selected' : ''}>${esc(j.title)} · ${esc(j.company)}</option>`).join('')}
        </select>
      </label>
      <label class="span2">Job description<textarea name="jd" rows="7">${esc(jd)}</textarea></label>
      <label>Bullets per role
        <select name="max">
          ${[0, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === max ? 'selected' : ''}>${n === 0 ? 'Keep all (reorder only)' : `Top ${n}`}</option>`).join('')}
        </select>
      </label>
      <div class="actions"><button type="submit">Tailor</button></div>
    </form>
  </section>
  <div id="tailor-out"></div>`;

  const form = $(root, '#tailor-form') as HTMLFormElement;
  const out = $(root, '#tailor-out');
  const select = form.querySelector<HTMLSelectElement>('[name=jobId]')!;
  const jdBox = form.querySelector<HTMLTextAreaElement>('[name=jd]')!;

  select.addEventListener('change', () => {
    const j = state.jobs.find((x) => x.id === select.value);
    jdBox.value = j ? j.description : '';
  });

  const showResult = () => {
    if (!last) return;
    const { result: t } = last;
    out.innerHTML = `
    <section class="card">
      <h2>Keyword coverage: <span class="score-inline">${t.coverage.pct}%</span></h2>
      <div class="kv"><b>Covered:</b> ${chips(t.coverage.matched, 'good')}</div>
      <div class="kv"><b>Not on your resume:</b> ${chips(t.coverage.missing, 'gap')}</div>
      <div class="kv"><b>Other frequent terms in the posting:</b> ${chips(t.keywords.terms)}</div>
      <p class="muted small">Tip: if you genuinely have a "not on your resume" skill, add it to your Profile skills or a bullet, then re-tailor.</p>
      <div class="actions">
        <button type="button" id="dl-pdf">Download PDF</button>
        <button type="button" class="secondary" id="print">Print</button>
      </div>
    </section>
    <section class="card">${preview(t)}</section>`;
    $(out, '#dl-pdf').addEventListener('click', () => {
      buildResumePdf(t).save(resumeFileName(state.profile.name, last!.company));
    });
    $(out, '#print').addEventListener('click', () => window.print());
  };

  const run = () => {
    const text = jdBox.value.trim();
    if (!text) {
      ctx.toast('Paste a job description or pick a saved job.');
      return;
    }
    const m = Number(form.querySelector<HTMLSelectElement>('[name=max]')!.value);
    const j = state.jobs.find((x) => x.id === select.value);
    last = { result: tailorResume(state.profile, text, { maxBulletsPerRole: m }), company: j?.company ?? '', jd: text, jobId: select.value, max: m };
    showResult();
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run();
  });
  root.querySelector('[data-go]')?.addEventListener('click', (e) => {
    e.preventDefault();
    ctx.go('profile');
  });

  // Arriving from "Tailor resume" on a job: run immediately.
  if (ctx.params.jobId && job) run();
  else if (last && last.jd === jdBox.value) showResult();
}
