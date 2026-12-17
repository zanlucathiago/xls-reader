import {
  decodeBlank,
  decodeBoolErr,
  decodeFormula,
  decodeLabel,
  decodeLabelSst,
  decodeMulBlank,
  decodeMulRk,
  decodeNumber,
  decodeRkCell,
  type CellContext,
  type PositionedCell,
} from "./cell-records";
import { readFormulaString } from "./formula-string";
import { collectContinuedChunks, type BiffRecord } from "./record-stream";
import { RecordType } from "./record-types";
import type { BoundSheet, WorkbookGlobals } from "./workbook-globals";

type Decoder = (data: Uint8Array, ctx: CellContext) => PositionedCell[];

// Cell records that decode to zero or more cells without look-ahead. FORMULA is
// handled separately because its string result arrives in a following record.
const DECODERS: ReadonlyMap<number, Decoder> = new Map([
  [RecordType.LABELSST, (d, c) => [decodeLabelSst(d, c)]],
  [RecordType.LABEL, (d) => [decodeLabel(d)]],
  [RecordType.RSTRING, (d) => [decodeLabel(d)]],
  [RecordType.NUMBER, (d, c) => [decodeNumber(d, c)]],
  [RecordType.RK, (d, c) => [decodeRkCell(d, c)]],
  [RecordType.MULRK, (d, c) => decodeMulRk(d, c)],
  [RecordType.BLANK, (d) => [decodeBlank(d)]],
  [RecordType.MULBLANK, (d) => decodeMulBlank(d)],
  [RecordType.BOOLERR, (d) => [decodeBoolErr(d)]],
]);

// Decodes one worksheet: walk its records (from its BOF to EOF) into positioned
// cells. Packing them into a grid is left to the caller, which first checks the
// whole workbook's grid size (see sheet-grid.ts).
export function decodeSheetCells(
  records: readonly BiffRecord[],
  boundSheet: BoundSheet,
  offsetToIndex: ReadonlyMap<number, number>,
  globals: WorkbookGlobals,
): PositionedCell[] {
  const ctx: CellContext = { sharedStrings: globals.sharedStrings, numeric: globals.numeric };
  return collectCells(records, offsetToIndex.get(boundSheet.offset), ctx);
}

function collectCells(
  records: readonly BiffRecord[],
  start: number | undefined,
  ctx: CellContext,
): PositionedCell[] {
  if (start === undefined) return [];
  const cells: PositionedCell[] = [];
  let pending: { row: number; col: number } | null = null;
  for (let i = start + 1; i < records.length; i++) {
    const record = records[i];
    if (record === undefined || record.type === RecordType.EOF) break;
    pending = handleRecord(records, i, cells, pending, ctx);
  }
  return cells;
}

// Processes records[index], appending any decoded cells. Threads the "a FORMULA
// is waiting for its STRING result" state through the loop. A long STRING spills
// into CONTINUE records, so it is read together with them; the loop then meets
// those CONTINUEs on its own and ignores them (they have no decoder).
function handleRecord(
  records: readonly BiffRecord[],
  index: number,
  cells: PositionedCell[],
  pending: { row: number; col: number } | null,
  ctx: CellContext,
): { row: number; col: number } | null {
  const record = records[index];
  if (record === undefined) return pending;
  if (record.type === RecordType.STRING && pending) {
    const value = readFormulaString(collectContinuedChunks(records, index));
    cells.push({ ...pending, value });
    return null;
  }
  if (record.type === RecordType.FORMULA) return appendFormula(record.data, cells, ctx);
  const decode = DECODERS.get(record.type);
  if (decode) cells.push(...decode(record.data, ctx));
  return null;
}

function appendFormula(
  data: Uint8Array,
  cells: PositionedCell[],
  ctx: CellContext,
): { row: number; col: number } | null {
  const result = decodeFormula(data, ctx);
  if (result.kind === "value") {
    cells.push(result.cell);
    return null;
  }
  return { row: result.row, col: result.col };
}
