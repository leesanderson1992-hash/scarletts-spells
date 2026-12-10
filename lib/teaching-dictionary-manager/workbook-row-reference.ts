// Supporting rows have a separate address space so family/retry row IDs stay stable.
export const SUPPORTING_SHEET = "Supporting bases";
export const SUPPORTING_ROW_OFFSET = 10_000;
export function workbookRowLabel(row: number) {
  return row > SUPPORTING_ROW_OFFSET ? `${SUPPORTING_SHEET} row ${row - SUPPORTING_ROW_OFFSET}` : `Workbook row ${row}`;
}
