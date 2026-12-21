import type {WorkbookFamilyTask} from './review-workbook';

/** Queue row numbers can change during background refresh; editorial identity cannot. */
export function workbookFamilyTaskKey(task:WorkbookFamilyTask):string {
  return JSON.stringify([task.word,task.senseId??'',task.componentPartId??'',task.base,task.baseKind??'free_base']);
}
export function selectedWorkbookFamilyTask(tasks:readonly WorkbookFamilyTask[],key:string|undefined){
  return tasks.find(task=>workbookFamilyTaskKey(task)===key)??tasks[0];
}
