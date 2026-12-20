import assert from 'node:assert/strict';
import {deviceSpeechText} from '../lib/adle/device-pronunciation';
import {speakAuthoredNarration} from '../components/adle/activities/shared/narration';
const pronunciation={word:'retying',ipa:'/ˌriːˈtaɪ.ɪŋ/'};
assert.equal(deviceSpeechText('retying',pronunciation),'ree tying');
assert.equal(deviceSpeechText('She is retying her loose shoelace.',pronunciation),'She is ree tying her loose shoelace.');
assert.equal(deviceSpeechText('retie',{word:'retie',ipa:'/ˌriːˈtaɪ/'}),'ree tie');
assert.equal(deviceSpeechText('retying',{word:'retying',ipa:'/rɛˈtiːɪŋ/'}),'retying','a different selected pronunciation must not inherit the respelling');
assert.equal(deviceSpeechText('retying'),'retying','unqualified text is unchanged');
assert.equal(deviceSpeechText('She is untying a knot.',pronunciation),'She is untying a knot.');
assert.equal(deviceSpeechText('Retie and retying.',pronunciation),'Retie and ree tying.');
assert.equal(deviceSpeechText('retying retying',pronunciation),'retying retying','ambiguous target positions are untouched');
const originals=['window','SpeechSynthesisUtterance'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)] as const);
const spoken:{text:string;lang:string;rate:number;voice:unknown}[]=[];
const british={lang:'en-GB',name:'fixture British voice'};
try{
 Object.defineProperty(globalThis,'window',{configurable:true,value:{speechSynthesis:{cancel(){},getVoices(){return[british];},speak(u:typeof spoken[number]){spoken.push(u);}},SpeechSynthesisUtterance:class{}}});
 Object.defineProperty(globalThis,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(public text:string){} }});
 speakAuthoredNarration('retying','word',pronunciation);
 speakAuthoredNarration('She is retying her loose shoelace.','dictation',pronunciation);
 assert.deepEqual(spoken.map(x=>x.text),['ree tying','She is ree tying her loose shoelace.']);
 assert(spoken.every(x=>x.lang==='en-GB'&&x.voice===british));
 assert.deepEqual(spoken.map(x=>x.rate),[0.8,0.7]);
}finally{for(const[key,value]of originals){if(value)Object.defineProperty(globalThis,key,value);else Reflect.deleteProperty(globalThis,key);}}
console.log('PASS selected canonical IPA gates retie/retying device speech; actual utterance text, British voice and rates checked. Audible listening remains a separate check.');
