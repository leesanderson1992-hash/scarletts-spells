"use client";
import type { GreekSpeechPort } from '@/lib/adle/morphology/greek-device-speech';
let activeUtterance: SpeechSynthesisUtterance | null = null;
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
      synthesis.cancel();
      const utterance=new SpeechSynthesisUtterance(text);
      activeUtterance=utterance;
      utterance.lang='en-GB';utterance.voice=british;utterance.rate=0.7;
      let cancelled=false;
      utterance.onstart=()=>{if(!cancelled && activeUtterance===utterance)events.start();};
      utterance.onend=()=>{if(!cancelled && activeUtterance===utterance)events.end();};
      utterance.onerror=()=>{if(!cancelled && activeUtterance===utterance)events.error();};
      synthesis.speak(utterance);
      return ()=>{cancelled=true;utterance.onstart=null;utterance.onend=null;utterance.onerror=null;if(activeUtterance===utterance){activeUtterance=null;synthesis.cancel();}};
    }
  };
}
