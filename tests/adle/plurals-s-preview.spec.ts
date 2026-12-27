import {expect,test,type Page} from '@playwright/test';
import {WORDS,compileLesson,fresh,finishProgress,previewScore,POINTER,type Progress} from '../../app/dev/adle/plurals-s/model';
test.use({actionTimeout:15000,navigationTimeout:120000});

async function state(page:Page):Promise<Progress>{return page.evaluate(({pointer,prefix})=>JSON.parse(localStorage.getItem(prefix+localStorage.getItem(pointer))!),{pointer:POINTER,prefix:'adle:plurals-s:owner-preview:v1:'});}
async function waitStage(page:Page,stage:string){await expect.poll(async()=>(await state(page)).stage).toBe(stage);}
async function aboveFold(page:Page){
 await page.evaluate(()=>document.fonts.ready);
 const overflow=await page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('.word-lab-task,.teaching-pages>div:first-child,.plurals-lesson,.word-lab-workspace')].filter(e=>e.clientHeight>0).map(e=>({selector:e.className,extra:(e.matches('.teaching-pages>div:first-child')&&e.querySelector('[data-teaching-page-type=meet_words]'))||(e.matches('.word-lab-task')&&e.querySelector('[data-lesson-reflection]'))?0:e.scrollHeight-e.clientHeight,wide:e.scrollWidth-e.clientWidth,bottom:e.getBoundingClientRect().bottom,viewport:innerHeight})).filter(e=>e.extra>3||e.wide>3||e.bottom>e.viewport+2));
 expect(overflow,'Activity content fits without internal or page scrolling').toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+2)).toBe(true);
}
async function teach(page:Page){for(let i=0;i<12;i++){const s=await state(page);if(s.stage!=='teaching')break;await aboveFold(page);const nav=page.getByRole('navigation',{name:'Teaching page navigation'});await nav.getByRole('button',{name:/Next|Start|Begin|Continue/}).click();}await waitStage(page,'activity:sort');}

test('compiles every approved target and rejects premature/future Finish',()=>{
 for(let at=0;at<WORDS.length;at+=6){const words=WORDS.slice(at,at+6);const l=compileLesson(words.map(w=>w.id),'test:'+at);expect(l.words).toHaveLength(words.length);expect(l.pairs).toHaveLength(words.length);expect(l.bases).toHaveLength(Math.min(3,words.length));expect(l.choices.every(q=>new Set(q.choices).size===3)).toBe(true);expect(l.pairs.every(p=>p.plural.word===p.singular.word+'s')).toBe(true);}
 const p=fresh(WORDS.slice(0,1).map(w=>w.id));expect(()=>finishProgress(p)).toThrow();const l=compileLesson(p.ids,p.runId);p.stage='reflection';p.reflection='Keep the noun and add s.';p.sort.placements=Object.fromEntries(l.items.map(i=>[i.id,i.destination]));p.match.connected=l.words.map(w=>w.id);p.archery=[{phase:'complete',roundOrder:l.choices.map(q=>q.id),roundIndex:l.choices.length,answers:Object.fromEntries(l.choices.map(q=>[q.id,{selectedChoiceId:q.choiceIds[q.choices.indexOf(q.answer)],correct:true}]))}];p.coverAttempts=Object.fromEntries(l.words.map(w=>[w.id,w.word]));p.dictationAttempts=Object.fromEntries(l.words.map(w=>[w.id,w.sentence]));const done=finishProgress(p);expect(done.finishCount).toBe(1);expect(finishProgress(done)).toBe(done);p.date='2999-01-01';expect(()=>finishProgress(p)).toThrow();
});

async function runLesson(page:Page,complex:boolean,artifacts:string,selection?:string[]){
 await page.addInitScript(()=>{
  const speech=window.speechSynthesis;if(!speech)return;
  const speak=speech.speak.bind(speech);
  (window as typeof window & {pluralsSpeech:{text:string;lang:string;rate:number}[]}).pluralsSpeech=[];
  speech.speak=(utterance:SpeechSynthesisUtterance)=>{(window as typeof window & {pluralsSpeech:{text:string;lang:string;rate:number}[]}).pluralsSpeech.push({text:utterance.text,lang:utterance.lang,rate:utterance.rate});speak(utterance);};
 });
 const errors:string[]=[],writes:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!['GET','HEAD'].includes(r.method())&&!r.url().endsWith('/api/teaching-dictionary/british-recording'))writes.push(r.url())});
 await page.goto('/dev/adle/plurals-s',{waitUntil:'domcontentloaded'});await expect(page.getByRole('region',{name:'Lesson teaching pages'})).toBeVisible();
 const scene=await page.locator('.plurals-lesson').boundingBox();expect(scene!.y).toBe(0);expect(scene!.height).toBe(page.viewportSize()!.height);expect(scene!.width).toBe(page.viewportSize()!.width);
 if(complex||selection){await page.locator('[data-preview-settings] summary').click();for(const input of await page.locator('[data-preview-settings] input').all())if(await input.isChecked())await input.uncheck();for(const word of selection??['descendants','immigrants','ingredients','stocks','bananas','instruments'])await page.getByLabel('Preview word '+word,{exact:true}).check();await page.getByRole('button',{name:'Start new preview',exact:true}).click();await page.locator('[data-preview-settings] summary').click();}
 const initial=await state(page),l=compileLesson(initial.ids,initial.runId);
 await page.screenshot({path:artifacts+'/teaching.png',fullPage:true});
 for(let slide=0;slide<4;slide++){await aboveFold(page);await expect(page.locator('[data-plural-slide]')).toBeVisible();await expect(page.locator('[data-plural-slide]>h1')).toHaveText(['What is a plural?','The power of S!','The sneaky sound switch','Know when to stop!'][slide]);await page.screenshot({path:artifacts+'/slide-'+(slide+1)+'.png'});if(slide<3)await page.getByRole('button',{name:'Next page',exact:true}).click();}
 await page.getByRole('button',{name:'Next page',exact:true}).click();
 await expect(page.locator('[aria-label="Lesson words"]>.meet-word-card')).toHaveCount(l.words.length);
 await expect(page.getByRole('button',{name:'Start the activities',exact:true})).toBeVisible();
 await aboveFold(page);await page.screenshot({path:artifacts+'/meet-words.png'});await teach(page);await aboveFold(page);
 let wrongSort=true;
 for(const item of l.items){await expect(page.getByRole('button',{name:item.text,exact:true})).toBeVisible();if(wrongSort){await page.getByRole('button',{name:item.destination==='plural'?'Singular one':'Plural more than one',exact:true}).click();wrongSort=false;await expect.poll(async()=>Object.keys((await state(page)).sort.firstChoices).length).toBe(1);await page.reload({waitUntil:'domcontentloaded'});await waitStage(page,'activity:sort');}
  await page.getByRole('button',{name:item.destination==='plural'?'Plural more than one':'Singular one',exact:true}).click();await expect.poll(async()=>(await state(page)).sort.placements[item.id]).toBe(item.destination);
 }
 await aboveFold(page);await page.getByRole('button',{name:'Match the pairs',exact:true}).click();await waitStage(page,'activity:match');
 await aboveFold(page);for(let i=0;i<l.words.length;i++){const w=l.words[i];await page.getByRole('button',{name:w.base.word,exact:true}).click();if(i===0&&l.words.length>1){await page.getByRole('button',{name:l.words[1].word,exact:true}).click();await expect.poll(async()=>(await state(page)).match.misses[w.id]).toBe(1);await page.getByRole('button',{name:w.base.word,exact:true}).click();}
  await page.getByRole('button',{name:w.word,exact:true}).click();await expect.poll(async()=>(await state(page)).match.connected.includes(w.id)).toBe(true);if(i===0){await page.reload({waitUntil:'domcontentloaded'});await waitStage(page,'activity:match');}
 }
 await aboveFold(page);await page.getByRole('button',{name:'Continue to Archery',exact:true}).click();await waitStage(page,'activity:archery');
 const guide=page.getByRole('complementary',{name:'Adie, your lesson guide'});
 await expect(guide.locator('.adie-guide-cue')).toHaveText('Check the ending: s · sh · ch · x · z');
 await expect(guide).toContainText('For these regular nouns, keep the whole singular word and add s.');
 await expect(guide).toContainText('An apostrophe does not make a noun plural.');
 await expect(page.locator('.word-lab-workspace aside')).toHaveCount(0);
 await page.getByRole('button',{name:'Reread lesson pages',exact:true}).click();
 await expect(guide.locator('.adie-guide-cue')).toHaveText('Read the teaching pages');
 await page.getByRole('button',{name:'Return to the activity',exact:true}).click();
 await expect(guide.locator('.adie-guide-cue')).toHaveText('Check the ending: s · sh · ch · x · z');
 await guide.getByRole('button',{name:'Hear Adie',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>(window as typeof window & {pluralsSpeech:{text:string;lang:string;rate:number}[]}).pluralsSpeech.some(call=>call.text==='Check the ending: S, S H, C H, X, or Z. For these regular nouns, keep the whole singular word and add S. An apostrophe does not make a noun plural.'&&call.lang==='en-GB'&&Math.abs(call.rate-0.85)<0.0001))).toBe(true);
 let wrongArchery=true;
 for(let pass=0;pass<1;pass++){
  await aboveFold(page);await page.getByRole('button',{name:'Start archery',exact:true}).click();
  let s=await state(page);await page.getByRole('button',{name:/^Shoot /}).first().waitFor();if(pass===0)await page.screenshot({path:artifacts+'/archery.png',fullPage:true});await aboveFold(page);const current=s.archery[s.archeryPass];const ids=[...current.roundOrder];
  for(let i=0;i<ids.length;i++){const w=l.words.find(w=>w.id===ids[i])!;const answer=wrongArchery?w.base.word+"'s":w.word;
   const correct=!wrongArchery;
   await page.getByRole('button',{name:'Shoot '+answer,exact:true}).click();
   const feedback=page.locator('.activity-result-popup');await expect(feedback).toBeVisible();
   expect(await feedback.evaluate(el=>{const r=el.getBoundingClientRect(),front=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!front&&(front===el||el.contains(front));}),'Feedback is in front of the boards and bow').toBe(true);
   await expect.poll(async()=>Boolean((await state(page)).archery[pass].answers[w.id])).toBe(true);wrongArchery=false;
   if(!correct)await expect(feedback).toBeHidden({timeout:1000});
   if(correct){if(i===1&&pass===0)await page.screenshot({path:artifacts+'/correct-feedback.png'});await expect(feedback).toBeHidden({timeout:1000});await expect(page.locator('.greek-archery-game')).not.toHaveAttribute('data-balloon-phase','feedback');}
   if(i===0&&pass===0){await page.reload({waitUntil:'domcontentloaded'});await waitStage(page,'activity:archery');}
  }
  const summary=page.getByRole('region',{name:'Archery results',exact:true});await expect(summary).toBeVisible();await expect(summary.locator('tbody tr')).toHaveCount(l.words.length);s=await state(page);expect(s.archery).toHaveLength(1);for(const w of l.words){const row=summary.locator('tr').filter({has:page.getByRole('cell',{name:w.base.word,exact:true})});await expect(row).toContainText(s.archery[0].answers[w.id].correct?'Right':'Wrong');await expect(row.locator('td').last()).toHaveText(w.word);}await aboveFold(page);await page.screenshot({path:artifacts+'/archery-results.png',fullPage:true});await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('region',{name:'Archery results',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Start archery',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Continue lesson',exact:true}).click();await waitStage(page,'cover');expect((await state(page)).archery).toHaveLength(1);
 }
 await waitStage(page,'cover');await aboveFold(page);await page.screenshot({path:artifacts+'/cover.png',fullPage:true});
 for(let i=0;i<l.words.length;i++){const w=l.words[i];await page.getByRole('button',{name:'Hear the word',exact:true}).click();const shutter=page.getByRole('button',{name:/Slide the cover/});await shutter.focus();await shutter.press('Enter');await page.getByLabel('Type the whole word').fill(i===0?w.base.word:w.word);await page.getByRole('button',{name:'Check',exact:true}).click();await expect.poll(async()=>Object.hasOwn((await state(page)).coverAttempts,w.id)).toBe(true);await aboveFold(page);if(i===0){await page.reload({waitUntil:'domcontentloaded'});await waitStage(page,'cover');}await page.getByRole('button',{name:'Continue',exact:true}).click();}
 await waitStage(page,'dictation');await aboveFold(page);
 for(let i=0;i<l.words.length;i++){const w=l.words[i],answer=i===0?w.sentence.charAt(0).toLowerCase()+w.sentence.slice(1).replace(/[.!?]$/,''):w.sentence;await page.getByRole('button',{name:'Play sentence',exact:true}).click();await page.locator('textarea').fill(answer);await page.getByRole('button',{name:'Check sentence',exact:true}).click();await expect.poll(async()=>Object.hasOwn((await state(page)).dictationAttempts,w.id)).toBe(true);await aboveFold(page);if(i===0){await page.reload({waitUntil:'domcontentloaded'});await waitStage(page,'dictation');}await page.getByRole('button',{name:/Continue|Next sentence/}).click();}
 await waitStage(page,'reflection');await expect(page.getByText('Cover Check',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Continue reflection',exact:true})).toHaveCount(0);
 await expect(page.locator('[data-lesson-reflection]')).toHaveCount(1);
 await expect(page.locator('[data-reflection-sentence-comparisons]')).toHaveCount(1);
 const panels=await page.locator('.lesson-reflection-content>.reflection-panel').evaluateAll(elements=>elements.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,bottom:e.getBoundingClientRect().bottom})));
 expect(panels).toHaveLength(3);for(let at=1;at<panels.length;at++){expect(panels[at].x).toBe(panels[0].x);expect(panels[at].y).toBeGreaterThanOrEqual(panels[at-1].bottom);}
 await aboveFold(page);await page.locator('textarea').fill('I keep the whole singular noun and add s.');
 await page.getByRole('button',{name:'Finish lesson',exact:true}).scrollIntoViewIfNeeded();await expect(page.getByRole('button',{name:'Finish lesson',exact:true})).toBeVisible();
 const before=await state(page);expect(previewScore(before).guidedArcheryFirstPass).toBe(l.words.length-1);expect(previewScore(before).dictationTargetFirstCorrect).toBe(l.words.length);
 const stale=await page.context().newPage();await stale.goto('/dev/adle/plurals-s',{waitUntil:'domcontentloaded'});await expect(stale.getByRole('button',{name:'Finish lesson',exact:true})).toBeEnabled();
 await page.screenshot({path:artifacts+'/reflection.png',fullPage:true});await page.getByRole('button',{name:'Finish lesson',exact:true}).click();await expect(page.locator('[data-plurals-finished]')).toBeVisible();
 const saved=await state(page);expect(saved.finishCount).toBe(1);expect(saved.coverAttempts[l.words[0].id]).toBe(l.words[0].base.word);await stale.getByRole('button',{name:'Finish lesson',exact:true}).click();await expect(stale.locator('[data-plurals-finished]')).toBeVisible();expect(await state(stale)).toEqual(saved);await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('[data-plurals-finished]')).toBeVisible();expect(await state(page)).toEqual(saved);await stale.close();await page.screenshot({path:artifacts+'/finished.png',fullPage:true});expect(errors).toEqual([]);expect(writes).toEqual([]);
}

test('full six-word preview reaches Finish, reload and stale retry',async({page},info)=>{test.setTimeout(300000);await runLesson(page,false,info.outputDir);});
test('longer bases and selected finance/ancestry senses complete the same runtime',async({page},info)=>{test.setTimeout(300000);await runLesson(page,true,info.outputDir);});

test('one-word finance preview uses a countable support and completes Finish',async({page},info)=>{test.skip(info.project.name!=='desktop-chromium','Bounded short-lesson proof.');test.setTimeout(180000);await runLesson(page,false,info.outputDir,['stocks']);});
