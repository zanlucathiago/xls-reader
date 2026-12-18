import { XlsError } from "../errors";
import type { Cell } from "../types";
import type { PositionedCell } from "./cell-records";

// BIFF8 grid limits ([MS-XLS]): a worksheet is at most 65536 rows × 256 columns.
// A cell position outside these means the record is corrupt — and an unchecked
// column especially is dangerous, since the dense grid below is sized to the max
// column, so a bogus col (e.g. 6400) would allocate a ~hundreds-of-MB grid from a
// tiny file. Reject rather than crash.
const MAX_ROW = 65535;
const MAX_COL = 255;

// One full BIFF8 sheet: the most grid slots a single legitimate sheet can need.
const MAX_SHEET_SLOTS = (MAX_ROW + 1) * (MAX_COL + 1);

// Grid slots allowed per byte of the Workbook stream on top of one full sheet.
// Real cell data costs at least 2 bytes per slot (MULBLANK), so honest files
// stay far below this; it only bites when a few records spread across many
// sheets ask for far more grid than the file could fill.
const SLOTS_PER_STREAM_BYTE = 16;

// The rows × columns a sheet's dense grid will have.
export interface GridExtent {
  readonly rows: number;
  readonly cols: number;
}

/**
 * The dense-grid size a sheet's cells need, after checking they sit inside
 * the BIFF8 limits. Throws a "corrupt" XlsError for an out-of-range position.
 *
 * @example
 *   gridExtent([{ row: 2, col: 1, value: 5 }]); // { rows: 3, cols: 2 }
 */
export function gridExtent(cells: readonly PositionedCell[]): GridExtent {
  if (cells.length === 0) return { rows: 0, cols: 0 };
  const maxRow = cells.reduce((max, cell) => Math.max(max, cell.row), 0);
  const maxCol = cells.reduce((max, cell) => Math.max(max, cell.col), 0);
  if (maxRow > MAX_ROW || maxCol > MAX_COL) {
    throw new XlsError(
      `Corrupt sheet: cell position (row ${maxRow}, col ${maxCol}) exceeds the BIFF8 ` +
        `limit of ${MAX_ROW + 1} rows × ${MAX_COL + 1} columns`,
      "corrupt",
    );
  }
  return { rows: maxRow + 1, cols: maxCol + 1 };
}

/**
 * Rejects a workbook whose sheets together would need a dense grid far larger
 * than its stream could hold. Without this, one cell at the last BIFF8 position
 * costs ~137 MB of grid, and a few-KB file repeating that across many sheets
 * exhausts the heap. Throws a "corrupt" XlsError.
 *
 * @example
 *   assertGridBudget(extents, stream.length);
 */
export function assertGridBudget(extents: readonly GridExtent[], streamBytes: number): void {
  const slots = totalGridCells(extents);
  const budget = MAX_SHEET_SLOTS + streamBytes * SLOTS_PER_STREAM_BYTE;
  if (slots <= budget) return;
  throw new XlsError(
    `Corrupt workbook: its sheets need ${slots} grid cells, but a ${streamBytes}-byte ` +
      `Workbook stream supports at most ${budget}`,
    "corrupt",
  );
}

/**
 * Rejects a workbook whose grids together exceed the caller's `maxCells`, so a
 * server can cap memory per upload below what the format allows (one full
 * BIFF8 sheet is ~137 MB). Throws a "too-large" XlsError; no limit when
 * `maxCells` is undefined.
 *
 * @example
 *   assertCellLimit(extents, 1_000_000);
 */
export function assertCellLimit(
  extents: readonly GridExtent[],
  maxCells: number | undefined,
): void {
  if (maxCells === undefined) return;
  const cells = totalGridCells(extents);
  if (cells <= maxCells) return;
  throw new XlsError(
    `Workbook too large: its sheets need ${cells} grid cells (rows × columns, ` +
      `blank padding included), more than maxCells ${maxCells}`,
    "too-large",
  );
}

// Grid cells across all sheets: rows × columns each, blank padding included,
// since that is what the dense grids allocate.
function totalGridCells(extents: readonly GridExtent[]): number {
  return extents.reduce((sum, extent) => sum + extent.rows * extent.cols, 0);
}

/**
 * Packs sparse positioned cells into a dense grid of the given extent, padding
 * gaps with null so every row has the same length.
 *
 * @example
 *   toGrid(cells, gridExtent(cells))[0][0];
 */
export function toGrid(cells: readonly PositionedCell[], extent: GridExtent): Cell[][] {
  const rows: Cell[][] = Array.from({ length: extent.rows }, () =>
    new Array<Cell>(extent.cols).fill(null),
  );
  for (const cell of cells) {
    const row = rows[cell.row];
    if (row) row[cell.col] = cell.value;
  }
  return rows;
}
