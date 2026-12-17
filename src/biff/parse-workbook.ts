import { XlsError } from "../errors";
import type { Workbook } from "../types";
import { readRecords } from "./record-stream";
import { decodeSheetCells } from "./sheet-decoder";
import { assertGridBudget, gridExtent, toGrid } from "./sheet-grid";
import { parseGlobals, type BoundSheet } from "./workbook-globals";

// Turns a raw Workbook/Book BIFF8 stream into a Workbook: parse the globals
// substream, then decode each worksheet the globals point to. Sheets are located
// by the byte offset of their BOF, so we index records by offset once. Chart,
// macro, and VBA substreams are bound sheets too but hold no cells, so we skip
// them rather than return empty phantom sheets. Every sheet's grid size is
// checked against the stream size before any grid is allocated.
export function parseWorkbook(stream: Uint8Array): Workbook {
  const records = readRecords(stream);
  const globals = parseGlobals(records);
  const offsetToIndex = new Map(records.map((record, index) => [record.offset, index]));
  const worksheets = globals.boundSheets.filter((sheet) => sheet.isWorksheet);
  assertDistinctSheetOffsets(worksheets);
  const cellsBySheet = worksheets.map((sheet) =>
    decodeSheetCells(records, sheet, offsetToIndex, globals),
  );
  const extents = cellsBySheet.map(gridExtent);
  assertGridBudget(extents, stream.length);
  const sheets = worksheets.map((sheet, i) => ({
    name: sheet.name,
    visibility: sheet.visibility,
    rows: toGrid(cellsBySheet[i] ?? [], extents[i] ?? { rows: 0, cols: 0 }),
  }));
  return { sheets };
}

// Each BOUNDSHEET8 owns its own substream; two pointing at the same BOF never
// happens in a real file. Allowing it lets a tiny file decode (and allocate) one
// large sheet many times over, so treat it as corruption.
function assertDistinctSheetOffsets(sheets: readonly BoundSheet[]): void {
  const seen = new Set<number>();
  for (const sheet of sheets) {
    if (seen.has(sheet.offset)) {
      throw new XlsError(
        `Corrupt workbook: sheet "${sheet.name}" reuses the substream at offset ` +
          `${sheet.offset}; each sheet must point at its own BOF`,
        "corrupt",
      );
    }
    seen.add(sheet.offset);
  }
}
