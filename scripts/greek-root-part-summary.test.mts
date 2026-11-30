import assert from 'node:assert/strict';
import fs from 'node:fs';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook.ts';
import {greekApprovedPilotBundles} from '../lib/teaching-dictionary-manager/greek-root-approved-pilot.ts';
import {prepareReviewedCsv} from '../lib/teaching-dictionary-manager/multi-sense-csv.ts';

const skill='D4_MOR_ROOTS_COMMON_GREEK_ROOTS';
const bytes=await buildReviewWorkbook({skill,title:'Greek word parts review',bundles:greekApprovedPilotBundles(),notes:new Map(),families:new Map()});
const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
const sheet=workbook.getWorksheet('Words to review')!;
const columns=new Map<string,number>();sheet.getRow(3).eachCell((c,i)=>columns.set(String(c.value),i));
assert.equal(sheet.getCell(3,5).value,'Word parts and meanings (read only)');
const summaries=new Map<string,string>();
for(let n=4;n<=sheet.rowCount;n++){
 const row=sheet.getRow(n);if(!row.getCell(1).value)continue;
 summaries.set(String(row.getCell(1).value),String((row.getCell(5).value as ExcelJS.CellFormulaValue).result));
 row.getCell(columns.get('Use in lesson')!).value='Yes';
}
assert.equal(summaries.get('biology'),'bio = life\nlog = study/science\ny = noun-forming');
assert.equal(summaries.get('geothermal'),'geo = Earth; land\ntherm = heat\nal = relating to');
const serialized=await workbook.xlsx.writeBuffer();
const current=await readReviewWorkbook(serialized as unknown as ArrayBuffer,skill);
assert.equal(prepareReviewedCsv(current.csv).filter(x=>x.bundle).length,5);

// Previously downloaded files remain importable without the new summary column.
sheet.spliceColumns(5,1);
const legacy=await readReviewWorkbook(await workbook.xlsx.writeBuffer() as unknown as ArrayBuffer,skill);
assert.equal(legacy.csv,current.csv);

// The importer reads editable parts, never a copied or tampered review summary.
await workbook.xlsx.load(serialized as unknown as ArrayBuffer);
const updated=workbook.getWorksheet('Words to review')!;
let biologyRow=0;for(let n=4;n<=updated.rowCount;n++)if(updated.getCell(n,1).value==='biology')biologyRow=n;
assert.ok(biologyRow);
updated.getCell(biologyRow,5).value={formula:'"ignored summary"',result:'wrong'};
updated.getCell(biologyRow,columns.get('Part 2 meaning')!).value='study or science';
const edited=await readReviewWorkbook(await workbook.xlsx.writeBuffer() as unknown as ArrayBuffer,skill);
const biology=prepareReviewedCsv(edited.csv).find(x=>x.word==='biology')!.bundle!;
assert.equal(biology.analyses[0].parts[1].gloss,'study or science');

const out='outputs/greek-parts-correction-20261130';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/part-summary-layout.xlsx',bytes);
console.log({status:'passed',checks:['per-part meanings visible together','new format roundtrip','previous Greek format compatible','editable parts authoritative over summary']});
