import { parseWorkbook } from "./biff/parse-workbook";
import { openCompoundFile } from "./cfb/compound-file";
import { XlsError } from "./errors";
import type { Sheet, Workbook } from "./types";

// Reads a legacy .xls (BIFF8 / Excel 97-2003) file into a Workbook. Accepts the
// file bytes as an ArrayBuffer or Uint8Array (e.g. from fs.readFile or an
// upload). Throws XlsError if the bytes aren't a BIFF .xls workbook.
//
// @example
//   const wb = readXls(await readFile("posicao.xls"));
//   wb.sheets[1].rows.forEach((row) => console.log(row));
export function readXls(data: ArrayBuffer | Uint8Array): Workbook {
  const cfb = openCompoundFile(toBytes(data));
  const stream = cfb.readStream("Workbook") ?? cfb.readStream("Book");
  if (!stream) {
    throw new XlsError(
      "No 'Workbook' or 'Book' stream in the OLE2 file — not a BIFF .xls workbook",
      "not-xls",
    );
  }
  return parseWorkbook(stream);
}

// Options for `readFirstSheet`. `visibleOnly` skips hidden and very-hidden
// sheets, which are often lookup/config tabs that happen to sit first.
export interface ReadFirstSheetOptions {
  readonly visibleOnly?: boolean;
}

/**
 * Convenience for the common single-sheet case: the first worksheet, or
 * undefined if the workbook has none. With `visibleOnly`, the first sheet a
 * user would actually see in Excel (undefined if every sheet is hidden).
 *
 * @example
 *   const sheet = readFirstSheet(bytes, { visibleOnly: true });
 */
export function readFirstSheet(
  data: ArrayBuffer | Uint8Array,
  options: ReadFirstSheetOptions = {},
): Sheet | undefined {
  const sheets = readXls(data).sheets;
  if (!options.visibleOnly) return sheets[0];
  return sheets.find((sheet) => sheet.visibility === "visible");
}

/**
 * A cheap check for "is this an .xls I can read?": true when the bytes are an
 * OLE2 compound file holding an Excel `Workbook` (or BIFF5 `Book`) stream. It
 * reads only the container's header and directory, never the cells, so use it
 * to reject an upload early; `readXls` can still throw a "corrupt" XlsError on
 * a damaged workbook, or an "encrypted" one on a password-protected workbook.
 * Never throws for bad input.
 *
 * @example
 *   if (!isXls(bytes)) return reply(415, "Please upload an Excel 97-2003 .xls file");
 */
export function isXls(data: ArrayBuffer | Uint8Array): boolean {
  try {
    const cfb = openCompoundFile(toBytes(data));
    return cfb.hasStream("Workbook") || cfb.hasStream("Book");
  } catch (error) {
    if (error instanceof XlsError) return false;
    throw error;
  }
}

function toBytes(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}
