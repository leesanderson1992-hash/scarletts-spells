"use client";
import type { GreekSpeechPort } from '@/lib/adle/morphology/greek-device-speech';
let activeUtterance: SpeechSynthesisUtterance | null = null;
let deferNextSpeech = false;
/** Never requests a recording, fetches audio, or calls a paid provider. */
export function greekBrowserSpeechPort(): GreekSpeechPort {
  const supported=()=>typeof window!=='undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const voice=()=>supported()?window.speechSynthesis.getVoices().find(v=>/^en[-_]GB$/i.test(v.lang)):undefined;
  return {
    available:()=>!!voice(),
    prepare(events){
      if(!supported()){events.unavailable();return ()=>{};}
      const synthesis=window.speechSynthesis;
      let cancelled=false;
      const cleanup=()=>{cancelled=true;synthesis.removeEventListener('voiceschanged',check);};
      function check(){
        if(cancelled)return;
        try{if(voice()){cleanup();events.ready();}}catch{cleanup();events.unavailable();}
      }
      synthesis.addEventListener('voiceschanged',check);
      check(); // Covers a voice arriving between available() and subscription.
      return cleanup;
    },
    speak(text,events){
      const british=voice();if(!british)throw new Error('british_device_voice_unavailable');
      const synthesis=window.speechSynthesis;
      // Chromium can end a new utterance without starting it when cancel()
      // and speak() run in the same task. Cancel only our unfinished speech.
      if(activeUtterance){
        activeUtterance.onstart=null;activeUtterance.onend=null;activeUtterance.onerror=null;
        activeUtterance=null;deferNextSpeech=true;synthesis.cancel();
      }
      const utterance=new SpeechSynthesisUtterance(text);
      activeUtterance=utterance;
      utterance.lang='en-GB';utterance.voice=british;utterance.rate=0.7;
      let cancelled=false, spoken=false;
      let launchTimer:ReturnType<typeof setTimeout>|null=null;
      utterance.onstart=()=>{if(!cancelled && activeUtterance===utterance)events.start();};
      utterance.onend=()=>{if(!cancelled && activeUtterance===utterance){activeUtterance=null;events.end();}};
      utterance.onerror=()=>{if(!cancelled && activeUtterance===utterance){activeUtterance=null;events.error();}};
      const launch=()=>{launchTimer=null;if(cancelled||activeUtterance!==utterance)return;deferNextSpeech=false;spoken=true;synthesis.speak(utterance);};
      if(deferNextSpeech)launchTimer=setTimeout(launch,0);else launch();
      return ()=>{cancelled=true;if(launchTimer!==null)clearTimeout(launchTimer);utterance.onstart=null;utterance.onend=null;utterance.onerror=null;if(activeUtterance===utterance){activeUtterance=null;if(spoken){deferNextSpeech=true;synthesis.cancel();}}};
    }
  };
}
