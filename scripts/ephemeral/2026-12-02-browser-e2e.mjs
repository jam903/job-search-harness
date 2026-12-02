// 2026-12-02 — Browser end-to-end test of the job-search-harness SPA in real Chrome.
// Context: the human asked to test the app, fix errors, and verify the deployed site.
// The Vitest jsdom smoke test covers wiring; this covers what jsdom cannot: real layout,
// real downloads (PDF/CSV/backup), persistence across reload, mobile width, dark mode,
// and console/network errors on the actual deployed URL.
//
// Usage: node scripts/ephemeral/2026-12-02-browser-e2e.mjs <base-url> <screenshot-dir>
//   e.g. node scripts/ephemeral/2026-12-02-browser-e2e.mjs http://localhost:4173/job-search-harness/ /tmp/shots
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.argv[2];
const SHOTS = process.argv[3] ?? '.';
if (!BASE) throw new Error('usage: <base-url> <screenshot-dir>');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const problems = [];
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) problems.push(name);
};

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
page.on('dialog', (d) => d.accept());
const shot = (n) => page.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
const tab = (name) => page.click(`[data-tab=${name}]`);

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  check('page loads with title', (await page.title()) === 'Job Search Harness');
  check('five tabs render', (await page.locator('[data-tab]').count()) === 5);

  // ---------- Profile ----------
  await page.fill('[name=name]', 'Pat Example');
  await page.fill('[name=email]', 'pat@example.com');
  await page.fill('[name=location]', 'Philadelphia, PA');
  await page.fill('[name=summary]', 'Engineering student focused on data and web applications.');
  await page.fill('[name=skills]', 'Python, SQL, React, TypeScript, Excel');
  await page.fill('[name=interests]', 'healthcare, education');
  await page.fill('[name=salaryMin]', '75000');
  await page.fill('[name=salaryTarget]', '$110,000');
  await page.click('#add-exp');
  check('typed name survives "Add experience"', (await page.inputValue('[name=name]')) === 'Pat Example');
  await page.fill('[data-exp] [data-f=title]', 'Data Analyst Intern');
  await page.fill('[data-exp] [data-f=company]', 'City Hospital');
  await page.fill('[data-exp] [data-f=start]', 'Jun 2025');
  await page.fill('[data-exp] [data-f=end]', 'Aug 2025');
  await page.fill('[data-exp] [data-f=bullets]', '- Organized weekly team meetings\n- Built SQL and Python pipelines feeding patient-outcome dashboards\n- Created React components for an internal scheduling tool\n- Presented findings to hospital leadership');
  await page.click('#add-edu');
  await page.fill('[data-edu] [data-f=school]', 'University of Pennsylvania');
  await page.fill('[data-edu] [data-f=degree]', 'BSE Computer Science');
  await page.fill('[data-edu] [data-f=year]', '2027');
  await page.locator('input[type=range][name=wSalary]').fill('60');
  await page.click('#profile-form button[type=submit]');
  await shot('1-profile');

  await page.reload({ waitUntil: 'networkidle' });
  check('profile persists across reload', (await page.inputValue('[name=name]')) === 'Pat Example');
  check('salary "$110,000" parsed', (await page.inputValue('[name=salaryTarget]')) === '110000');
  check('match weight persisted', (await page.inputValue('[name=wSalary]')) === '60');

  // ---------- Jobs ----------
  await tab('jobs');
  const addJob = async (j) => {
    await page.fill('#job-form [name=title]', j.title);
    await page.fill('#job-form [name=company]', j.company);
    await page.fill('#job-form [name=salaryMin]', j.min);
    await page.fill('#job-form [name=salaryMax]', j.max);
    await page.fill('#job-form [name=description]', j.desc);
    await page.click('#job-form button[type=submit]');
  };
  await addJob({ title: 'Healthcare Data Analyst', company: 'MedCo', min: '90000', max: '120000',
    desc: 'Join our healthcare analytics team. You will use SQL, Python and Tableau to build dashboards. Dashboards drive clinical decisions; experience with Excel a plus.' });
  await addJob({ title: 'Backend Engineer', company: 'InfraCorp', min: '60000', max: '70000',
    desc: 'Maintain Java microservices on AWS with Kubernetes and Terraform.' });
  const jobs = page.locator('.job');
  check('two jobs listed', (await jobs.count()) === 2);
  const firstTitle = await jobs.nth(0).locator('h3').innerText();
  const s0 = Number(await jobs.nth(0).locator('.score').innerText());
  const s1 = Number(await jobs.nth(1).locator('.score').innerText());
  check('better-fitting job ranks first', firstTitle.includes('Healthcare') && s0 > s1, `${s0} vs ${s1}`);
  check('gaps shown (tableau)', (await jobs.nth(0).innerText()).toLowerCase().includes('tableau'));
  await jobs.nth(0).locator('[data-track]').click();
  check('track disables button', await page.locator('.job').nth(0).locator('[data-track]').isDisabled());
  await shot('2-jobs');

  // ---------- Resume ----------
  await page.locator('.job').nth(0).locator('[data-tailor]').click();
  await page.waitForSelector('#tailor-out .resume-preview');
  const out = await page.locator('#tailor-out').innerText();
  check('coverage shown', /Keyword coverage: \d+%/.test(out));
  const firstBullet = await page.locator('.resume-preview li').first().innerText();
  check('most relevant bullet moved first', firstBullet.includes('SQL and Python'), firstBullet);
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.click('#dl-pdf')]);
  const pdfPath = join(SHOTS, pdf.suggestedFilename());
  await pdf.saveAs(pdfPath);
  const pdfBytes = readFileSync(pdfPath);
  check('PDF downloads with valid header', pdfBytes.subarray(0, 4).toString() === '%PDF', `${pdf.suggestedFilename()} ${pdfBytes.length} bytes`);
  check('PDF contains real text', pdfBytes.toString('latin1').includes('Pat Example'));
  await page.selectOption('[name=max]', '3');
  await page.click('#tailor-form button[type=submit]');
  check('bullet cap (top 3 of 4) hides one bullet', (await page.locator('.resume-preview li').count()) === 3);
  const btnH = await page.locator('#tailor-form button[type=submit]').evaluate((b) => b.getBoundingClientRect().height);
  const selH = await page.locator('[name=max]').evaluate((s) => s.getBoundingClientRect().height);
  check('Tailor button not stretched beside the select', btnH <= selH + 6, `button ${btnH}px vs select ${selH}px`);
  await shot('3-resume');

  // ---------- Careers ----------
  await tab('careers');
  const rows = page.locator('tbody tr');
  check('career table populated', (await rows.count()) >= 15);
  await page.locator('#cw [name=stability]').fill('0');
  await page.locator('#cw [name=growth]').fill('0');
  await page.locator('#cw [name=salary]').dispatchEvent('change');
  check('salary-only ranks highest pay first', (await rows.nth(0).innerText()).includes('Systems Manager'));
  await page.locator('#cw [name=growth]').fill('5');
  await page.locator('#cw [name=salary]').fill('0');
  await page.locator('#cw [name=growth]').dispatchEvent('change');
  check('growth-only ranks Data Scientist first', (await page.locator('tbody tr').nth(0).innerText()).includes('Data Scientist'));
  await page.fill('#cf [name=title]', 'Clinical Data Manager');
  await page.fill('#cf [name=medianSalary]', '95000');
  await page.fill('#cf [name=growthPct]', '12');
  await page.fill('#cf [name=stability]', '4');
  await page.click('#cf button[type=submit]');
  check('custom career added', (await page.locator('tbody').innerText()).includes('Clinical Data Manager'));
  await page.locator('[data-edit]').first().click();
  check('edit fills form', (await page.inputValue('#cf [name=title]')).length > 0);
  await page.fill('#cf [name=notes]', 'edited-note');
  await page.click('#cf button[type=submit]');
  check('edit saved', (await page.locator('tbody').innerText()).includes('edited-note'));
  await shot('4-careers');

  // ---------- Tracker ----------
  await tab('tracker');
  check('tracked job appears', (await page.locator('tr[data-id]').count()) === 1);
  await page.fill('#app-form [name=company]', 'OldCo');
  await page.fill('#app-form [name=title]', 'Analyst');
  await page.fill('#app-form [name=source]', 'Referral');
  await page.fill('#app-form [name=date]', '2026-09-01');
  await page.click('#app-form button[type=submit]');
  check('stale banner for 30+ day old application', await page.locator('#mark-ghosted').isVisible());
  await page.locator('tr[data-id]', { hasText: 'MedCo' }).locator('[data-f=status]').selectOption('interview');
  const stats = await page.locator('.stats').innerText();
  check('analytics update after status change', stats.includes('50%'), stats.replace(/\s+/g, ' '));
  const medianDays = await page.locator('.stat', { hasText: 'median days' }).locator('span').innerText();
  check('saved→interview still yields days-to-response', medianDays !== '—', medianDays);
  await page.click('#mark-ghosted');
  check('mark ghosted works', (await page.locator('tr[data-id]', { hasText: 'OldCo' }).locator('[data-f=status]').inputValue()) === 'ghosted');
  await page.locator('tr[data-id]', { hasText: 'MedCo' }).locator('[data-f=notes]').fill('Recruiter call Tue');
  await page.locator('tr[data-id]', { hasText: 'MedCo' }).locator('[data-f=notes]').dispatchEvent('change');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  const csvText = readFileSync(await csv.path(), 'utf8');
  check('CSV export has rows and notes', csvText.split('\n').length === 3 && csvText.includes('Recruiter call Tue'));
  await shot('5-tracker');

  // ---------- Backup export / import ----------
  const [bk] = await Promise.all([page.waitForEvent('download'), page.click('#export-backup')]);
  const bkPath = join(SHOTS, 'backup.json');
  await bk.saveAs(bkPath);
  const backup = JSON.parse(readFileSync(bkPath, 'utf8'));
  check('backup export is valid JSON with data', backup.version === 1 && backup.applications.length === 2);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.setInputFiles('#import-backup', bkPath);
  await page.waitForTimeout(300);
  await tab('tracker');
  check('backup import restores data', (await page.locator('tr[data-id]').count()) === 2);

  // ---------- Hash routing ----------
  await page.goto(BASE + '#careers', { waitUntil: 'networkidle' });
  check('deep link #careers opens Careers', (await page.locator('[data-tab=careers]').getAttribute('class')).includes('active'));

  // ---------- Mobile width ----------
  await page.setViewportSize({ width: 375, height: 800 });
  for (const t of ['profile', 'jobs', 'resume', 'careers', 'tracker']) {
    await tab(t);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal page scroll at 375px (${t})`, overflow <= 0, `overflow ${overflow}px`);
  }
  await tab('jobs');
  const headerH = await page.locator('.topbar').evaluate((h) => h.getBoundingClientRect().height);
  check('mobile header is compact (tabs in one row)', headerH < 130, `${headerH}px`);
  await page.waitForTimeout(2800); // let the import toast clear before the screenshot
  await shot('6-mobile-jobs');

  // ---------- Dark mode ----------
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await tab('tracker');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check('dark mode applies', bg !== 'rgb(246, 247, 249)', bg);
  await shot('7-dark-tracker');
} catch (e) {
  problems.push(`EXCEPTION: ${e.message.split('\n')[0]}`);
  await shot('error').catch(() => {});
} finally {
  await browser.close();
}

console.log(results.join('\n'));
const extra = problems.filter((p) => !results.some((r) => r.includes(p)));
if (extra.length) console.log('\nPROBLEMS:\n' + [...new Set(extra)].join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} checks passed; ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);

// ---- Outcome (2026-12-02, Waypoint / Claude Opus 5.5) ----
// Run against `vite preview` (local prod build) and then the live Pages URL. Found and fixed:
//  1. favicon.ico 404 on every page load → inline SVG favicon in index.html
//  2. "Tailor" button stretched ~1.5x beside its select → .grid > .actions { align-self: end }
//  3. hash-only navigation (#jobs → #tracker, back/forward) ignored → hashchange listener (regression test in tests/ui.test.ts)
//  4. table status change saved → interview skipped the implicit "applied" step, so days-to-response was "—" (regression test)
//  5. (screenshot review) phone-width header stacked tabs vertically → one swipeable row; active tab scrolled into view
// Also one test-script bug of mine: asked the bullet-cap <select> for a value ("1") it never offers.
// Requires: Google Chrome installed (playwright-core uses channel "chrome"; no browser download).
