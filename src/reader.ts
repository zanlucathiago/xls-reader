import { BOF_PEEK_BYTES, olderBiffVersion } from "./biff/biff-version";
import { parseWorkbook } from "./biff/parse-workbook";
import { openCompoundFile, type CompoundFile } from "./cfb/compound-file";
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
  const stream = workbookStream(cfb);
  if (!stream) {
    throw new XlsError(
      "No 'Workbook' or 'Book' stream in the OLE2 file — not a BIFF .xls workbook",
      "not-xls",
    );
  }
  assertBiff8(stream);
  return parseWorkbook(stream);
}

// Excel 97+ writes "Workbook"; Excel 5.0/95 wrote "Book". Dual-format files
// carry both, so prefer "Workbook". The version check below, not the stream
// name, decides whether we can decode it.
function workbookStream(cfb: CompoundFile, maxBytes?: number): Uint8Array | undefined {
  return cfb.readStream("Workbook", maxBytes) ?? cfb.readStream("Book", maxBytes);
}

function assertBiff8(stream: Uint8Array): void {
  const older = olderBiffVersion(stream);
  if (older === undefined) return;
  throw new XlsError(
    `Unsupported .xls version: the workbook is ${older} (Excel 95 or older), but only ` +
      `BIFF8 (Excel 97-2003) is supported; re-save it as an Excel 97-2003 workbook`,
    "unsupported-version",
  );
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
 * OLE2 compound file whose `Workbook` (or `Book`) stream is BIFF8, so older
 * Excel 5.0/95 files are false, as `readXls` rejects them. It reads only the
 * container's directory and the stream's first record, never the cells, so use
 * it to reject an upload early; `readXls` can still throw a "corrupt" XlsError on
 * a damaged workbook, or an "encrypted" one on a password-protected workbook.
 * Never throws for bad input.
 *
 * @example
 *   if (!isXls(bytes)) return reply(415, "Please upload an Excel 97-2003 .xls file");
 */
export function isXls(data: ArrayBuffer | Uint8Array): boolean {
  try {
    const cfb = openCompoundFile(toBytes(data));
    const head = workbookStream(cfb, BOF_PEEK_BYTES);
    return head !== undefined && olderBiffVersion(head) === undefined;
  } catch (error) {
    if (error instanceof XlsError) return false;
    throw error;
  }
}

function toBytes(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}
