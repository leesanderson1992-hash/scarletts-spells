/** Fold reviewed endings into compound components without changing canonical
 * parts: shoe + lace + s -> shoe | laces, live + ing + room -> living | room.
 * Only regular noun plurals and -ing in noun/adjective compounds are supported. */
export function compoundLessonParts(rawParts: readonly unknown[], rawJoins: readonly unknown[], partOfSpeech: string) {
  const parts = rawParts.map(value => value && typeof value === "object" ? value as Record<string, unknown> : {});
  if (!parts.length || parts.some(part => typeof part.id !== "string" || !part.id
    || typeof part.gloss !== "string" || !part.gloss.trim()
    || typeof part.sourceText !== "string" || !part.sourceText
    || typeof part.surfaceText !== "string" || !part.surfaceText)
    || new Set(parts.map(part => part.id)).size !== parts.length) return null;
  if (rawJoins.length !== parts.length - 1) return null;
  const joins = rawJoins.map(value => value && typeof value === "object" ? value as Record<string, unknown> : {});
  if (joins.some((join, index) => join.afterPartId !== parts[index].id
    || join.beforePartId !== parts[index + 1].id || !["none", "space", "hyphen"].includes(String(join.joinType)))) return null;
  const components: {id:string;sourceText:string;surfaceText:string;gloss:string}[]=[];
  const componentJoins: ("none" | "space" | "hyphen")[]=[];
  for (let index=0;index<parts.length;index++) {
    const part=parts[index];
    if (part.kind!=="base") return null;
    const source=String(part.sourceText), surface=String(part.surfaceText), ending=parts[index+1];
    const suffix=ending?.kind==="suffix";
    const ing=suffix && ending.sourceText==="ing" && ending.surfaceText==="ing"
      && ["noun","adjective"].includes(partOfSpeech);
    const plural=suffix && index+1===parts.length-1 && partOfSpeech==="noun"
      && ["s","es"].includes(String(ending.sourceText)) && ending.sourceText===ending.surfaceText;
    if (suffix && (!ing && !plural || joins[index].joinType!=="none")) return null;
    if (source.toLowerCase()!==surface.toLowerCase()
      && !(ing && source.endsWith("e") && source.slice(0,-1)===surface)) return null;
    if (components.length) componentJoins.push(joins[index-1].joinType as "none" | "space" | "hyphen");
    components.push({id:String(part.id),sourceText:source,surfaceText:surface+(suffix?String(ending.surfaceText):""),gloss:String(part.gloss)});
    if (suffix) index++;
  }
  return components.length>=2?{components,joins:componentJoins}:null;
}
