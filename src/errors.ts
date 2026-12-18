// Why an `XlsError` was thrown, as a stable code to branch on instead of
// matching message text (which may be reworded between releases):
// - "not-ole2": not an OLE2 compound file at all (too small, wrong magic) —
//   e.g. an .xlsx, a CSV, or an HTML page saved as .xls.
// - "not-xls": a valid OLE2 file without an Excel workbook stream — e.g. a .doc.
// - "corrupt": an .xls whose internal structure is damaged or truncated.
// - "encrypted": a password-protected .xls (a FILEPASS record), which this
//   library can't decrypt. Excel also encrypts "read-only recommended" files
//   with its built-in default password, so these show up without anyone
//   having typed a password.
// - "unsupported-version": an Excel workbook older than BIFF8, such as an
//   Excel 5.0/95 (BIFF5/BIFF7) file; re-saving it as Excel 97-2003 fixes it.
// - "too-large": the workbook's grids exceed the `maxCells` limit the caller
//   passed to readXls/readFirstSheet. The file may be fine; it's just bigger
//   than the caller chose to accept.
// - "invalid-option": a bad argument passed to this library (or its CLI).
export type XlsErrorReason =
  | "not-ole2"
  | "not-xls"
  | "corrupt"
  | "encrypted"
  | "unsupported-version"
  | "too-large"
  | "invalid-option";

/**
 * Thrown when the input isn't a readable BIFF8 .xls file, or when an option is
 * invalid. The message names the offending value and what was expected; `reason`
 * is a stable code for branching.
 *
 * @example
 *   if (err instanceof XlsError && err.reason === "not-ole2") askForAnXlsFile();
 */
export class XlsError extends Error {
  // Optional for callers that build an XlsError themselves (tests, wrappers);
  // every throw inside this library passes it explicitly.
  constructor(
    message: string,
    readonly reason: XlsErrorReason = "corrupt",
  ) {
    super(message);
    this.name = "XlsError";
  }
}
