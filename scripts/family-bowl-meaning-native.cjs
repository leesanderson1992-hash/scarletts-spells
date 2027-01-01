const fs = require('fs'), a = require('assert/strict'), { chromium, expect: E } = require('@playwright/test');
const environment = process.argv[2], D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
a(['staging', 'production'].includes(environment));
const report = JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-apply.json'));
const base = environment === 'staging' ? JSON.parse(fs.readFileSync('outputs/adle-family-alignment/batch-cleanup-release-20261231/scope-r1-deploy.json')).urls[0] : 'https://scarletts-spells.vercel.app';
const state = JSON.parse(fs.readFileSync(D + 'browser-auth-' + (environment === 'staging' ? 'stage' : 'production') + '.private.json'));
const expect = E.configure({ timeout: 60000 });
if (environment === 'staging') for (const line of fs.readFileSync('.tmp/meaning-six-stage.private.cookies', 'utf8').split('\n')) {
  if (!line || line.startsWith('#') && !line.startsWith('#HttpOnly_')) continue;
  const f = line.replace(/^#HttpOnly_/, '').split('\t');
  if (f.length === 7) state.cookies.push({ domain: f[0], path: f[2], secure: f[3] === 'TRUE', expires: Number(f[4]) || -1, name: f[5], value: f[6], httpOnly: line.startsWith('#HttpOnly_'), sameSite: 'Lax' });
}
(async () => {
  a(JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-workbooks.json')).passed);
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 1360, height: 1000 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [], posts = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.method() === 'POST' && r.url().startsWith(base)) posts.push(r.url()); });
  page.setDefaultNavigationTimeout(120000);
  try {
    for (const t of report.result.targets) {
      const response = await ctx.request.get(base + '/api/admin/teaching-dictionary/families/detail?family=' + t.targetFamilyKey, { timeout: 120000 });
      a.equal(response.status(), 200);
      const detail = await response.json(), sense = report.result.meanings.find(s => s.id === t.senseId);
      a.equal(detail.family.canonical_base_sense_id, t.senseId);
      a.equal(detail.family.base_meaning, sense.definition);
      await page.goto(base + '/admin/teaching-dictionary/families?family=' + t.targetFamilyKey, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-family-key="' + t.targetFamilyKey + '"]')).toContainText(sense.definition);
      await page.goto(base + '/admin/teaching-dictionary/' + report.result.wordId + '?sense=' + encodeURIComponent(t.senseId) + '&family_review=' + t.targetFamilyKey + '#td-family-review', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.td-word-workspace')).toHaveAttribute('data-overview-hydrated-ms', /^\d+$/);
      await page.getByRole('navigation', { name: 'Overview views' }).getByRole('button', { name: 'Family', exact: true }).click();
      // The new noun scope is confirmed. The original verb scope is preserved,
      // including any outstanding pre-existing core review requirement.
      if (t.senseId === 'bowl-container') await expect(page.locator('[data-family-base-meaning-status="confirmed"]').last()).toBeVisible();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('.td-word-workspace')).toHaveAttribute('data-overview-hydrated-ms', /^\d+$/);
    }
    if (environment === 'production') {
      const response = await ctx.request.get(base + '/api/admin/teaching-dictionary/families/review-queue', { timeout: 180000 });
      a.equal(response.status(), 200);
      const queue = await response.json();
      a(!queue.rows.some(r => r.familyKey === 'bowl_noun_base_family'));
      fs.writeFileSync(D + 'final-production-queue.private.json', JSON.stringify(queue), { mode: 0o600 });
    }
    a.deepEqual(errors, []); a.deepEqual(posts, []);
    const receipt = { passed: true, readOnly: true, environment, twoExistingFamiliesRemainSeparate: true, bothDictionaryMeaningsReloaded: true, containerCoreConfirmed: true, workbookChecksPassed: true, clientErrors: errors, browserWrites: posts };
    fs.writeFileSync(D + 'bowl-' + environment + '-checks.json', JSON.stringify(receipt, null, 2));
    console.log(receipt);
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack?.slice(0, 4000)); process.exitCode = 1; });
