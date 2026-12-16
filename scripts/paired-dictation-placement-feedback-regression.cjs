/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the real checked activity in a disposable browser. */
const assert = require('node:assert/strict');
const http = require('node:http');
const {build} = require('esbuild');
const {chromium, expect} = require('@playwright/test');
(async () => {
  const source = `import React from 'react';import {createRoot} from 'react-dom/client';
    import {SentenceDictation} from './components/adle/activities/shared/sentence-dictation';
    const root=createRoot(document.getElementById('root'));
    window.renderCase=(reversed,values)=>{const words=reversed?['easiest','easier']:['easier','easiest'];
      root.render(React.createElement(SentenceDictation,{mode:'paired_word_gaps',sentence:{id:'test',segments:['First ',' then ','.'],targets:words.map((word,i)=>({canonicalWordId:word,word,audioText:word,degree:word==='easier'?'comparative':'superlative'}))},audioOrder:[1,0],values,checked:true,stepLabel:'Test',onValuesChange(){},onCheck(){},onContinue(){}}));};
    window.renderCase(false,['easiest','easier']);`;
  const bundle = await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
  const server = http.createServer((req,res)=>{if(req.url==='/app.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);}else if(req.url.includes('/api/')){res.setHeader('Content-Type','application/json');res.end('{"src":null}');}else res.end('<div id="root"></div><script src="/app.js"></script>');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
    for(const reversed of [false,true]) {
      const wrong = reversed?['easier','easiest']:['easiest','easier'];
      await page.evaluate(({reversed,wrong})=>window.renderCase(reversed,wrong),{reversed,wrong});
      await expect(page.getByRole('status')).toHaveText('Not correct: the words are in the wrong gaps.');
      await expect(page.locator('[data-gap-result="wrong_gap"]')).toHaveCount(2);
      await expect(page.locator('[data-gap-result="correct"]')).toHaveCount(0);
      await expect(page.getByText('You kept all the word parts.',{exact:true})).toHaveCount(0);
      const cards = page.locator('[data-gap-result="wrong_gap"]');
      for(let i=0;i<2;i++) {await expect(cards.nth(i)).toContainText(`Gap ${i+1}: Wrong gap`);await expect(cards.nth(i)).toContainText('Spelling correct.');assert((await cards.nth(i).getAttribute('class')).includes('bg-amber-100'));}
      const right = [...wrong].reverse();await page.evaluate(({reversed,right})=>window.renderCase(reversed,right),{reversed,right});
      await expect(page.getByRole('status')).toHaveText('Both words are correct and in the right gaps.');
      await expect(page.locator('[data-gap-result="correct"]')).toHaveCount(2);
    }
    await page.evaluate(()=>window.renderCase(false,['easier','easier']));
    await expect(page.getByRole('status')).toHaveText('Not correct: check your spelling and gap choices.');
    await expect(page.locator('[data-gap-result="correct"]')).toHaveCount(1);
    await expect(page.locator('[data-gap-result="check_spelling"]')).toHaveCount(1);
    console.log('PASS: swapped words are explicitly wrong in both sentence orders; spelling credit stays separate; only right words in right gaps get correct feedback; duplicate answers are not both credited.');
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
