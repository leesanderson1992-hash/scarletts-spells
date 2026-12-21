import type { EdSound } from './contracts';
export interface SoundBalloonWord {id:string;word:string;sound:EdSound}
export interface SoundBalloonRound {sound:EdSound;selections:readonly string[];elapsedMs:number}
export const ED_ROUND_SOUNDS=['d','t','id'] as const;
export function soundBalloonScore(round:SoundBalloonRound,pool:readonly SoundBalloonWord[]){
  if(!ED_ROUND_SOUNDS.includes(round.sound)||!Number.isFinite(round.elapsedMs)||round.elapsedMs<0||round.elapsedMs>11_000||round.selections.length>6||new Set(round.selections).size!==round.selections.length)throw Error('invalid_balloon_round');
  const chosen=round.selections.map(id=>{const w=pool.find(w=>w.id===id);if(!w)throw Error('unknown_balloon_word');return w;});
  return chosen.filter(w=>w.sound===round.sound).length*10;
}
export function soundBalloonRoundsValid(rounds:readonly SoundBalloonRound[],pool:readonly SoundBalloonWord[]){
  try{return rounds.length<=3&&rounds.every((r,i)=>r.sound===ED_ROUND_SOUNDS[i]&&soundBalloonScore(r,pool)>=0);}catch{return false;}
}
/** Every published word is eligible; pending targets appear before pool fill. */
export function soundBalloonWave(pool:readonly SoundBalloonWord[],targetIds:readonly string[],round:number){
  const unique=[...new Map(pool.map(w=>[w.id,w])).values()];
  const sound=ED_ROUND_SOUNDS[round];
  const selected=targetIds.flatMap(id=>unique.filter(w=>w.id===id));
  const rest=unique.filter(w=>!targetIds.includes(w.id));
  const seed=[...targetIds.join('')].reduce((n,c)=>n+c.charCodeAt(0),round*37);
  const offset=rest.length?seed%rest.length:0,rotated=[...rest.slice(offset),...rest.slice(0,offset)];
  for(const matches of [true,false])for(const word of rotated){
    if(selected.filter(w=>(w.sound===sound)===matches).length>=2)break;
    if((word.sound===sound)===matches&&!selected.some(w=>w.id===word.id))selected.push(word);
  }
  for(const word of rotated)if(selected.length<6&&!selected.some(w=>w.id===word.id))selected.push(word);
  return selected.slice(0,6);
}

/** Claim expiry synchronously: another timer callback cannot submit the same round. */
export function createSoundRoundExpiryLatch(){
 let claimed=false;
 return {reset(){claimed=false;},claim(now:number,deadline:number){if(claimed||now<deadline)return false;claimed=true;return true;}};
}
