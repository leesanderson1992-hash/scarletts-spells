"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { latinRootFamilyPartIndex, latinRootPartSource, latinRootWordSum, type LatinRootLessonFamily } from "@/lib/adle/morphology/latin-root-lesson";
import { latinRootTreeBuildModel } from "@/lib/adle/morphology/latin-root-tree-build";
import { orderedBuildTargetIsCorrect, useOrderedBuildEngine, type OrderedBuildSnapshot } from "@/components/adle/activities/shared/ordered-build-engine";
import { DraggableTile } from "@/components/adle/activities/shared/draggable-tile";
import { HearWordButton } from "@/components/adle/activities/shared/authored-audio";
import styles from "./growing-olive-word-tree.module.css";

type Props = {
  family: LatinRootLessonFamily; familyIndex: number; familyCount: number;
  initialActiveWordId?: string; onActiveWordChange?: (wordId: string) => void;
  initialSnapshot?: OrderedBuildSnapshot; muted?: boolean; deviceAudioOnly?: boolean;
  continueLabel?: string; showPartMeanings?: boolean;
  onProgress: (snapshot: OrderedBuildSnapshot) => void; onNext: () => void; onBack?: () => void;
};

/** Olive presentation only: the same model, answer comparator and resume engine as Latin. */
export function GrowingOliveWordTree(props: Props) {
  const { family } = props;
  const model = useMemo(() => latinRootTreeBuildModel(family), [family]);
  const pieceIds = useMemo(() => model.pieces.map(piece => piece.id), [model]);
  const engine = useOrderedBuildEngine({ targets: model.targets, pieceIds, initialSnapshot: props.initialSnapshot, onProgress: props.onProgress });
  const completed = engine.snapshot.completedTargetIds;
  const [activeId, setActiveId] = useState(() => family.words.some(word => word.id === props.initialActiveWordId) ? props.initialActiveWordId! : family.words.find(word => !completed.includes(word.id))?.id ?? family.words[family.words.length - 1].id);
  const activeCallback = useRef(props.onActiveWordChange);
  useEffect(() => { activeCallback.current = props.onActiveWordChange; }, [props.onActiveWordChange]);
  useEffect(() => { activeCallback.current?.(activeId); }, [activeId]);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [newBranch, setNewBranch] = useState<string | null>(null);
  const gradientId = useId().replace(/:/g, "");
  const slotRefs = useRef(new Map<number, HTMLButtonElement>());
  const word = family.words.find(candidate => candidate.id === activeId)!;
  const target = model.targets.find(candidate => candidate.id === activeId)!;
  const placements = engine.snapshot.placements[activeId];
  const done = completed.includes(activeId);
  const allDone = completed.length === family.words.length;
  const selected = model.pieces.find(piece => piece.id === engine.selectedPieceId);
  const available = model.pieces.filter(piece => engine.availablePieceIds.includes(piece.id));
  const bank = available.filter((piece, index) => available.findIndex(other => other.text === piece.text && other.role === piece.role && other.meaning === piece.meaning) === index);

  function check(next: Array<string | null>) {
    const correct = orderedBuildTargetIsCorrect(target, next);
    setFeedback(correct ? "correct" : "wrong");
    if (correct) {
      engine.completeTarget(word.id);
      setNewBranch(word.id);
      setAnnouncement(`${word.word} is correct. A new branch has grown from ${family.root}.`);
    } else setAnnouncement("Not quite. Move a part or clear the spaces and try again.");
  }
  function place(pieceId: string, slot: number) {
    if (done || !engine.availablePieceIds.includes(pieceId)) return;
    engine.placePiece(pieceId, activeId, slot);
    const next = placements.map((id, index) => index === slot ? pieceId : id);
    setFeedback(null);
    if (next.every(Boolean)) check(next);
    else setAnnouncement("Part placed. Fill the remaining spaces.");
  }
  function drop(pieceId: string, point: { x: number; y: number }) {
    for (const [slot, node] of slotRefs.current) {
      const rect = node.getBoundingClientRect();
      if (point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom) { place(pieceId, slot); return; }
    }
  }
  function nextWord() {
    const next = family.words.find(candidate => !completed.includes(candidate.id));
    if (next) { setActiveId(next.id); setFeedback(null); setNewBranch(null); setAnnouncement("Build the next branch from its meaning."); }
  }
  let slot = 0;
  return <section className={styles.family} data-growing-word-tree aria-label={`${family.root} growing word family`}>
    <header className={styles.heading}><h2>Grow the {family.root.toUpperCase()} family</h2><p>Family {props.familyIndex + 1}/{props.familyCount} · {completed.length}/{family.words.length} branches grown</p></header>
    <div className={styles.workspace}>
      <div className={styles.tree} aria-label={`${completed.length} word branches grown from ${family.root}`}>
        <svg className={styles.branches} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2=".25"><stop stopColor="#64705e"/><stop offset=".2" stopColor="#8b907e"/><stop offset=".4" stopColor="#c6c6ad"/><stop offset=".57" stopColor="#787f6d"/><stop offset=".75" stopColor="#b0b29b"/><stop offset="1" stopColor="#505f4f"/></linearGradient>
            <radialGradient id={`${gradientId}-crown`} cx="32%" cy="14%" r="90%"><stop stopColor="#a8b7a0"/><stop offset=".42" stopColor="#718c72"/><stop offset="1" stopColor="#344f42"/></radialGradient>
            <linearGradient id={`${gradientId}-leaf`} x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#dce2c9"/><stop offset=".48" stopColor="#b1c2a5"/><stop offset=".52" stopColor="#819b7a"/><stop offset="1" stopColor="#59785e"/></linearGradient>
            <linearGradient id={`${gradientId}-silver`} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#edf0d9"/><stop offset=".5" stopColor="#c5d1bd"/><stop offset="1" stopColor="#8fa78f"/></linearGradient>
            <radialGradient id={`${gradientId}-olive`} cx="30%" cy="25%"><stop stopColor="#92996a"/><stop offset=".4" stopColor="#657342"/><stop offset="1" stopColor="#344b35"/></radialGradient>
            <radialGradient id={`${gradientId}-ground`}><stop stopColor="#314c34" stopOpacity=".4"/><stop offset="1" stopColor="#314c34" stopOpacity="0"/></radialGradient>
            <path id={`${gradientId}-bole`} d="M242 566C306 550 348 536 383 494C414 458 393 417 410 379C423 347 457 324 449 284L481 251C508 279 516 313 545 340C581 372 568 405 559 436C547 477 580 516 628 535C665 550 710 551 758 570C705 576 658 563 623 559C589 555 579 575 550 576L515 563C489 560 479 580 455 578L418 566C366 571 308 584 242 566Z"/>
            <clipPath id={`${gradientId}-trunk`}><use href={`#${gradientId}-bole`}/></clipPath>
          </defs>
          <ellipse cx="500" cy="565" rx="365" ry="30" fill={`url(#${gradientId}-ground)`}/>
          {/* Broad weathered limbs rise out of one old bole. */}
          {completed.length > 1 ? <g data-olive-ancient-forks fill={`url(#${gradientId})`} stroke="#56614b" strokeWidth="2" strokeLinejoin="round">
            <path d="M452 352C439 310 405 284 359 265C309 246 278 223 258 187C258 226 269 247 302 266C265 264 229 251 204 228C217 262 245 279 285 284C328 291 356 281 388 311L430 370Z"/>
            <path d="M501 342C525 299 562 278 612 253C651 232 664 209 674 173C683 205 671 236 651 252C694 248 737 225 769 196C749 239 723 263 680 275C641 287 606 273 575 305L544 369Z"/>
            <path d="M469 312C480 274 474 231 448 195L438 169C479 195 497 228 497 263C515 238 534 224 565 211C544 237 531 268 523 303L505 339Z"/>
            <g fill="none" stroke="#d8cdb0" strokeWidth="3" opacity=".8"><path d="M447 341Q411 290 355 276Q289 264 274 232M515 335Q555 285 611 267Q658 262 672 229M473 301Q493 258 462 210M588 283Q654 256 689 267Q724 255 748 230"/></g>
            <path d="M537 354C590 315 639 329 681 310C714 294 730 273 744 253C739 282 725 308 697 325C667 343 625 333 589 352L553 377Z"/>
            <path d="M550 354Q595 327 636 332Q698 330 724 294" fill="none" stroke="#c9bea0" strokeWidth="3"/>
            <g fill="none" stroke="#475440" strokeWidth="2"><path d="M420 323Q390 297 361 292M535 326Q562 295 584 291M628 272q18-8 30-6"/></g>
          </g> : null}
          {/* Interlocking, wind-shaped boughs keep open pockets of sky between silver sprays. */}
          {completed.length > 1 ? <g data-olive-crown-bridge>
            {[[170,171,133,77],[315,104,153,72],[486,113,136,89],[653,108,151,76],[815,188,153,86],[705,243,170,79],[397,211,161,74],[204,256,140,69]].map(([cx,cy,rx,ry],i)=><g key={i}>
              <path d={Array.from({length:32},(_,n)=>{
                const a=n*Math.PI/16, r=1+Math.sin(n*2.7+i)*.085+Math.cos(n*1.4+i)*.055;
                return `${n?'L':'M'}${cx+Math.cos(a)*rx*r} ${cy+Math.sin(a)*ry*r}`;
              }).join(' ')+'Z'} fill={`url(#${gradientId}-crown)`} opacity=".64"/>
              {Array.from({length:68},(_,n)=>{
                const a=n*2.399963+i*.8, r=Math.sqrt((n+.5)/68), x=cx+Math.cos(a)*(rx+8)*r, y=cy+Math.sin(a)*(ry+7)*r;
                const tilt=Math.sin(n*1.71+i)*90-26;
                return <g key={n} transform={`translate(${x} ${y}) rotate(${tilt})`}>
                  <path d="M-18 3Q0 0 27-6M-7 2l-5-9M7-2l7 9" fill="none" stroke={n%3?'#647b5d':'#b9c2a0'} strokeWidth="1.1"/>
                  {[0,1,2,3,4,5,6].map(k=>{
                    const x=-16+k*5.6, side=k%2?1:-1, l=11+(n*3+k+i)%10;
                    return <g key={k} opacity={.75+(n%4)*.08}>
                      <path d={`M${x} 1Q${x+l*.08} ${side*9} ${x+l} ${side*(11+k%3)}Q${x+l*.55} ${side*2} ${x} 1Z`} fill={`url(#${gradientId}-${(n+k+i)%4===0?'silver':'leaf'})`}/>
                      {(n+k)%3===0?<path d={`M${x+1} 1l${l-3} ${side*9}`} stroke="#d5ddc2" strokeWidth=".5" opacity=".6"/>:null}
                    </g>;
                  })}
                  {n%11===0?<g><path d="M1 0l1 13m5-14l4 16" stroke="#7f8861" strokeWidth="1"/><ellipse cx="2" cy="15" rx="3.2" ry="5.3" transform="rotate(-15 2 15)" fill={`url(#${gradientId}-olive)`}/><ellipse cx="11" cy="17" rx="3" ry="4.7" fill={n%22?'#394637':`url(#${gradientId}-olive)`}/><ellipse cx="1" cy="13" rx=".8" ry="1.6" fill="#c3c89a" opacity=".6"/></g>:null}
                </g>;
              })}
            </g>)}
          </g> : null}
          {family.words.map((entry,index) => {
            if (!completed.includes(entry.id)) return null;
            const left=index%2===0, y=family.words.length>4?15+Math.floor(index/2)*25:22+Math.floor(index/2)*40;
            const endY=y*6, cx=left?237:770, cy=index<2?153:endY-11;
            return <g key={entry.id}>
              <g data-grown-branch={entry.id} className={newBranch===entry.id?styles.newBranch:undefined} strokeLinecap="round" strokeLinejoin="round">
                <path d={`M${left?449:523} ${index<2?348:453}Q${left?378:618} ${endY+96} ${left?290:721} ${endY+31}Q${left?224:794} ${endY+2} ${left?126:885} ${endY-8}Q${left?248:762} ${endY+26} ${left?305:700} ${endY+51}Q${left?389:607} ${endY+111} ${left?475:547} ${index<2?323:433}Z`} fill={`url(#${gradientId})`} stroke="#556249" strokeWidth="2"/>
                <path className={styles.branchPath} d={`M${left?456:535} ${index<2?336:443}Q${left?369:634} ${endY+93} ${left?138:877} ${endY-5}`} pathLength="1" stroke="#d8ccb0" strokeWidth="3"/>
                {[0,1,2,3].map(n=><path key={n} d={`M${left?406-n*62:596+n*62} ${endY+65-n*16}q${left?-29:29} -31 ${left?-65:65} -52`} fill="none" stroke="#6d7b5b" strokeWidth={4-n*.8}/>)}
              </g>
              <g data-olive-canopy={entry.id} className={newBranch===entry.id?styles.newCanopy:undefined}>
                {Array.from({length:74},(_,n)=>{
                  const a=n*2.399963+index, r=Math.sqrt((n+.5)/74), x=cx+Math.cos(a)*(187+Math.sin(n*2.1)*12)*r, yy=cy+Math.sin(a)*(70+Math.cos(n*1.7)*13)*r;
                  return <g key={n} transform={`translate(${x} ${yy}) rotate(${Math.sin(n*1.8+index)*95-25})`}>
                    <path d="M-18 4L20-5" stroke="#748062" strokeWidth="1"/>
                    {[0,1,2,3,4,5].map(k=>{
                      const x=-16+k*6, sign=k%2?1:-1, l=11+(n+k)%8;
                      return <path key={k} d={`M${x} 1Q${x} ${sign*7} ${x+l} ${sign*13}Q${x+l*.6} ${sign*3} ${x} 1Z`} fill={`url(#${gradientId}-${(n+k)%4===0?"silver":"leaf"})`}/>;
                    })}
                    {n%13===0?<ellipse cx="4" cy="13" rx="3.2" ry="5" fill={n%26?`url(#${gradientId}-olive)`:"#39433d"}/>:null}
                  </g>;
                })}
              </g>
            </g>;
          })}
          <g transform="translate(-90 0) scale(1.18 1)" strokeLinecap="round" strokeLinejoin="round">
            <use href={`#${gradientId}-bole`} fill={`url(#${gradientId})`} stroke="#59604b" strokeWidth="2.5"/>
            {/* Interwoven buttresses and a dark heart hollow give the trunk age and weight. */}
            <path d="M472 337C447 353 438 373 444 396C448 414 468 423 474 442L482 455C493 434 507 427 508 407C509 390 491 379 486 362L472 337Z" fill="#344234" stroke="#777b60" strokeWidth="5"/>
            <path d="M473 349Q449 370 451 389Q452 408 472 418L481 441Q484 422 479 404Q460 385 473 349Z" fill="#24392e"/>
            <g clipPath={`url(#${gradientId}-trunk)`} fill="none">
              <path d="M278 566C355 552 392 532 420 489C448 445 421 425 427 392Q430 355 466 328M353 571C409 551 452 518 453 483C451 449 479 447 499 465C524 487 502 535 478 567M548 573C587 540 539 514 527 479C511 442 539 415 545 387C550 356 511 333 495 302M725 566C649 557 594 540 570 503C542 465 559 438 562 422" stroke="#d4c7a8" strokeWidth="10" opacity=".7"/>
              <path d="M302 570Q392 558 418 510M399 574C442 546 469 524 467 490M498 575Q539 532 518 493Q489 453 514 426M589 566Q558 542 553 519M660 563Q603 551 585 530M444 375Q444 353 462 340M530 376Q517 353 506 342" stroke="#535f48" strokeWidth="5"/>
              {Array.from({length:31},(_,n)=>{
                const x=401+n*5.4, sway=Math.sin(n*1.3)*20;
                return <path key={n} d={`M${x-33} 575C${x+48+sway} 523 ${x-28} 486 ${x+4} 451M${x+4} 451Q${x+33} 420 ${x-7} ${351+n%7*7}`} stroke={n%3===0?"#ded3b8":"#4f5944"} strokeWidth={n%4===0?1.7:.8} opacity={.32}/>;
              })}
              <path d="M419 533C439 511 444 491 438 474Q428 490 419 500ZM521 530Q533 508 519 487L527 514ZM555 403Q544 384 537 381L544 412Z" fill="#48563e" opacity=".5"/>
              <path d="M405 519Q425 508 429 493M533 469Q543 453 542 440M566 545q-9-14-12-25" stroke="#81936a" strokeWidth="8" opacity=".5"/>
              <path d="M418 498q20-22 30-5q-1 19-22 17q-14-2-8-12m7 0q11-12 16-3q-3 8-11 7M530 373q14-16 22-2q-3 15-17 11q-9-3-5-9M514 491q12-10 18 1q-3 10-15 6" stroke="#5d674e" strokeWidth="2"/>
              <path d="M284 567Q358 564 389 547M584 545Q651 570 738 570M416 480Q432 452 431 431M535 465Q525 447 536 417" stroke="#eddfbf" strokeWidth="2.5" opacity=".7"/>
            </g>
          </g>
        </svg>
        <ol className={styles.endpoints} aria-label="Grown words">
          {family.words.map((entry, index) => {
            if (!completed.includes(entry.id)) return null;
            const y = family.words.length > 4 ? 15 + Math.floor(index/2)*25 : 22 + Math.floor(index/2)*40;
            return <li key={entry.id} data-grown-word={entry.word} className={`${styles.wordLeaf} ${newBranch === entry.id ? styles.newWord : ""}`} style={{left:index%2 ? "78%" : "22%",top:`${y}%`}}>
              <strong>{entry.word}</strong><span className={styles.sum}>{entry.parts.map(latinRootPartSource).join(" + ")}</span><div className={styles.partGlosses}>{entry.parts.map((part,i)=><span key={i}><b>{latinRootPartSource(part)}</b><small>{part.meaning}</small></span>)}</div><small>{entry.meaning}</small>
            </li>;
          })}
        </ol>
        <div className={styles.root} data-tree-root><small>{family.origin} root</small><strong>{family.root}</strong><span>{family.meaning}</span></div>
        {!completed.length ? <p className={styles.emptyTree}>Build a word to grow its first branch.</p> : null}
      </div>
      <aside className={styles.builder} aria-label="Word builder">
        {!done ? <>
          <div className={styles.meaning}><span>Build the word meaning</span><strong>{word.meaning}</strong></div>
          <div className={styles.slots} aria-label={`Build branch ${family.words.indexOf(word)+1}`}>
            {word.parts.map((part, partIndex) => {
              if (partIndex === latinRootFamilyPartIndex(word)) return <span key={partIndex} className={styles.fixedRoot}>{latinRootPartSource(part)}<small>{part.meaning}</small></span>;
              const position = slot++;
              const pieceId = placements[position];
              const piece = model.pieces.find(candidate => candidate.id === pieceId);
              return <button key={partIndex} ref={node => { if(node) slotRefs.current.set(position,node);else slotRefs.current.delete(position); }} type="button" className={styles.slot} aria-label={`Branch ${family.words.indexOf(word)+1} ${part.role} space ${position+1}${piece ? `: ${piece.text}` : ""}`} onClick={() => {
                setFeedback(null);
                if (engine.selectedPieceId) place(engine.selectedPieceId,position);
                else if(pieceId) engine.liftPiece(activeId,position);
                else setAnnouncement("Select a word part, then choose this space.");
              }}>{piece?.text ?? "+"}<small>{piece?.meaning ?? "place part"}</small></button>;
            })}
          </div>
          <p className={styles.bankHelp}>{target.expectedPieceIds.length?"Select a part, then a space. Or drag it.":"This retained root is already the whole word. Grow its branch."}</p>
          <div className={styles.bank} aria-label="Available word parts">{bank.map(piece => <DraggableTile key={piece.id} id={piece.id} text={piece.text} role={piece.role} gloss={piece.meaning} showGloss={props.showPartMeanings} label={`Select ${piece.text}`} selected={selected?.id===piece.id} recallNeutral muted={props.muted} onSelect={engine.selectPiece} onDrop={drop}/>)}</div>
          {feedback === "wrong" ? <p className={styles.wrong} role="status" data-adie-inline="off">Not quite. Move a part and try again.</p> : null}
          {placements.some(Boolean) ? <button className={styles.clear} type="button" onClick={() => {engine.resetTarget(activeId);setFeedback(null);}}>Clear spaces</button> : null}
          {!target.expectedPieceIds.length ? <button className="brand-primary-btn" type="button" onClick={()=>check([])}>Grow {word.word}</button> : null}
        </> : <div className={styles.success}>
          <strong>{allDone ? "Your word tree has grown!" : "A new branch has grown!"}</strong><p>{latinRootWordSum(word)}</p>
          <HearWordButton word={word.word} deviceOnly={props.deviceAudioOnly} muted={props.muted} label="Hear word"/>
          {!allDone ? <button className="brand-primary-btn" type="button" onClick={nextWord}>Grow the next word</button> : <p>{completed.length} {completed.length===1?"word shares":"words share"} the root {family.root}.</p>}
        </div>}
        <span className="sr-only" aria-live="polite">{announcement}</span>
      </aside>
    </div>
    <nav className={styles.navigation} aria-label="Word family navigation">{props.onBack ? <button type="button" className="brand-secondary-btn" onClick={props.onBack}>Previous family</button> : <span/>}<button type="button" className="brand-primary-btn" disabled={!allDone} onClick={props.onNext}>{props.continueLabel ?? (props.familyIndex+1<props.familyCount ? "Next root family" : "Continue to spell class")}</button></nav>
  </section>;
}
