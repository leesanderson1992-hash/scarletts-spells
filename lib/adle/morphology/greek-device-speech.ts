/** Playback events are a dictation readiness gate, never proof of human hearing or spelling mastery. */
export interface GreekSpeechTarget { canonicalWordId: string; utteranceSha256: string; text: string }
export interface GreekSpeechReceipt { schemaVersion: 1; canonicalWordId: string; utteranceSha256: string; language: 'en-GB'; rate: 0.7; startedAt: number; endedAt: number }
export type GreekSpeechState = { status: 'idle' | 'loading' | 'queued' | 'speaking' | 'complete' | 'muted' | 'unavailable' | 'error'; receipt: GreekSpeechReceipt | null };
export interface GreekSpeechPort {
  available(): boolean;
  /** Optional asynchronous device-voice initialization; no playback receipt. */
  prepare?(events:{ready():void;unavailable():void}):()=>void;
  speak(text: string, events: { start(): void; end(): void; error(): void }): () => void;
}
export function greekSpeechReceiptValid(value: unknown, target: Pick<GreekSpeechTarget,'canonicalWordId'|'utteranceSha256'>): value is GreekSpeechReceipt {
  if(!value || typeof value!=='object' || Array.isArray(value))return false;
  const r=value as GreekSpeechReceipt;
  return Object.keys(r).length===7 && r.schemaVersion===1 && r.canonicalWordId===target.canonicalWordId && r.utteranceSha256===target.utteranceSha256 && /^[a-f0-9]{64}$/.test(r.utteranceSha256) && r.language==='en-GB' && r.rate===0.7 && Number.isSafeInteger(r.startedAt) && r.startedAt>=0 && Number.isSafeInteger(r.endedAt) && r.endedAt>r.startedAt;
}
export function createGreekDeviceSpeech(input: { target: GreekSpeechTarget; port: GreekSpeechPort; now:()=>number; onState:(state:GreekSpeechState)=>void; initialReceipt?: GreekSpeechReceipt; timers?: { set(callback:()=>void,ms:number):unknown; clear(handle:unknown):void } }) {
  const target=structuredClone(input.target);
  const safeCancel=(fn:(()=>void)|null)=>{try{fn?.();}catch{/* Cancellation cannot restore readiness or publish late callbacks. */}};
  let disposed=false, muted=false, generation=0, cancel:(()=>void)|null=null, deadline:unknown=null;
  const timers=input.timers??{set:(fn:()=>void,ms:number)=>setTimeout(fn,ms),clear:(handle:unknown)=>clearTimeout(handle as ReturnType<typeof setTimeout>)};
  const clearDeadline=()=>{if(deadline!==null){timers.clear(deadline);deadline=null;}};
  let state:GreekSpeechState={status:greekSpeechReceiptValid(input.initialReceipt,target)?'complete':'idle',receipt:greekSpeechReceiptValid(input.initialReceipt,target)?structuredClone(input.initialReceipt):null};
  const publish=(next:GreekSpeechState)=>{ if(disposed)return; state=next; input.onState(structuredClone(state)); };
  function stop(){generation++;clearDeadline();const old=cancel;cancel=null;safeCancel(old);}
  function play(){
    if(disposed)return;
    stop();
    if(muted){publish({status:'muted',receipt:null});return;}
    let available=false;try{available=input.port.available();}catch{/* Treat device failures as unavailable. */}
    if(!target.text.trim() || !/^[a-f0-9]{64}$/.test(target.utteranceSha256) || (!available&&!input.port.prepare)){publish({status:'unavailable',receipt:null});return;}
    const epoch=generation;
    let startedAt:number|null=null, finished=false, preparing=!available;
    const current=()=>!disposed&&!muted&&generation===epoch&&!finished;
    const fail=()=>{if(!current())return;finished=true;clearDeadline();publish({status:'error',receipt:null});const old=cancel;cancel=null;safeCancel(old);};
    const unavailable=()=>{if(!current())return;finished=true;clearDeadline();publish({status:'unavailable',receipt:null});const old=cancel;cancel=null;safeCancel(old);};
    function speak(){
      if(!current())return;
      publish({status:'queued',receipt:null});
      if(!current())return;
      try {
        const stopSpeech=input.port.speak(target.text,{
          start(){if(!current() || startedAt!==null)return;startedAt=input.now();clearDeadline();deadline=timers.set(fail,90000);publish({status:'speaking',receipt:null});},
          end(){if(!current())return;finished=true;clearDeadline();const receipt:GreekSpeechReceipt={schemaVersion:1,canonicalWordId:target.canonicalWordId,utteranceSha256:target.utteranceSha256,language:'en-GB',rate:0.7,startedAt:startedAt??-1,endedAt:input.now()};publish(greekSpeechReceiptValid(receipt,target)?{status:'complete',receipt}:{status:'error',receipt:null});},
          error:fail,
        });
        if(current())cancel=stopSpeech;else safeCancel(stopSpeech);
      } catch {fail();}
    }
    // Voice initialization consumes the existing15second start window; it
    // does not extend the actual start/end policy or create readiness.
    deadline=timers.set(()=>{if(preparing)unavailable();else fail();},15000);
    if(available){speak();return;}
    publish({status:'loading',receipt:null});
    if(!current())return;
    try{
      const cancelPreparation=input.port.prepare!({
        ready(){if(!current()||!preparing)return;preparing=false;const old=cancel;cancel=null;safeCancel(old);speak();},
        unavailable(){if(preparing)unavailable();},
      });
      if(current()&&preparing)cancel=cancelPreparation;else safeCancel(cancelPreparation);
    }catch{unavailable();}

  }
  return {play,getState:()=>structuredClone(state),setMuted(value:boolean){if(disposed||value===muted)return;muted=value;stop();publish({status:value?'muted':'idle',receipt:null});},dispose(){if(disposed)return;disposed=true;stop();}};
}
