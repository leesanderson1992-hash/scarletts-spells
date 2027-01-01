const fs = require('fs'), a = require('assert/strict');
const { chromium, expect: E } = require('@playwright/test');
const environment = process.argv[2], D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
a(['staging', 'production'].includes(environment));
const applied = JSON.parse(fs.readFileSync(D + environment + '-apply.json'));
const original = JSON.parse(fs.readFileSync(D + 'production-source.private.json'));
const base = environment === 'staging' ? JSON.parse(fs.readFileSync('outputs/adle-family-alignment/batch-cleanup-release-20261231/scope-r1-deploy.json')).urls[0] : 'https://scarletts-spells.vercel.app';
const state = JSON.parse(fs.readFileSync(D + 'browser-auth-' + (environment === 'staging' ? 'stage' : 'production') + '.private.json'));
if (environment === 'staging') for (const line of fs.readFileSync('.tmp/meaning-six-stage.private.cookies', 'utf8').split('\n')) {
  if (!line || line.startsWith('#') && !line.startsWith('#HttpOnly_')) continue;
  const f = line.replace(/^#HttpOnly_/, '').split('\t');
  if (f.length === 7) state.cookies.push({ domain: f[0], path: f[2], secure: f[3] === 'TRUE', expires: Number(f[4]) || -1, name: f[5], value: f[6], httpOnly: line.startsWith('#HttpOnly_'), sameSite: 'Lax' });
}
const expect = E.configure({ timeout: 60000 });
(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 1380, height: 1000 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(), errors = [], posts = [], checks = [];
  p.setDefaultNavigationTimeout(120000);
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', r => { if (r.method() === 'POST' && r.url().startsWith(base)) posts.push(new URL(r.url()).pathname); });
  const nav = async path => { const r = await p.goto(base + path, { waitUntil: 'domcontentloaded' }); a.equal(r?.status(), 200, path); a.equal(new URL(p.url()).pathname, new URL(base + path).pathname); };
  try {
    const resume = environment === 'production' && process.argv.includes('--resume-pupil');
    if (resume) { const previous = JSON.parse(fs.readFileSync(D + 'production-native-prefix.private.json')); a.deepEqual(previous.errors, []); a.deepEqual(previous.posts, []); const log = fs.readFileSync(D + 'production-native-prefix.log','utf8'); for (const word of ['bank','bat','fan','jam','light']) a(log.includes("word: '" + word + "', nativePassed: true")); checks.push({ priorFiveWordsPassed: true, evidence: 'production-native-prefix.log', noClientErrorsOrWrites: true }); }
    for (const r of applied.results.filter(r => !resume || r.word === 'pupil')) {
      await nav('/admin/teaching-dictionary/families?q=' + r.word);
      for (const target of r.targets) {
        const row = p.locator('[data-family-key="' + target.targetFamilyKey + '"]');
        const sense = r.meanings.find(s => s.id === target.senseId);
        await expect(row).toContainText(sense.definition);
      }
      a.equal(await p.locator('[data-family-key="' + r.sourceKey + '"]').count(), 0);
      await p.screenshot({ path: D + environment + '-' + r.word + '-current-families.png', fullPage: true });
      const old = await ctx.request.get(base + '/api/admin/teaching-dictionary/families/detail?family=' + r.sourceKey, { timeout: 120000 });
      a.equal(old.status(), 200); const detail = await old.json();
      a.equal(detail.family.is_current_family, false);
      a.equal(detail.retainedFamilies.length, 2);
      for (const target of r.targets) a(detail.retainedFamilies.some(f => f.key === target.targetFamilyKey));
      await nav('/admin/teaching-dictionary/families/history-review?family=' + r.sourceKey);
      const originalMeaning = original.rawFamilies.filter(f => f.family_key === r.sourceKey).sort((a,b) => b.revision-a.revision)[0].base_meaning;
      await expect(p.getByText(originalMeaning, { exact: true })).toBeVisible();
      await expect(p.getByRole('region', { name: 'Older workbook mapping review' })).toBeVisible();
      a.equal(await p.locator('input[type=checkbox]:checked').count(), 2);
      for (const target of r.targets) {
        await nav('/admin/teaching-dictionary/' + r.wordId + '?sense=' + encodeURIComponent(target.senseId) + '&family_review=' + target.targetFamilyKey + '#td-family-review');
        await expect(p.locator('.td-word-workspace')).toHaveAttribute('data-overview-hydrated-ms', /^\d+$/);
        await p.getByRole('navigation', { name: 'Overview views' }).getByRole('button', { name: 'Family', exact: true }).click();
        await expect(p.locator('[data-family-base-meaning-status="confirmed"]').last()).toBeVisible();
      }
      await p.reload({ waitUntil: 'domcontentloaded' });
      await expect(p.locator('.td-word-workspace')).toHaveAttribute('data-overview-hydrated-ms', /^\d+$/);
      checks.push({ word: r.word, twoCurrentMeaningFamilies: true, originalMixedRecordInHistory: true, bothOlderKeyMappingsVisible: true, bothDictionaryMeaningsConfirmed: true, reload: true });
      console.log({ environment, word: r.word, nativePassed: true });
    }
    if (environment === 'production') {
      const response = await ctx.request.get(base + '/api/admin/teaching-dictionary/families/review-queue', { timeout: 180000 });
      a.equal(response.status(), 200); const queue = await response.json();
      for (const r of applied.results) a(!queue.rows.some(row => row.familyKey === r.sourceKey));
      fs.writeFileSync(D + 'production-queue.private.json', JSON.stringify(queue), { mode: 0o600 });
      checks.push({ remainingQueue: queue.count, splitSourcesAbsent: true });
    }
    a.deepEqual(errors, []); a.deepEqual(posts, []);
    const result = { passed: true, environment, readOnly: true, checks, clientErrors: errors, browserWrites: posts };
    fs.writeFileSync(D + environment + '-native.json', JSON.stringify(result, null, 2));
    console.log({ passed: true, environment, checkedWords: applied.results.length });
  } catch (e) {
    await p.screenshot({ path: D + environment + '-native-failure.png', fullPage: true }).catch(() => {});
    fs.writeFileSync(D + environment + '-native-failure.private.json', JSON.stringify({ error: e.message, url: p.url(), body: (await p.locator('body').innerText()).slice(-12000), errors, posts }, null, 2), { mode: 0o600 });
    throw e;
  } finally { await browser.close(); }
})().catch(e => { console.error(e.stack?.slice(0, 4000)); process.exitCode = 1; });
