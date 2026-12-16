/* eslint-disable @typescript-eslint/no-require-imports -- Run the actual React controls in a disposable browser. */
const assert = require('node:assert/strict');
const http = require('node:http');
const { build } = require('esbuild');
const { chromium, expect } = require('@playwright/test');

(async () => {
  const source = `import React from 'react'; import {createRoot} from 'react-dom/client';
    import {SentenceDictation} from './components/adle/activities/shared/sentence-dictation';
    import {HearWordButton} from './components/adle/activities/shared/authored-audio';
    const root=createRoot(document.getElementById('root'));
    const targets=['happier','happiest'].map((word,i)=>({word,audioText:word,degree:i?'superlative':'comparative'}));
    window.renderKind=(recordingKind)=>root.render(React.createElement(HearWordButton,{word:'happier',kind:'dictation',recordingKind}));
    root.render(React.createElement(React.Fragment,null,
      React.createElement(SentenceDictation,{mode:'paired_word_gaps',sentence:{id:'test',segments:['It is ',' and the other is ','.'],targets},audioOrder:[1,0],values:['',''],checked:false,stepLabel:'Test',onValuesChange(){},onCheck(){},onContinue(){}}),
      React.createElement(HearWordButton,{word:'This puzzle is happier.',kind:'dictation',label:'Hear sentence'})));`;
  const bundle = await build({ stdin: { contents: source, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } });
  const lookups = [];
  const server = http.createServer((req, res) => {
    if (req.url === '/app.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(bundle.outputFiles[0].contents); }
    if (req.url === '/api/teaching-dictionary/british-recording') {
      let body = ''; req.on('data', chunk => body += chunk); req.on('end', () => {
        lookups.push(JSON.parse(body)); res.setHeader('Content-Type', 'application/json'); res.end('{"src":null}');
      }); return;
    }
    res.end('<div id="root"></div><script src="/app.js"></script>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.spoken = [];
      window.speechSynthesis.speak = utterance => window.spoken.push({text:utterance.text,rate:utterance.rate,lang:utterance.lang});
    });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await expect(page.getByRole('button', { name: 'Hear word 1', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Hear word 2', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Hear sentence', exact: true })).toBeEnabled();
    assert.deepEqual(lookups.sort((a,b) => a.text.localeCompare(b.text)), [
      {text:'happier',kind:'word'}, {text:'happiest',kind:'word'}, {text:'This puzzle is happier.',kind:'sentence'},
    ].sort((a,b) => a.text.localeCompare(b.text)));
    await page.getByRole('button', { name: 'Hear word 1', exact: true }).click();
    const spoken = await page.evaluate(() => window.spoken);
    assert.equal(spoken.length, 1); assert.equal(spoken[0].text, 'happiest'); assert.equal(spoken[0].lang, 'en-GB');
    assert(Math.abs(spoken[0].rate - 0.7) < 0.000001, 'Dictation retains its slow fallback rate');
    await page.evaluate(() => window.renderKind('sentence'));
    await expect(page.getByRole('button', { name: 'Hear the word', exact: true })).toBeEnabled();
    await page.evaluate(() => window.renderKind('word'));
    await expect(page.getByRole('button', { name: 'Hear the word', exact: true })).toBeEnabled();
    assert.deepEqual(lookups.slice(-2), [{text:'happier',kind:'sentence'},{text:'happier',kind:'word'}], 'Changing recording kind must invalidate the lookup cache');
    console.log('PASS: paired words request word recordings in their authored order; sentences remain separate; cache changes and slow British fallback pass. Playback listening is a separate staging check.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
