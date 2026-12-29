"use client";

import Image from 'next/image';
import {useState} from 'react';

export type PluralReadingLayout='irregular-inside'|'irregular-whole'|'irregular-same'|'multiplication'|'power'|'sounds'|'stop'|'es-sidekick'|'es-suspects'|'es-already-e'|'ies-battle'|'ies-sounds'|'ies-rewind'|'ves-transform'|'ves-sounds'|'ves-stubborn';
// Owner-authored teaching examples, coded here without a Dictionary dependency.
const snake='https://images.openai.com/static-rsc-4/cM_IR-bkvU8A6WFHPMoV_MfjGBlh3N1ujJFpgKIHtYsKQAbyNYP73m7JgzzFWaht5m7uSAFFITyJMxV54yFHFRgoIsCrBmWDJ2-6sNg7a1BsnwP5xc9HDCk6RX-fHyd31xiX6q7lKurPAEauGpCpa5TzcbZU9FZeScG02xTBums?purpose=inline';
const bee='https://images.openai.com/static-rsc-4/2tVi78A1OX3TkdGP-n4K8EspvmuMnQJ2sf2CKuXbWQY8uX1lRMzHdgYW5h9_J9Ta-G8J_CW_X0dDt7GN0RMdpidFzZGpoCYJxJ3lDkG8GrecpV9nwbeZC-7FbpL11MlgTOFRPXdCkqIfpNvEtPKBXrtVg0MMPnxEZtZ7CKIZOcQwv6vSTanWOROCZJnC56OE?purpose=inline';
function SoundPicture({src,animal}:{src:string;animal:'snake'|'bee'}){
 const [loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false);
 return <span className="plural-picture"><span className="plural-animal" role="img" aria-label={animal} style={{visibility:loaded?'hidden':'visible'}}>{animal==='snake'?'🐍':'🐝'}</span>{!failed&&<Image src={src} alt={animal==='snake'?'A green snake hissing':'A flying bee'} unoptimized loading="eager" width={100} height={80} style={{opacity:loaded?1:0}} onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>}</span>;
}
function MotorPicture({vibrating}:{vibrating:boolean}){
 return <svg className="plural-motor-picture" viewBox="0 0 220 100" role="img" aria-label={vibrating?'A motor vibrating, with motion lines':'A quiet motor with no vibration'}><rect x="40" y="76" width="120" height="12" rx="6" fill="#53617d"/><rect x="48" y="23" width="104" height="55" rx="16" fill={vibrating?'#9b7bda':'#62ac9a'} stroke="#394b6b" strokeWidth="3"/><path d="M152 43h30v15h-30" fill="#bfc8db" stroke="#394b6b" strokeWidth="3"/><path d="M36 35h13v30H36z" fill="#d3dced" stroke="#394b6b" strokeWidth="3"/><circle cx="83" cy="44" r="4" fill="#273453"/><circle cx="116" cy="44" r="4" fill="#273453"/><path d="M88 58q12 12 24 0" fill="none" stroke="#273453" strokeWidth="3" strokeLinecap="round"/>{vibrating?<g fill="none" stroke="#9464ce" strokeWidth="4" strokeLinecap="round"><path d="M24 26q-12 24 0 48M12 20q-14 30 0 60M191 26q13 24 0 48M203 20q14 30 0 60"/></g>:null}</svg>;
}
export function PluralReadingPage({layout,title}:{layout:PluralReadingLayout;title:string}){
 return <article className="plural-reading" data-plural-slide={layout} aria-label={title}>
  <h1>{title}</h1>
  {layout==='multiplication'&&<>
   <h2 className="plural-reading-subtitle">The great multiplication invasion!</h2>
   <p>Imagine you have a dragon. One dragon is probably enough trouble. But what happens if another dragon arrives? And another? Suddenly, you have <strong>dragons!</strong></p>
   <div className="plural-panels"><p><strong>Singular</strong> means there is just one.</p><p><strong>Plural</strong> means there is more than one.</p></div>
   <table><thead><tr><th>Singular (one)</th><th>Plural (more than one)</th></tr></thead><tbody>{[['One dragon','Three dragons'],['One goblin','Seven goblins'],['One alien','Ten aliens'],['One monster','A hundred monsters']].map(([one,many])=><tr key={one}><td>{one}</td><td>{many}</td></tr>)}</tbody></table>
   <p>There are different spelling rules for transforming singular nouns into plurals. Let’s unlock the most common one!</p>
  </>}

  {layout==='irregular-inside'&&<><p>Some nouns change inside when there is more than one. Learn the singular and plural together.</p><div className="plural-panels">{[['foot','feet'],['tooth','teeth'],['man','men'],['woman','women'],['mouse','mice'],['goose','geese']].map(([one,many])=><section key={one}><strong>{one} → {many}</strong></section>)}</div><p className="plural-tip">These are memory groups, not a rule for changing every noun. Say the pair, then spell the whole plural.</p></>}
  {layout==='irregular-whole'&&<><p>Some plurals need a different whole form. Adding s does not give the irregular form we are learning.</p><div className="plural-panels">{[['child','children'],['person','people'],['ox','oxen'],['die','dice']].map(([one,many])=><section key={one}><strong>{one} → {many}</strong></section>)}</div><p>Learn each pair together. An apostrophe does not make a noun plural.</p><p className="plural-tip">Some plurals change; some stay the same. Say the singular, then spell its plural.</p></>}
  {layout==='irregular-same'&&<><p>Sometimes the word stays exactly the same. The number and sentence tell us whether there is one or more than one.</p><table><thead><tr><th>Singular</th><th>Plural</th></tr></thead><tbody>{['sheep','deer','fish','series','species'].map(word=><tr key={word}><td>one {word}</td><td>three {word}</td></tr>)}</tbody></table><div className="plural-panels"><p><strong>Both</strong> means this spelling can name one or more than one.</p><p>Dice can also mean one game cube in British English. We are learning the pair <strong>die → dice</strong>.</p></div><p className="plural-tip">Check the meaning and quantity. Don’t add extra letters to an unchanged plural.</p></>}
  {layout==='ves-transform'&&<>
   <p>Imagine a pack of hungry <strong className="plural-intentional-error">wolfs</strong> approaching a village, armed with <strong className="plural-intentional-error">knifes</strong>, ready to steal some <strong className="plural-intentional-error">loafs</strong> of bread.</p>
   <p><strong>Something doesn’t look quite right!</strong></p>
   <p>Some nouns ending in <strong>-f</strong> or <strong>-fe</strong> undergo a special transformation when they become plural. The <strong>f</strong> sound changes to a <strong>v</strong> sound, and the spelling changes too.</p>
   <div className="plural-ves-equations">{[['wol','f','wolves'],['lea','f','leaves'],['kni','fe','knives'],['li','fe','lives']].map(([stem,ending,plural])=><p key={plural}><span>{stem}<del>{ending}</del></span><span aria-hidden="true">→</span><strong>{plural}</strong></p>)}</div>
   <p className="plural-tip"><strong>Spelling rule:</strong> Replace the final <strong>-f</strong> or <strong>-fe</strong> with <strong>-ves</strong>.</p>
  </>}
  {layout==='ves-sounds'&&<>
   <p>Unlike some plural spelling rules, this time your ears can provide a valuable clue!</p>
   <p>Place your top teeth gently against your bottom lip and make the <strong>/f/</strong> sound. Now make the <strong>/v/</strong> sound.</p>
   <p>Can you feel the vibration in your throat when you make the /v/ sound?</p>
   <div className="plural-panels plural-ves-motors">{[{title:'The silent motor',vibrating:false,sound:'f',copy:'No vibration',words:['Leaf','Thief','Shelf','Wolf']},{title:'The vibrating motor',vibrating:true,sound:'v',copy:'Vibration',words:['Leaves','Thieves','Shelves','Wolves']}].map(group=><section key={group.sound}><h2>{group.title}</h2><MotorPicture vibrating={group.vibrating}/><p><strong>/{group.sound}/</strong> – {group.copy}</p><ul>{group.words.map(word=><li key={word}>{word}</li>)}</ul></section>)}</div>
   <p>Listen carefully as you transform each word into its plural. Can you hear the <strong>/f/</strong> changing into <strong>/v/</strong>?</p>
   <p className="plural-tip"><strong>Top tip:</strong> If the /f/ sound transforms into /v/ when you say the plural, replace <strong>-f</strong> or <strong>-fe</strong> with <strong>-ves</strong>.</p>
  </>}
  {layout==='ves-stubborn'&&<>
   <p>Not every <strong>f</strong> is willing to transform. Some stubborn nouns refuse to change and simply add <strong>-s</strong>.</p>
   <table><thead><tr><th>Transform into -ves</th><th>Preserve and add -s</th></tr></thead><tbody>{[['Wolf','wolves','Roof','roofs'],['Shelf','shelves','Cliff','cliffs'],['Thief','thieves','Chief','chiefs'],['Loaf','loaves','Belief','beliefs'],['Knife','knives','Safe','safes']].map(([one,many,keep,plural])=><tr key={one}><td>{one} → <strong>{many}</strong></td><td>{keep} → <strong>{plural}</strong></td></tr>)}</tbody></table>
   <p>There are even some flexible words, such as <strong>dwarf</strong>, that accept both <em>dwarfs</em> and <em>dwarves</em>.</p>
   <p>Unfortunately, there is no completely reliable spelling rule to predict which nouns will transform. Listening carefully and becoming familiar with these words are your best weapons.</p>
   <section className="plural-mantra"><h2>Your memory trick</h2><p><strong>If F turns to V, it’s VES you need!</strong><br/><strong>If F stays the same, just add S to the game!</strong></p></section>
  </>}
  {layout==='power'&&<>
   <p>The letter <strong>s</strong> has an incredible superpower: it can multiply things!</p>
   <p>For most nouns, we simply keep the original word exactly as it is and attach an <strong>-s</strong> to the end.</p>
   <div className="plural-equations">{['robot','banana','pirate','unicorn'].map(word=><p key={word}><span>{word}</span><span>+</span><strong>s</strong><span>→</span><span>{word}<strong>s</strong></span></p>)}</div>
   <p className="plural-tip"><strong>The golden rule:</strong> Preserve the base word and add <strong>-s</strong>.</p>
   <p>No disappearing letters. No doubling letters. No complicated transformations. Just one powerful little letter!</p>
  </>}
  {layout==='sounds'&&<>
   <p>The plural <strong>-s</strong> is a master of disguise. Listen for its different sounds!</p>
   <div className="plural-panels plural-sounds">{[{title:'The hissing S',sound:'s',animal:'snake' as const,src:snake,words:['cats','books','cups','bats']},{title:'The buzzing S',sound:'z',animal:'bee' as const,src:bee,words:['dogs','pens','frogs','drums']}].map(group=><section key={group.sound}><h2>{group.title}</h2><SoundPicture src={group.src} animal={group.animal}/><p>Sounds like <strong>/{group.sound}/</strong>.</p><ul>{group.words.map(word=><li key={word}>{word.slice(0,-1)}<strong>s</strong></li>)}</ul></section>)}</div>
   <section className="plural-fizz" aria-labelledby="plural-fizz-title">
    <h2 id="plural-fizz-title">The /iz/ in Fizz</h2>
    <div className="plural-fizz-body">
     <Image className="plural-fizz-picture" src="/adle/plurals/happy-fizzy-drink.png" alt="A happy fizzy drink with sparkling bubbles" width={160} height={160}/>
     <div className="plural-fizz-copy">
      <p>If a word ends in a silent <strong>-e</strong> immediately after a hissing or buzzing sound, we still only add <strong>-s</strong>, but the silent <strong>e</strong> comes to life! Together, the <strong>e</strong> and <strong>s</strong> make an extra syllable (/iz/).</p>
      <ul>{[['face','faces'],['rose','roses'],['bridge','bridges'],['horse','horses']].map(([base,plural])=><li key={base}>{base} → <strong>{plural}</strong></li>)}</ul>
     </div>
    </div>
   </section>
   <p className="plural-tip"><strong>Top tip:</strong> The sound may change, but the spelling rule stays the same — just add <strong>-s</strong>!</p>
  </>}
  {layout==='es-sidekick'&&<>
   <p>Adding <strong>-s</strong> is usually the easiest way to create a plural. But some words end in sounds that make adding another /s/ or /z/ sound awkward to pronounce.</p>
   <p>Imagine trying to say <strong>brushs</strong> or <strong>boxs</strong>. It&apos;s a bit of a tongue-twister!</p>
   <p>Luckily, the letter <strong>e</strong> comes to the rescue. It creates an extra syllable, making the plural much easier to pronounce.</p>
   <table><thead><tr><th>Singular</th><th>Transformation</th><th>Plural</th></tr></thead><tbody>{[['Witch','witch','witches'],['Fox','fox','foxes'],['Witness','witness','witnesses'],['Ambush','ambush','ambushes']].map(([singular,base,plural])=><tr key={base}><td>{singular}</td><td>{base} + <strong>es</strong></td><td>{plural}</td></tr>)}</tbody></table>
   <p>The <strong>-es</strong> ending makes an extra <strong>/iz/</strong> sound.</p>
   <p className="plural-tip"><strong>Spelling rule:</strong> Preserve the base word and add <strong>-es</strong>.</p>
  </>}
  {layout==='es-suspects'&&<>
   <p>How do we know when to call upon our new spelling sidekick?</p><p>Look out for nouns ending in these letters:</p>
   <div className="plural-es-suspects">{[['s','virus','viruses'],['ss','boss','bosses'],['sh','crash','crashes'],['ch','witch','witches'],['x','box','boxes'],['z','waltz','waltzes']].map(([ending,base,plural])=><section key={ending}><h2>-{ending}</h2><p>{base} → <strong>{plural}</strong></p></section>)}</div>
   <p>These words typically end in hissing, buzzing or shushing sounds. Adding <strong>-es</strong> creates a separate syllable so the plural can be pronounced clearly.</p>
   <p className="plural-tip"><strong>Top tip:</strong> Say the singular and plural aloud. Can you hear an extra syllable appearing?<br/><em>Fox</em> (1 syllable) → <em>Foxes</em> (2 syllables)</p>
   <p>Watch out! Some words ending in <strong>-ch</strong> make a /k/ sound, such as <em>stomach</em>. These usually just add <strong>-s</strong>.</p>
  </>}
  {layout==='es-already-e'&&<>
   <p>Before you add <strong>-es</strong>, check whether the word already ends in a silent <strong>e</strong>.</p>
   <p>If it does, you only need to add <strong>-s</strong>, even though the plural gains an extra /iz/ syllable.</p>
   <table><thead><tr><th>Add -es</th><th>Already has an e: add -s</th></tr></thead><tbody>{[['witch','witches','niche','niches'],['buzz','buzzes','maze','mazes'],['class','classes','horse','horses'],['wish','wishes','face','faces']].map(([base,plural,other,others])=><tr key={base}><td>{base} → <strong>{plural}</strong></td><td>{other} → <strong>{others}</strong></td></tr>)}</tbody></table>
   <p>Why recruit another <strong>e</strong> when there&apos;s already one doing the job?</p>
   <div className="plural-tip"><strong>Remember:</strong><ul><li>Listen for the extra /iz/ syllable.</li><li>Inspect the ending of the base word.</li><li>If an <strong>e</strong> is needed, add <strong>-es</strong>.</li><li>If the silent <strong>e</strong> is already there, just add <strong>-s</strong>.</li></ul></div>
   <p><strong>Let your ears detect the sound, but your eyes decide the spelling!</strong></p>
  </>}
  {layout==='ies-battle'&&<>
   <p>Not every noun can become plural by simply adding <strong>-s</strong>. Some nouns ending in <strong>-y</strong> undergo a transformation.</p>
   <p>But not every <strong>y</strong> is destined to disappear. Its survival depends entirely on the letter standing immediately before it!</p>
   <div className="plural-panels"><section><h2>Consonant + Y</h2><p><strong>The y must go!</strong></p><p>Change <strong>y</strong> to <strong>i</strong> and add <strong>-es</strong>.</p><ul>{[['cit','cities'],['arm','armies'],['bab','babies'],['myster','mysteries']].map(([stem,plural])=><li key={stem}>{stem}<del>y</del> → <strong>{plural}</strong></li>)}</ul></section><section><h2>Vowel + Y</h2><p><strong>The y survives!</strong></p><p>Preserve the base word and add <strong>-s</strong>.</p><ul>{['boy','monkey','day','journey'].map(base=><li key={base}>{base} → <strong>{base}s</strong></li>)}</ul></section></div>
   <p className="plural-tip">Think of the vowels <strong>a, e, i, o, u</strong> as Y’s personal bodyguards. If a vowel stands directly before the <strong>y</strong>, it protects it from disappearing!</p>
  </>}
  {layout==='ies-sounds'&&<>
   <p>English has laid another spelling trap. The /eez/ sound at the end of a plural noun can be spelt in different ways.</p><p>Say these words aloud. Can you hear a difference between their ending sounds?</p>
   <table><thead><tr><th>Change Y to I and add -ES</th><th>Keep Y and add -S</th></tr></thead><tbody>{[['Pupp','Monk'],['Stor','Journ'],['Myster','Vall'],['Part','Troll']].map(([left,right])=><tr key={left}><td>{left}<strong>ies</strong></td><td>{right}<strong>eys</strong></td></tr>)}</tbody></table>
   <p><strong>They all end with the same /eez/ sound!</strong></p><p>Your ears alone cannot tell you which spelling to use. You need to investigate the original singular word.</p>
   <p>Interestingly, the same spelling rule applies when the <strong>y</strong> makes an /igh/ sound.</p><div className="plural-equations">{[['Spy','spies'],['Fly','flies'],['Sky','skies']].map(([base,plural])=><p key={base}>{base} → <strong>{plural}</strong></p>)}</div>
   <p className="plural-tip"><strong>The rule depends on the letters, not the sounds!</strong></p>
  </>}
  {layout==='ies-rewind'&&<>
   <p>What should you do if you’re writing a plural noun and you’re unsure how to spell its ending?</p>
   <div className="plural-ies-steps"><section><h2>Step 1 – Rewind</h2><p>Travel back to the singular form of the noun.</p></section><section><h2>Step 2 – Inspect</h2><p>Find the final <strong>y</strong> and look one letter to the left.</p></section><section><h2>Step 3 – Transform</h2><p>Decide whether the <strong>y</strong> survives.</p></section></div>
   <div className="plural-panels"><section><h2>Mysteries → mystery</h2><p><strong>R</strong> is a consonant. Change <strong>Y</strong> to <strong>I</strong> and add <strong>-ES</strong>.</p></section><section><h2>Journeys → journey</h2><p><strong>E</strong> is a vowel. Keep <strong>Y</strong> and add <strong>-S</strong>.</p></section></div>
   <div className="plural-mantra"><h2>Your memory trick</h2><p>Vowel nearby? Protect the Y!<br/>Consonant instead? It’s IES ahead!</p></div>
   <p>Whenever the sound leaves you guessing, rewind to the singular word and let its spelling reveal the answer.</p>
  </>}
  {layout==='stop'&&<>
   <p>Adding <strong>-s</strong> works for most nouns, but some words refuse to cooperate.</p>
   <div className="plural-panels"><section><h2>Watch out for words ending in:</h2><ul className="plural-endings"><li><strong>s, ss, sh, ch, x or z</strong></li><li><strong>y</strong></li><li><strong>f or fe</strong></li><li><strong>o</strong></li></ul></section><section><p>Some of these words need a different plural spelling rule. There are even rebellious nouns that completely change, such as <strong>mouse → mice!</strong></p><p>Don’t worry – we’ll unlock their secrets in other lessons.</p></section></div>
   <p className="plural-tip"><strong>Remember:</strong> Vowel + y keeps the y: <strong>toy → toys, key → keys, monkey → monkeys</strong>. A tricky ending means check the rule; it does not always mean change the word.</p>
   <div className="plural-mantra"><h2>Your spelling mantra</h2><p>More than one? Let’s multiply!<br/>Keep the word and add an S to try.<br/>If a tricky ending comes into sight,<br/>Check the rule to get it right!</p></div>
  </>}
 </article>;
}
