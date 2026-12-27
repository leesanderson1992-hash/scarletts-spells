import { expect,test } from '@playwright/test';
import { activities } from '../../app/dev/adle/activity-picker/inventory';
import code from '../../app/dev/adle/activity-picker/code-inventory.json';

test('covers every renderer binding and keeps historical/catalogue entries distinct',async({page})=>{
 for(const r of code.registrations)expect(activities.some(a=>a.id===`${r.concept}.${r.mode}`)).toBe(true);
 await page.goto('/dev/adle/activity-picker');
 await expect(page.getByRole('heading',{name:'Activity preview and selection'})).toBeVisible();
 await expect(page.locator('[data-activity-id]')).toHaveCount(activities.filter(a=>a.status==='Implemented').length);
 await expect(page.getByLabel('Related microskill').locator('option')).toHaveCount(316);
 await page.getByLabel('Related microskill').selectOption('D4_MOR_PREFIXES_UN');
 await expect(page.locator('[data-activity-id]')).not.toHaveCount(0);
 await page.getByLabel('Related microskill').selectOption('D4_INF_PLURALS_S');
 await expect(page.locator('[data-activity-id]')).toHaveCount(0);
 await expect(page.getByRole('status').filter({hasText:'No entries match'})).toBeVisible();
 await page.getByLabel('Related microskill').selectOption('');
 await page.getByLabel('Availability',{exact:true}).selectOption('Catalogue only');
 await expect(page.locator('[data-activity-id]')).toHaveCount(2);
 for(const checkbox of await page.locator('tbody input[type=checkbox]').all())await expect(checkbox).toBeDisabled();
});

test('selection, notes and export survive reload without learner writes',async({page})=>{
 const mutations:string[]=[];page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))mutations.push(r.url())});
 await page.goto('/dev/adle/activity-picker');
 const row=page.locator('[data-activity-id="COVER_CHECK.whole_word"]');
 await row.getByRole('checkbox').check();await row.getByRole('button').click();
 await page.getByLabel('Your notes').fill('Use this after Build.');
 await page.reload();
 await expect(row.getByRole('checkbox')).toBeChecked();await row.getByRole('button').click();
 await expect(page.getByLabel('Your notes')).toHaveValue('Use this after Build.');
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Export 1 selections'}).click();
 const download=await event;const stream=await download.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream!)chunks.push(chunk);
 const payload=JSON.parse(Buffer.concat(chunks).toString());expect(payload.planningOnly).toBe(true);expect(payload.choices[0].id).toBe('COVER_CHECK.whole_word');expect(payload.choices[0].notes).toContain('after Build');
 // The shared audio control uses a POST for an authenticated, read-only
 // recording lookup. That endpoint performs no approvals or storage writes.
 expect(mutations.filter(url=>!url.endsWith('/api/teaching-dictionary/british-recording'))).toEqual([]);
});

test('all isolated implemented previews mount without runtime or contract errors',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One complete fixture inventory on desktop; mobile has separate layout/selection proof.');test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/dev/adle/activity-picker');
 for(const a of activities.filter(a=>a.status==='Implemented'&&!a.href)){
  await page.locator(`[data-activity-id="${a.id}"]`).getByRole('button').click();
  await expect(page.getByRole('heading',{name:a.name,exact:true})).toBeVisible();
  await expect(page.locator('[data-picker-preview]')).not.toBeEmpty();
  await expect(page.locator('[data-adle-activity-blocker]')).toHaveCount(0);
  await expect(page.locator('[data-picker-preview]')).not.toContainText('No canonical renderer');
  await expect(page.locator('[data-picker-preview]')).not.toContainText('needs approved words and content');
 }
 expect(errors).toEqual([]);
});

test('existing complete lesson preview links return actual development pages',async({request},info)=>{
 test.skip(info.project.name!=='desktop-chromium','One bounded route inventory.');test.setTimeout(240000);
 for(const href of [...new Set(activities.filter(a=>a.status==='Implemented'&&a.href).map(a=>a.href!))]){
  const response=await request.get(href);expect(response.status(),href).toBe(200);expect(response.headers()['content-type']).toContain('text/html');
 }
});

test('Cover Check accepts an incorrect attempt and picker layout stays within the viewport',async({page})=>{
 await page.goto('/dev/adle/activity-picker');
 await page.locator('[data-activity-id="COVER_CHECK.whole_word"]').getByRole('button').click();
 const panel=page.locator('[data-picker-preview]');
 const shutter=panel.getByRole('button',{name:/Slide the cover/});await shutter.focus();await shutter.press('Enter');
 await panel.getByLabel('Type the whole word').fill('unkined');await panel.getByRole('button',{name:'Check',exact:true}).click();
 await expect(panel.getByRole('button',{name:'Continue',exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Continue',exact:true}).click();await expect(panel.getByRole('status')).toContainText('Preview completed');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
