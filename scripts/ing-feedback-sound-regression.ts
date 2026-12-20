import assert from 'node:assert/strict';
import { playInteractionSound } from '../components/adle/activities/shared/sound';
const original = Object.getOwnPropertyDescriptor(globalThis,'window');
const starts:number[]=[]; let resumes=0;
class AudioContextFixture {
  state='suspended'; currentTime=0; destination={};
  resume(){resumes++; return Promise.resolve();}
  createOscillator(){return {type:'sine',frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(node:unknown){return node;},start(at:number){starts.push(at);},stop(){}};}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
}
Object.defineProperty(globalThis,'window',{configurable:true,value:{AudioContext:AudioContextFixture}});
try {
  playInteractionSound('sparkle'); assert.equal(starts.length,3,'correct-answer chime schedules three tones');
  playInteractionSound('resist'); assert.equal(starts.length,4,'incorrect-answer tone is scheduled');
  playInteractionSound('resist'); assert.equal(starts.length,5,'repeated incorrect answers still make a sound');
  playInteractionSound('snap'); playInteractionSound('complete'); assert.equal(starts.length,7);
  playInteractionSound('sparkle',true); playInteractionSound('resist',true); assert.equal(starts.length,7,'mute is respected');
  assert(resumes>0,'suspended browser context is resumed on interaction');
} finally {if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window');}
console.log('Correct/incorrect/repeated-answer sound scheduling and mute checks passed; this is not an audible playback test.');
