import type { Profile } from '../types';
import { uid } from '../storage';
import { $, type Ctx, esc, lines, num, splitList, val } from './dom';

export function renderProfile(root: HTMLElement, ctx: Ctx): void {
  const p = ctx.state.profile;
  const w = ctx.state.matchWeights;

  root.innerHTML = `
  <section class="card">
    <h2>Your profile</h2>
    <p class="muted">This is your master resume and your matching preferences. Everything is stored only in this browser.</p>
    <form id="profile-form" class="grid">
      <label>Full name<input name="name" value="${esc(p.name)}" autocomplete="name"></label>
      <label>Email<input name="email" type="email" value="${esc(p.email)}" autocomplete="email"></label>
      <label>Phone<input name="phone" value="${esc(p.phone)}" autocomplete="tel"></label>
      <label>Location<input name="location" value="${esc(p.location)}"></label>
      <label class="span2">Links (LinkedIn, GitHub, portfolio)<input name="links" value="${esc(p.links)}"></label>
      <label class="span2">Summary<textarea name="summary" rows="3">${esc(p.summary)}</textarea></label>
      <label class="span2">Skills <small>(comma-separated — used for matching and tailoring)</small>
        <textarea name="skills" rows="2" placeholder="Python, TypeScript, React, SQL, machine learning">${esc(p.skills.join(', '))}</textarea></label>
      <label class="span2">Interests <small>(comma-separated keywords, e.g. healthcare, climate, fintech, education)</small>
        <textarea name="interests" rows="2">${esc(p.interests.join(', '))}</textarea></label>
      <label>Minimum salary (USD/yr)<input name="salaryMin" inputmode="numeric" value="${p.salaryMin || ''}" placeholder="90000"></label>
      <label>Target salary (USD/yr)<input name="salaryTarget" inputmode="numeric" value="${p.salaryTarget || ''}" placeholder="120000"></label>

      <fieldset class="span2">
        <legend>Match weights <small>(ADR-0002 — how much each factor counts)</small></legend>
        <div class="grid3">
          <label>Skills <output>${w.skills}</output><input type="range" name="wSkills" min="0" max="100" value="${w.skills}"></label>
          <label>Salary <output>${w.salary}</output><input type="range" name="wSalary" min="0" max="100" value="${w.salary}"></label>
          <label>Interests <output>${w.interests}</output><input type="range" name="wInterests" min="0" max="100" value="${w.interests}"></label>
        </div>
      </fieldset>

      <fieldset class="span2">
        <legend>Experience</legend>
        <div id="exp-list">
          ${p.experience
            .map(
              (e) => `
            <div class="sub-card" data-exp="${esc(e.id)}">
              <div class="grid">
                <label>Title<input data-f="title" value="${esc(e.title)}"></label>
                <label>Company<input data-f="company" value="${esc(e.company)}"></label>
                <label>Start<input data-f="start" value="${esc(e.start)}" placeholder="Jun 2024"></label>
                <label>End<input data-f="end" value="${esc(e.end)}" placeholder="Present"></label>
                <label class="span2">Bullets <small>(one per line)</small><textarea data-f="bullets" rows="4">${esc(e.bullets.join('\n'))}</textarea></label>
              </div>
              <button type="button" class="danger small" data-remove-exp="${esc(e.id)}">Remove</button>
            </div>`,
            )
            .join('')}
        </div>
        <button type="button" id="add-exp" class="secondary">+ Add experience</button>
      </fieldset>

      <fieldset class="span2">
        <legend>Education</legend>
        <div id="edu-list">
          ${p.education
            .map(
              (e) => `
            <div class="sub-card grid3" data-edu="${esc(e.id)}">
              <label>School<input data-f="school" value="${esc(e.school)}"></label>
              <label>Degree<input data-f="degree" value="${esc(e.degree)}"></label>
              <label>Year<input data-f="year" value="${esc(e.year)}"></label>
              <button type="button" class="danger small" data-remove-edu="${esc(e.id)}">Remove</button>
            </div>`,
            )
            .join('')}
        </div>
        <button type="button" id="add-edu" class="secondary">+ Add education</button>
      </fieldset>

      <div class="span2 actions"><button type="submit">Save profile</button></div>
    </form>
  </section>`;

  const form = $(root, '#profile-form') as HTMLFormElement;

  // Read the whole form so add/remove never discards unsaved typing.
  const harvest = (): Profile => ({
    name: val(form, '[name=name]').trim(),
    email: val(form, '[name=email]').trim(),
    phone: val(form, '[name=phone]').trim(),
    location: val(form, '[name=location]').trim(),
    links: val(form, '[name=links]').trim(),
    summary: val(form, '[name=summary]').trim(),
    skills: splitList(val(form, '[name=skills]')),
    interests: splitList(val(form, '[name=interests]')),
    salaryMin: num(val(form, '[name=salaryMin]')) ?? 0,
    salaryTarget: num(val(form, '[name=salaryTarget]')) ?? 0,
    experience: [...form.querySelectorAll<HTMLElement>('[data-exp]')].map((el) => ({
      id: el.dataset.exp!,
      title: val(el, '[data-f=title]').trim(),
      company: val(el, '[data-f=company]').trim(),
      start: val(el, '[data-f=start]').trim(),
      end: val(el, '[data-f=end]').trim(),
      bullets: lines(val(el, '[data-f=bullets]')),
    })),
    education: [...form.querySelectorAll<HTMLElement>('[data-edu]')].map((el) => ({
      id: el.dataset.edu!,
      school: val(el, '[data-f=school]').trim(),
      degree: val(el, '[data-f=degree]').trim(),
      year: val(el, '[data-f=year]').trim(),
    })),
  });
  const harvestWeights = () => ({
    skills: Number(val(form, '[name=wSkills]')),
    salary: Number(val(form, '[name=wSalary]')),
    interests: Number(val(form, '[name=wInterests]')),
  });

  form.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.type === 'range') t.previousElementSibling!.textContent = t.value;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const profile = harvest();
    if (profile.salaryTarget && profile.salaryMin && profile.salaryTarget < profile.salaryMin) {
      ctx.toast('Target salary is below your minimum — matching will treat the minimum as the target.');
    }
    ctx.commit((s) => {
      s.profile = profile;
      s.matchWeights = harvestWeights();
    });
    ctx.toast('Profile saved.');
  });

  form.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const keep = (mut: (p: Profile) => void) =>
      ctx.commit((s) => {
        s.profile = harvest();
        s.matchWeights = harvestWeights();
        mut(s.profile);
      });
    if (t.id === 'add-exp')
      keep((p) => p.experience.push({ id: uid(), title: '', company: '', start: '', end: '', bullets: [] }));
    else if (t.id === 'add-edu') keep((p) => p.education.push({ id: uid(), school: '', degree: '', year: '' }));
    else if (t.dataset.removeExp) keep((p) => (p.experience = p.experience.filter((x) => x.id !== t.dataset.removeExp)));
    else if (t.dataset.removeEdu) keep((p) => (p.education = p.education.filter((x) => x.id !== t.dataset.removeEdu)));
  });
}
