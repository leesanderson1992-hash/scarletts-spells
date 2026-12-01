import assert from 'node:assert/strict';
import {greekBrowserSpeechPort} from '../components/adle/morphology/greek-browser-speech.ts';
const calls=[],pending=[];
class Utterance{constructor(text){this.text=text;this.onstart=null;this.onend=null;this.onerror=null;}}
let cancelInTurn=false;
const synthesis={getVoices:()=>[{name:'Daniel',lang:'en-GB'}],addEventListener(){},removeEventListener(){},cancel(){calls.push('cancel');cancelInTurn=true;setTimeout(()=>{cancelInTurn=false;},0);},speak(u){calls.push('speak');pending.push(u);if(cancelInTurn){u.onend?.();return;}u.onstart?.();}};
globalThis.window={speechSynthesis:synthesis,SpeechSynthesisUtterance:Utterance};globalThis.SpeechSynthesisUtterance=Utterance;
const events=[],port=greekBrowserSpeechPort(),handlers={start:()=>events.push('start'),end:()=>events.push('end'),error:()=>events.push('error')};
const stop=port.speak('First sentence.',handlers);
assert.deepEqual(calls,['speak'],'An idle first play must not cancel immediately before speaking.');
assert.deepEqual(events,['start'],'The real browser start callback must remain required.');
pending.at(-1).onend?.();assert.deepEqual(events,['start','end']);stop();
assert.deepEqual(calls,['speak'],'Cleaning up completed playback must not cancel the idle engine.');
const stopReplay=port.speak('Replay sentence.',handlers);stopReplay();const stopped=pending.at(-1),before=events.length;
const stopNext=port.speak('Next sentence.',handlers);assert.equal(calls.at(-1),'cancel','A replacement waits for an active cancellation to settle.');await new Promise(r=>setTimeout(r,10));assert.equal(calls.at(-1),'speak');assert.equal(events.at(-1),'start');stopped.onend?.();assert.equal(events.length,before+1,'Cancelled callbacks cannot complete the replacement.');
pending.at(-1).onend?.();stopNext();assert.equal(events.at(-1),'end');
const stopQueued=port.speak('Interrupted.',handlers);stopQueued();const count=calls.length,stopBeforeLaunch=port.speak('Cancelled before launch.',handlers);stopBeforeLaunch();await new Promise(r=>setTimeout(r,10));assert.equal(calls.length,count,'Cancelled deferred playback must never speak.');
console.log(JSON.stringify({status:'passed',checks:7,scope:'Browser adapter cancellation lifecycle; real start and end callbacks remain required.'},null,2));
