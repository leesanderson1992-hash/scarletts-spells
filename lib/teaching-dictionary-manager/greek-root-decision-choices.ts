import type ExcelJS from "exceljs";
import catalog from "../../data/teaching-dictionary/greek-root-audit/greek-root-decision-catalog.json";

export const greekRootDecisionCatalog = catalog;
export const GREEK_CHOICE_SHEET = "Root choices";
const headers = ["Root group", "Word", "Source", "Recommendation", "Your choice", "Reason", "Your notes", "Row key"];
export type GreekDecisionChoice = "Include" | "Hold" | "Exclude";
export type GreekChoiceRow = (typeof catalog.rows)[number];

/** The first sheet owns choices only. Memberships remain exact component facts. */
export function addGreekRootChoices(workbook: ExcelJS.Workbook) {
  const sheet = workbook.addWorksheet(GREEK_CHOICE_SHEET, { views: [{state:"frozen",xSplit:2,ySplit:3}] });
  sheet.columns = [29,23,23,19,17,66,34,20].map((width,i)=>({width,hidden:i===7}));
  sheet.getCell("A1").value = "Greek roots: choose lesson candidates";
  sheet.getCell("A1").font = {size:16,bold:true,color:{argb:"FF0F172A"}};
  sheet.mergeCells("A1:G1");
  sheet.mergeCells("A2:G2");
  sheet.getCell("A2").value = "Edit Your choice. Blue text is recommendation only. Include in ANY group selects the word once; other group choices do not remove it. Choose its teaching meaning and complete facts in Words to review. Groups do not create family links. Hold/Exclude do not deassign saved words.";
  sheet.getRow(2).height = 36;
  sheet.getCell("A2").alignment = {wrapText:true,vertical:"middle"};
  sheet.getRow(3).values = headers;
  sheet.getRow(3).height = 28;
  sheet.getRow(3).eachCell(cell=>{cell.font={bold:true,color:{argb:"FFFFFFFF"}};cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF0F172A"}};});
  let previous = "";
  for (const item of catalog.rows) {
    const group = catalog.groups.find(g=>g.key===item.group)!;
    const source = item.sources.join(" + ") + (item.originalSpelling!==item.word ? ` (${item.originalSpelling})` : "");
    const row = sheet.addRow([`${item.group.toUpperCase()} · ${group.meaning}`,item.word,source,item.recommendation,item.choice,item.reason,null,item.key]);
    row.height = Math.max(48, Math.ceil(item.reason.length/65)*15+12);
    row.alignment = {wrapText:true,vertical:"middle"};
    if (previous !== item.group) row.eachCell(cell=>{cell.border={top:{style:"medium",color:{argb:"FF94A3B8"}}};});
    row.getCell(4).font = {color:{argb:"FF2563EB"}};
    row.getCell(5).fill = {type:"pattern",pattern:"solid",fgColor:{argb:"FFFFF4CC"}};
    row.getCell(5).dataValidation = {type:"list",allowBlank:false,formulae:['"Include,Hold,Exclude"'],showErrorMessage:true,error:"Choose Include, Hold or Exclude."};
    previous = item.group;
  }
  sheet.autoFilter = `A3:G${sheet.rowCount}`;
  return sheet;
}

function text(cell: ExcelJS.Cell, row:number) {
  if (cell.value!==null && typeof cell.value!=="string") throw Error(`Root choices row ${row}: use plain text, not formulas.`);
  return String(cell.value??"").trim();
}

export function readGreekRootChoices(workbook:ExcelJS.Workbook) {
  const sheet=workbook.getWorksheet(GREEK_CHOICE_SHEET);
  if(!sheet)return null; // Existing Latin-style Greek status workbooks remain compatible.
  if(headers.some((h,i)=>sheet.getCell(3,i+1).value!==h))throw Error("Keep the Root choices headings from the downloaded workbook.");
  if(sheet.rowCount>catalog.rows.length+3)throw Error("Root choices contains unexpected rows. Use the downloaded rows.");
  const byKey=new Map(catalog.rows.map(r=>[r.key,r]));
  const seen=new Set<string>(), choices=new Map<string,GreekDecisionChoice[]>();
  for(let i=4;i<=sheet.rowCount;i++){
    const key=text(sheet.getCell(i,8),i), entry=byKey.get(key);
    const group=entry&&catalog.groups.find(g=>g.key===entry.group);
    if(!entry||!group||seen.has(key)||text(sheet.getCell(i,2),i)!==entry.word||text(sheet.getCell(i,1),i)!==`${entry.group.toUpperCase()} · ${group.meaning}`)
      throw Error(`Root choices row ${i}: keep each original word, group and stable row key once. Sorting whole rows is supported.`);
    seen.add(key);
    const choice=text(sheet.getCell(i,5),i) as GreekDecisionChoice;
    if(!["Include","Hold","Exclude"].includes(choice))throw Error(`Root choices row ${i}: choose Include, Hold or Exclude.`);
    if(choice==="Include"&&["anti","dia","photo","meter","school"].includes(entry.word))
      throw Error(`Root choices row ${i}: ${entry.word} is retained as prefix/base-sense context and is excluded from this Greek bound-root target selection.`);
    choices.set(entry.word,[...(choices.get(entry.word)??[]),choice]);
  }
  if(seen.size!==catalog.rows.length)throw Error("Keep every Root choices row; use Hold or Exclude instead of deleting rows.");
  return new Map([...choices].map(([word,values])=>[word,values.includes("Include")]));
}

/** Reuses the existing Yes/Review/No and complete-meaning-set importer contract. */
export function applyGreekRootChoices(workbook:ExcelJS.Workbook, groups:Map<string,Record<string,string>[]>) {
  const choices=readGreekRootChoices(workbook);
  if(!choices)return;
  if([...choices.values()].filter(Boolean).length>100)throw Error("Include at most 100 distinct words per upload. Leave the remaining candidates on Hold for the next batch.");
  for(const [word,include] of choices){
    const group=groups.get(word);
    if(!group)throw Error(`Keep all meaning rows for ${word} on Words to review.`);
    if(!include){for(const row of group)row.use_in_lesson="No";continue;}
    const ordinary=group.filter(r=>r.part_of_speech!=="root");
    if(ordinary.length===1 && !group.some(r=>r.use_in_lesson==="Yes"))ordinary[0].use_in_lesson="Yes";
    if(group.filter(r=>r.use_in_lesson==="Yes").length!==1 || group.some(r=>r.use_in_lesson==="Yes"&&r.part_of_speech==="root"))
      throw Error(`For ${word}, choose Yes for one ordinary teaching meaning on Words to review. Keep its other meaning rows.`);
    // Missing teaching facts belong to prepareReviewedCsv's per-word issues.
    // They must not prevent complete words in the same workbook from proceeding.
  }
  for(const word of groups.keys())if(!choices.has(word))throw Error(`Unexpected word ${word}; use the original grouped workbook.`);
}
