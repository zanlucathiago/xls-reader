import { XlsError } from "./errors";
import type { Cell } from "./types";
import { CellError } from "./types";

// How a `Date` cell is written as text. `"iso"` is `Date.toISOString()`
// (`2024-04-02T00:00:00.000Z`); `"compact"` drops the noise a spreadsheet date
// rarely has — `2024-04-02` at UTC midnight, else `2024-04-02T09:30:00Z`.
export type DateTextFormat = "iso" | "compact";

// Options for `cellToString`. `dateFormat` defaults to `"iso"`.
export interface CellToStringOptions {
  readonly dateFormat?: DateTextFormat;
}

/**
 * Renders one cell as plain text: blank → `""`, `Date` → UTC text in the chosen
 * `dateFormat`, `CellError` → its code (e.g. `#DIV/0!`), anything else via its
 * JS string form. This is the exact rendering `sheetToCsv` uses per field, so
 * importers that build their own rows don't have to re-derive it.
 *
 * @example
 *   cellToString(new Date(Date.UTC(2024, 3, 2)), { dateFormat: "compact" }) // "2024-04-02"
 */
export function cellToString(cell: Cell, options: CellToStringOptions = {}): string {
  if (cell === null) return "";
  if (cell instanceof Date) return dateToText(cell, options.dateFormat ?? "iso");
  if (cell instanceof CellError) return cell.code;
  return String(cell);
}

function dateToText(date: Date, format: DateTextFormat): string {
  if (format === "iso") return date.toISOString();
  if (format === "compact") return compactDate(date);
  throw new XlsError(
    `dateFormat must be "iso" or "compact", got ${JSON.stringify(format)}`,
    "invalid-option",
  );
}

// Excel stores dates and times as one serial, so a pure date arrives as UTC
// midnight; printing its time (and milliseconds, which a serial almost never
// carries meaningfully) only adds noise for the common case.
function compactDate(date: Date): string {
  const iso = date.toISOString();
  const isMidnight = iso.endsWith("T00:00:00.000Z");
  return isMidnight ? iso.slice(0, 10) : `${iso.slice(0, 19)}Z`;
}
