import { XlsError } from "./errors";
import type { Cell, RowObject, Sheet } from "./types";

// What to do when two header cells share a name. `"overwrite"` (the default)
// keeps one key and lets the rightmost column win; `"suffix"` keeps every column
// by renaming repeats `Id_2`, `Id_3`, … in left-to-right order.
export type DuplicateHeaderMode = "overwrite" | "suffix";

// Options for `sheetToObjects`. `headerRow` picks which 0-based row supplies the
// keys; every row after it becomes one data object. `skipBlankRows` drops rows
// whose cells are all blank (null or whitespace-only text), which spreadsheets
// often carry between sections or at the end of the used range.
export interface SheetToObjectsOptions {
  readonly headerRow?: number;
  readonly skipBlankRows?: boolean;
  readonly duplicateHeaders?: DuplicateHeaderMode;
}

// Turns a sheet's dense grid into objects keyed by a header row — the shape most
// callers want when they say "read the .xls into JSON". Columns whose header
// cell is blank are skipped; when two headers share a name the rightmost column
// wins unless `duplicateHeaders: "suffix"`. Returns [] when there is no row
// after the header.
//
// @example
//   const rows = sheetToObjects(readFirstSheet(bytes)!);
//   // [{ Name: "Ada", Age: 36 }, { Name: "Alan", Age: 41 }]
export function sheetToObjects(sheet: Sheet, options: SheetToObjectsOptions = {}): RowObject[] {
  const headerRow = options.headerRow ?? 0;
  assertHeaderRow(headerRow);
  const header = sheet.rows[headerRow];
  if (header === undefined) return [];
  const keys = headerKeys(header, options.duplicateHeaders ?? "overwrite");
  const dataRows = sheet.rows.slice(headerRow + 1);
  const kept = options.skipBlankRows ? dataRows.filter((row) => !isBlankRow(row)) : dataRows;
  return kept.map((row) => rowToObject(row, keys));
}

// The header row as lookup keys, with a `null` slot for every blank column so
// `rowToObject` can skip it while keeping column alignment.
function headerKeys(row: ReadonlyArray<Cell>, mode: DuplicateHeaderMode): (string | null)[] {
  const keys = row.map((cell) => toKey(cell));
  if (mode === "overwrite") return keys;
  if (mode === "suffix") return suffixDuplicates(keys);
  throw new XlsError(
    `duplicateHeaders must be "overwrite" or "suffix", got ${JSON.stringify(mode)}`,
    "invalid-option",
  );
}

// Renames each repeated key to the first free `key_N` (N from 2), checking
// against every key in the row so a literal "Id_2" header is never clobbered.
function suffixDuplicates(keys: ReadonlyArray<string | null>): (string | null)[] {
  const taken = new Set(keys.filter((key): key is string => key !== null));
  const seen = new Set<string>();
  return keys.map((key) => {
    if (key === null) return null;
    if (!seen.has(key)) {
      seen.add(key);
      return key;
    }
    const renamed = firstFreeSuffix(key, taken);
    taken.add(renamed);
    return renamed;
  });
}

function firstFreeSuffix(key: string, taken: ReadonlySet<string>): string {
  let n = 2;
  while (taken.has(`${key}_${n}`)) n += 1;
  return `${key}_${n}`;
}

function isBlankRow(row: ReadonlyArray<Cell>): boolean {
  return row.every((cell) => cell === null || (typeof cell === "string" && cell.trim() === ""));
}

function toKey(cell: Cell): string | null {
  if (cell === null) return null;
  const key = String(cell).trim();
  return key.length === 0 ? null : key;
}

function rowToObject(row: ReadonlyArray<Cell>, keys: ReadonlyArray<string | null>): RowObject {
  const object: RowObject = {};
  keys.forEach((key, col) => {
    if (key === null) return;
    // `?? null` covers both an out-of-range column and a genuine blank cell.
    object[key] = row[col] ?? null;
  });
  return object;
}

function assertHeaderRow(headerRow: number): void {
  if (Number.isInteger(headerRow) && headerRow >= 0) return;
  throw new XlsError(
    `headerRow must be a non-negative integer, got ${JSON.stringify(headerRow)}`,
    "invalid-option",
  );
}
