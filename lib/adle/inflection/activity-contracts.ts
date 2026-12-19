import { hasDegreeQuestionShape, hasPairedSentenceShape, hasTransformationShape } from "./contracts";
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
export function sentenceSuffixPayloadValid(x: unknown): boolean {
  if (!record(x) || !record(x.sentence) || !Array.isArray(x.forms)) return false;
  return typeof x.baseWord === "string" && /^[a-z]+$/.test(x.baseWord)
    && typeof x.sentence.id === "string" && !!x.sentence.id
    && (x.sentence.degree === "comparative" || x.sentence.degree === "superlative")
    && typeof x.sentence.before === "string" && !!x.sentence.before && typeof x.sentence.after === "string"
    && x.forms.length === 2 && x.forms.every(f => record(f) && typeof f.word === "string" && /^[a-z]+$/.test(f.word)
      && typeof f.canonicalWordId === "string" && !!f.canonicalWordId && ["comparative", "superlative"].includes(String(f.degree)))
    && new Set(x.forms.map(f => f.degree)).size === 2
    && new Set(x.forms.map(f => f.canonicalWordId)).size === 2 && new Set(x.forms.map(f => f.word)).size === 2
    && (x.transformations === undefined || (Array.isArray(x.transformations) && x.transformations.length === 2
      && x.transformations.every(t => hasTransformationShape(t) && t.base === x.baseWord)
      && x.forms.every(f => (x.transformations as unknown[]).some(t => hasTransformationShape(t) && t.result === f.word && t.ending === (f.degree === "comparative" ? "er" : "est")))));
}
export function transformTargetPayloadValid(x: unknown): boolean {
  return record(x) && hasTransformationShape(x.transformation) && x.transformation.rule !== "irregular" && hasDegreeQuestionShape(x.question);
}
export function pairedWordGapsPayloadValid(x: unknown): boolean {
  return record(x) && hasPairedSentenceShape(x.sentence) && Array.isArray(x.audioOrder)
    && x.audioOrder.length === 2 && new Set(x.audioOrder).size === 2 && x.audioOrder.every(i => i === 0 || i === 1);
}

export function irregularSentencePayloadValid(x: unknown): boolean {
  if (!record(x) || !Array.isArray(x.transformations) || x.transformations.length !== 2
    || !x.transformations.every(t => hasTransformationShape(t) && t.rule === "irregular")) return false;
  return irregularChallengeValid(x) && sentenceSuffixPayloadValid({...x, transformations:undefined}) && Array.isArray(x.forms)
    && x.forms.every(f => record(f) && x.transformations instanceof Array && x.transformations.some(t => hasTransformationShape(t) && t.result === f.word && t.base === x.baseWord));
}
export function irregularMatchPayloadValid(x: unknown): boolean {
  return record(x) && hasTransformationShape(x.transformation) && x.transformation.rule === "irregular" && hasDegreeQuestionShape(x.question);
}

/** Optional v2 challenge remains authored quiz data; only the canonical choice is a word. */
function irregularChallengeValid(x:Record<string,unknown>):boolean {
  if(x.challenge===undefined)return true;
  const c=x.challenge;
  if(!record(c)||!Array.isArray(c.choices)||c.choices.length!==3||!Array.isArray(x.forms)||!record(x.sentence))return false;
  const target=x.forms.find(f=>record(f)&&f.degree===(x.sentence as Record<string,unknown>).degree);
  if(!record(target))return false;
  const degree=x.sentence.degree,ending=degree==="comparative"?"er":"est",modifier=degree==="comparative"?"more":"most";
  const expected=[{id:target.canonicalWordId,text:target.word,kind:"canonical"},
    {id:`comparison-trap:${x.baseWord}:${degree}:ending`,text:`${x.baseWord}${ending}`,kind:"regular_ending"},
    {id:`comparison-trap:${x.baseWord}:${degree}:modifier`,text:`${modifier} ${x.baseWord}`,kind:"more_most"}];
  return c.correctWordId===target.canonicalWordId && new Set(c.choices.map(v=>record(v)&&v.id)).size===3
    && expected.every(e=>(c.choices as unknown[]).some(v=>record(v)&&v.id===e.id&&v.text===e.text&&v.kind===e.kind))
    && JSON.stringify(c.familyForms)===JSON.stringify([x.baseWord,...x.forms.map(f=>record(f)?f.word:null)]);
}
