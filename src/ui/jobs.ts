import { scoreJob } from '../lib/matching';
import { today, uid } from '../storage';
import { $, bar, chips, type Ctx, esc, money, num, scoreClass, val } from './dom';

export function renderJobs(root: HTMLElement, ctx: Ctx): void {
  const { state } = ctx;
  const noProfile = !state.profile.skills.length;
  const scored = state.jobs
    .map((job) => ({ job, m: scoreJob(job, state.profile, state.matchWeights) }))
    .sort((a, b) => b.m.score - a.m.score);
  const tracked = new Set(state.applications.map((a) => a.jobId).filter(Boolean));

  root.innerHTML = `
  <section class="card">
    <h2>Add a job</h2>
    ${noProfile ? `<p class="notice">Add your skills on the <a href="#profile" data-go="profile">Profile</a> tab first — matching uses them.</p>` : ''}
    <form id="job-form" class="grid">
      <label>Job title<input name="title" required></label>
      <label>Company<input name="company" required></label>
      <label>Location<input name="location" placeholder="Remote / Philadelphia, PA"></label>
      <label>Posting URL<input name="url" type="url" placeholder="https://"></label>
      <label>Salary min (USD/yr)<input name="salaryMin" inputmode="numeric" placeholder="optional"></label>
      <label>Salary max (USD/yr)<input name="salaryMax" inputmode="numeric" placeholder="optional"></label>
      <label class="span2">Job description <small>(paste the full posting)</small><textarea name="description" rows="6" required></textarea></label>
      <div class="span2 actions"><button type="submit">Add & score</button></div>
    </form>
  </section>

  <section class="card">
    <h2>Matches <small class="muted">(${scored.length})</small></h2>
    <p class="muted">Score = skills ${state.matchWeights.skills} · salary ${state.matchWeights.salary} · interests ${state.matchWeights.interests} (weights editable on Profile). A triage aid — read the breakdown, not just the number.</p>
    ${scored.length ? '' : '<p class="empty">No jobs yet. Paste one above.</p>'}
    <div class="list">
    ${scored
      .map(
        ({ job, m }) => `
      <article class="job" data-id="${esc(job.id)}">
        <div class="job-head">
          <div class="score ${scoreClass(m.score)}" title="Match score">${m.score}</div>
          <div class="grow">
            <h3>${job.url ? `<a href="${esc(job.url)}" target="_blank" rel="noopener noreferrer">${esc(job.title)}</a>` : esc(job.title)}</h3>
            <div class="muted">${esc(job.company)}${job.location ? ' · ' + esc(job.location) : ''} · ${job.salaryMin || job.salaryMax ? `${money(job.salaryMin)} – ${money(job.salaryMax)}` : 'salary not listed'}</div>
          </div>
        </div>
        <div class="breakdown">
          ${bar('Skills', m.components.skills)}
          ${bar('Salary', m.components.salary)}
          ${bar('Interests', m.components.interests)}
        </div>
        <div class="kv"><b>You have:</b> ${chips(m.matchedSkills, 'good')}</div>
        <div class="kv"><b>Gaps:</b> ${chips(m.missingSkills, 'gap')}</div>
        ${m.interestHits.length ? `<div class="kv"><b>Interests:</b> ${chips(m.interestHits)}</div>` : ''}
        <details><summary>Description</summary><pre class="desc">${esc(job.description)}</pre></details>
        <div class="actions">
          <button type="button" data-tailor="${esc(job.id)}">Tailor resume</button>
          <button type="button" class="secondary" data-track="${esc(job.id)}" ${tracked.has(job.id) ? 'disabled' : ''}>${tracked.has(job.id) ? 'Tracked' : 'Track application'}</button>
          <button type="button" class="danger" data-del="${esc(job.id)}">Delete</button>
        </div>
      </article>`,
      )
      .join('')}
    </div>
  </section>`;

  const form = $(root, '#job-form') as HTMLFormElement;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let salaryMin = num(val(form, '[name=salaryMin]'));
    let salaryMax = num(val(form, '[name=salaryMax]'));
    if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) [salaryMin, salaryMax] = [salaryMax, salaryMin];
    ctx.commit((s) =>
      s.jobs.push({
        id: uid(),
        title: val(form, '[name=title]').trim(),
        company: val(form, '[name=company]').trim(),
        location: val(form, '[name=location]').trim(),
        url: val(form, '[name=url]').trim(),
        salaryMin,
        salaryMax,
        description: val(form, '[name=description]'),
        addedAt: today(),
      }),
    );
    ctx.toast('Job added.');
  });

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.dataset.go) {
      e.preventDefault();
      ctx.go(t.dataset.go as 'profile');
    } else if (t.dataset.tailor) ctx.go('resume', { jobId: t.dataset.tailor });
    else if (t.dataset.track) {
      const job = state.jobs.find((j) => j.id === t.dataset.track)!;
      const m = scoreJob(job, state.profile, state.matchWeights);
      ctx.commit((s) =>
        s.applications.push({
          id: uid(),
          jobId: job.id,
          company: job.company,
          title: job.title,
          source: '',
          status: 'saved',
          history: [{ status: 'saved', date: today() }],
          matchScore: m.score,
          notes: '',
        }),
      );
      ctx.toast('Added to tracker as "saved" — update its status there when you apply.');
    } else if (t.dataset.del) {
      if (confirm('Delete this job? (Tracked applications keep their copy.)'))
        ctx.commit((s) => (s.jobs = s.jobs.filter((j) => j.id !== t.dataset.del)));
    }
  });
}
