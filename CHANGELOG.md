# xls-reader

## 1.4.0

### Minor Changes

- [#92](https://github.com/zanlucathiago/xls-reader/pull/92) [`321a522`](https://github.com/zanlucathiago/xls-reader/commit/321a52229ab1534f4c3e57135e8be06a6f55bf65) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add a `maxCells` option to `readXls` and `readFirstSheet`. Every sheet comes back as a dense grid, so one cell far down and to the right can legitimately cost up to 65536 × 256 cells (~137 MB) for a single sheet. `maxCells` caps the total grid size across all sheets (rows × columns, blank padding included). Over the limit, reading throws `XlsError` with a new `reason: "too-large"` before allocating any grid. There's no limit by default, so nothing changes unless you pass it. If you switch exhaustively over `XlsErrorReason`, add a case for `"too-large"`.

## 1.3.0

### Minor Changes

- [#88](https://github.com/zanlucathiago/xls-reader/pull/88) [`30675b7`](https://github.com/zanlucathiago/xls-reader/commit/30675b7de079de23d92932733fbb10b314bbb231) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Require Node 20 or newer (`engines.node` is now `>=20`, was `>=18`). Node 18 reached end of life in April 2025, and nothing tested it any more. CI now runs the test suite and a smoke test of the published build on Node 20, 22 and 24. The code itself didn't change, and npm only warns about `engines` unless `engine-strict` is set.

## 1.2.0

### Minor Changes

- [#85](https://github.com/zanlucathiago/xls-reader/pull/85) [`ade6b80`](https://github.com/zanlucathiago/xls-reader/commit/ade6b80c96287839d232bd3c8cb45f0d6b90e3e6) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Make `isXls` and `readXls` agree on Excel 5.0/95 files. Both now check the BIFF version in the workbook stream's first record instead of trusting the stream name. An Excel 5.0/95 (BIFF5/BIFF7) or older workbook makes `isXls` return `false` (it used to return `true` for any `Book` stream), and makes `readXls` throw `XlsError` with a new `reason: "unsupported-version"` instead of a garbled read or a misleading `"corrupt"` error. BIFF8 content in a stream named `Book` is still read. If you switch exhaustively over `XlsErrorReason`, add a case for `"unsupported-version"`.

## 1.1.0

### Minor Changes

- [#83](https://github.com/zanlucathiago/xls-reader/pull/83) [`2d10bbf`](https://github.com/zanlucathiago/xls-reader/commit/2d10bbff5460600b32ef4245bcab38f5d7a685df) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add an `"encrypted"` reason to `XlsError`. A password-protected .xls (one with a FILEPASS record) now throws `XlsError` with `reason: "encrypted"` and a message saying so, instead of a misleading `"corrupt"` error from decoding its scrambled records. If you switch exhaustively over `XlsErrorReason`, add a case for it.

## 1.0.1

### Patch Changes

- [#81](https://github.com/zanlucathiago/xls-reader/pull/81) [`bf54cca`](https://github.com/zanlucathiago/xls-reader/commit/bf54ccace3bdfd910fcff5a7295ce39cec3955f6) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Reject crafted workbooks that would allocate far more memory than their size justifies. Two sheets pointing at the same substream are now a "corrupt" `XlsError`, and the dense grids of all sheets together are capped at one full BIFF8 sheet plus 16 cells per byte of the Workbook stream, checked before any grid is allocated. Previously a few-KB file could ask for ~137 MB per sheet and exhaust the heap.

## 1.0.0

### Major Changes

- [#78](https://github.com/zanlucathiago/xls-reader/pull/78) [`6742788`](https://github.com/zanlucathiago/xls-reader/commit/674278836109802374ea8ff010abf53595b5c622) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - 1.0.0: the API is now stable and follows semver. Nothing changes in code — 1.0.0 is the same API as 0.11.0. If you depend on `^0.7.0` (or any `0.x` range), change it to `^1.0.0`; a `0.x` caret range never picks up later minors, which is why 0.8–0.11 (`cellToString`, `sheetToObjects` options, `readFirstSheet` `visibleOnly`, `isXls` and `XlsError.reason`) didn't reach you automatically.

## 0.11.0

### Minor Changes

- [#75](https://github.com/zanlucathiago/xls-reader/pull/75) [`6290728`](https://github.com/zanlucathiago/xls-reader/commit/62907281c52576c2df2cc85b2cffcba0b9072dae) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add `isXls(bytes)`, a cheap check that never throws for bad input: it reads only the OLE2 header and directory to see whether an Excel workbook stream is there, so you can reject an upload before parsing. `XlsError` now carries a stable `reason` (`"not-ole2"`, `"not-xls"`, `"corrupt"` or `"invalid-option"`) so callers can branch without matching message text. Messages are unchanged.

## 0.10.0

### Minor Changes

- [#73](https://github.com/zanlucathiago/xls-reader/pull/73) [`06a90a7`](https://github.com/zanlucathiago/xls-reader/commit/06a90a7271cd6f626b550f3a6ed10e39228db621) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - `readFirstSheet(bytes, { visibleOnly: true })` returns the first sheet a user would see in Excel, skipping hidden and very-hidden sheets (often lookup tabs placed first). Without the option it still returns the first sheet, hidden or not.

## 0.9.0

### Minor Changes

- [#71](https://github.com/zanlucathiago/xls-reader/pull/71) [`0ec0d11`](https://github.com/zanlucathiago/xls-reader/commit/0ec0d11b9360c20bd05aee7a2ceaa0963b440576) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - `sheetToObjects` gains two opt-in options. `skipBlankRows: true` drops rows whose cells are all `null` or whitespace-only text. `duplicateHeaders: "suffix"` keeps every column when a header repeats, renaming the repeats `Id_2`, `Id_3`, … instead of letting the rightmost column overwrite the others. Defaults are unchanged.

## 0.8.0

### Minor Changes

- [#69](https://github.com/zanlucathiago/xls-reader/pull/69) [`7aa4e3c`](https://github.com/zanlucathiago/xls-reader/commit/7aa4e3c25f1623e2866915ef453fe2a87853b7fb) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Export `cellToString(cell, { dateFormat })`, the per-cell text rendering that `sheetToCsv` already used, so importers that build their own rows don't have to reimplement it. `dateFormat: "compact"` writes a midnight date as `2024-04-02` and drops milliseconds otherwise; `sheetToCsv` accepts the same option. The default (`"iso"`) keeps today's output.

## 0.7.4

### Patch Changes

- [#66](https://github.com/zanlucathiago/xls-reader/pull/66) [`e84f053`](https://github.com/zanlucathiago/xls-reader/commit/e84f053ddd5de5d80516a00ab976a42b7ba9fd5a) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Security: bound OLE2 sector chains and stream buffers by the size of the input. A crafted `.xls` could describe a sector chain far longer than the file and make the parser allocate about 1000× its size (hundreds of MB from a ~400 KB file), crashing the process. Chains now stop at the last sector present in the file, the FAT is capped the same way, and buffers are allocated at most at their declared size. See GHSA-29jh-wp5p-965w.

## 0.7.3

### Patch Changes

- [#64](https://github.com/zanlucathiago/xls-reader/pull/64) [`b723a88`](https://github.com/zanlucathiago/xls-reader/commit/b723a885ac208136877a55f100f2bc90fafd9cc5) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Read long formula string results that spill into `CONTINUE` records. A cached formula result longer than one BIFF record (about 8,200 characters, e.g. `=REPT("a";10000)`) is split across a `STRING` record and one or more `CONTINUE` records; reading such a workbook used to throw `XlsError: Unexpected end of data`. Both 8-bit and 16-bit characters are handled, including a switch between them at a record boundary.

## 0.7.2

### Patch Changes

- [#62](https://github.com/zanlucathiago/xls-reader/pull/62) [`e026d19`](https://github.com/zanlucathiago/xls-reader/commit/e026d1937dbdebf72c07a727355f3adb141b8375) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Ignore the reserved flag bits on sheet names and inline LABEL, FORMAT and formula STRING values, as [MS-XLS] requires. They used to be read as rich-text/phonetic markers, which consumed the first character bytes as a run count and garbled the string or threw an `XlsError`. Shared strings (SST) are unchanged.

## 0.7.1

### Patch Changes

- [#56](https://github.com/zanlucathiago/xls-reader/pull/56) [`427b8db`](https://github.com/zanlucathiago/xls-reader/commit/427b8db80bc5728f5e242ba1d5accc2cdca95d2b) Thanks [@xlr84ward-ML](https://github.com/xlr84ward-ML)! - Bounds-check `ByteReader.skip()` and reject invalid read lengths, so a corrupt rich-text or phonetic tail on an inline unicode string (sheet names, number formats, formula string results) fails as `XlsError` instead of leaving the cursor past the end of the record.

## 0.7.0

### Minor Changes

- [#48](https://github.com/zanlucathiago/xls-reader/pull/48) [`0399e14`](https://github.com/zanlucathiago/xls-reader/commit/0399e14e6f55f23e9cc229a010910f2d5b51f574) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add `sheetToCsv(sheet, options?)`, a CSV counterpart to `sheetToObjects`. It
  serializes a sheet's grid to a CSV string with RFC-4180 quoting: a `Date` becomes
  a UTC ISO-8601 string, a `CellError` becomes its code (e.g. `#DIV/0!`), and a
  blank cell becomes an empty field. `delimiter` defaults to `,` and `eol` to `\n`
  (pass `\r\n` for Excel-style output). Exports the new `SheetToCsvOptions` type.

  The `xls-reader` CLI gains a `--csv` flag that prints the selected sheet as CSV
  instead of JSON. CSV is a single flat table, so `--csv` needs the selection to
  resolve to exactly one sheet — pair it with `--sheet <name|index>` on a
  multi-sheet workbook — and it can't be combined with `--objects`.

## 0.6.0

### Minor Changes

- [#44](https://github.com/zanlucathiago/xls-reader/pull/44) [`3dc76b6`](https://github.com/zanlucathiago/xls-reader/commit/3dc76b6b4a4c3eb6e397ecee801359939feaf051) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add `sheetToCsv(sheet, options?)`, a CSV counterpart to `sheetToObjects`. It
  serializes a sheet's grid to a CSV string with RFC-4180 quoting: a `Date` becomes
  a UTC ISO-8601 string, a `CellError` becomes its code (e.g. `#DIV/0!`), and a
  blank cell becomes an empty field. `delimiter` defaults to `,` and `eol` to `\n`
  (pass `\r\n` for Excel-style output). Exports the new `SheetToCsvOptions` type.

## 0.5.0

### Minor Changes

- [#42](https://github.com/zanlucathiago/xls-reader/pull/42) [`8249bd0`](https://github.com/zanlucathiago/xls-reader/commit/8249bd003bbc9cc767ede1e23a7dba4fae5408e9) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Return Excel error cells as a typed `CellError` instead of collapsing them to
  `null`. A cell holding `#DIV/0!`, `#N/A`, `#REF!`, `#VALUE!`, `#NAME?`, `#NUM!`,
  or `#NULL!` (whether a literal error or a formula's cached error result) now comes
  back as `new CellError(code)` — distinct from a blank cell (`null`) and from a
  text cell that happens to contain that string. Check `cell instanceof CellError`
  and read `cell.code`; in JSON it serializes to `{ "code": "#DIV/0!" }`. Exports
  the new `CellError` class and `ExcelErrorCode` type.

  Behavior change: error cells were previously `null`. If you relied on that, treat
  a `CellError` as empty explicitly.

## 0.4.0

### Minor Changes

- [#37](https://github.com/zanlucathiago/xls-reader/pull/37) [`67fb30c`](https://github.com/zanlucathiago/xls-reader/commit/67fb30cc06f2dba2ea59becbb7bfeca2fbb82654) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add a `xls-reader` command-line tool. Run `npx xls-reader report.xls` to print a
  workbook's cells as JSON without writing any code — handy for a quick look or a
  shell pipeline, and directly runnable by agents/tooling. Flags: `--objects` (rows
  as header-keyed objects), `--sheet <name|index>`, `--visible-only`, `--compact`,
  plus `--help` / `--version`. It reads from a file argument and writes JSON to
  stdout; errors go to stderr with a non-zero exit code. The library API is
  unchanged.

## 0.3.0

### Minor Changes

- [#35](https://github.com/zanlucathiago/xls-reader/pull/35) [`5fe65c2`](https://github.com/zanlucathiago/xls-reader/commit/5fe65c29acb9f76894507cad9f54bdd74571c3ca) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Surface sheet visibility and stop returning non-worksheet substreams. Each `Sheet`
  now carries `visibility` (`"visible" | "hidden" | "very-hidden"`), decoded from the
  `BOUNDSHEET8` record, so you can skip hidden lookup/config sheets. Chart sheets,
  Excel-4 macro sheets, and VBA modules are bound sheets that hold no cells — they
  were previously returned as empty phantom sheets and are now omitted from
  `workbook.sheets`.

## 0.2.0

### Minor Changes

- [#33](https://github.com/zanlucathiago/xls-reader/pull/33) [`ada1411`](https://github.com/zanlucathiago/xls-reader/commit/ada1411238690bf8b3afbc970faeaf943e211a2d) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Add `sheetToObjects(sheet, options?)`, a helper that turns a parsed sheet's dense
  rows into an array of objects keyed by a header row — the shape most callers want
  when they read an `.xls` "into JSON". Blank-header columns are skipped, a short
  data row is padded with `null`, and `headerRow` selects which row supplies the
  keys (the first by default). Additive and zero-dependency; existing APIs are
  unchanged.

## 0.1.3

### Patch Changes

- [#30](https://github.com/zanlucathiago/xls-reader/pull/30) [`333f275`](https://github.com/zanlucathiago/xls-reader/commit/333f275aaad387bb550d7bc29074a6d342026f4f) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Harden the parser against malformed and malicious `.xls` input. Fuzzing surfaced
  inputs that could crash the process with a raw `RangeError` or exhaust memory
  (OOM) instead of failing with `XlsError`; all now fail cleanly:

  - Validate the CFB sector/mini-sector power-of-two shift (only 512/4096/64 are
    legal) — an out-of-range shift produced a negative or huge sector size.
  - Guard the DIFAT chain walk against self-loops that grew the FAT unbounded.
  - Reject a negative/non-integer read offset in the byte reader.
  - Enforce the BIFF8 sheet limits (65536 rows × 256 columns) so a corrupt cell
    column can't size the dense grid into a hundreds-of-megabytes allocation.

  Adds a seeded fuzz suite and deterministic regression vectors. No API change.

- [#28](https://github.com/zanlucathiago/xls-reader/pull/28) [`9e773c3`](https://github.com/zanlucathiago/xls-reader/commit/9e773c37571b605361b03056253249567e212c55) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Build with tsdown (rolldown) instead of tsup, which is no longer maintained. No
  API change and no runtime dependencies — the public `import`/`require` entry
  points resolve exactly as before via the `exports` map. Internally the ESM
  output is now `index.mjs` (was `index.js`); the CJS build is unchanged. This also
  drops the `ignoreDeprecations` TypeScript workaround that tsup required.

## 0.1.2

### Patch Changes

- [#22](https://github.com/zanlucathiago/xls-reader/pull/22) [`a00d7e1`](https://github.com/zanlucathiago/xls-reader/commit/a00d7e16c33ab57909046f571dd40e989d632fc1) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Docs & discoverability: sharpen the npm description and keywords, and add an
  "Convert an .xls to JSON" example plus an FAQ to the README (English and
  pt-BR). No API changes.

## 0.1.1

### Patch Changes

- [#1](https://github.com/zanlucathiago/xls-reader/pull/1) [`7cd6a31`](https://github.com/zanlucathiago/xls-reader/commit/7cd6a3127caa16fe2ecc3428b0b51cd51b5c4d45) Thanks [@zanlucathiago](https://github.com/zanlucathiago)! - Republish with npm provenance attestation and a rewritten README (badges,
  comparison table vs SheetJS/ExcelJS, browser and error-handling examples). No
  changes to the parser or public API.

## 0.1.0

Initial release. A zero-dependency reader for legacy `.xls` (BIFF8 / Excel
97–2003) files that returns each worksheet as a dense grid of typed cells
(strings, numbers, booleans, dates, and `null` for blank/error cells).

- OLE2 / Compound File container support, including mini streams.
- BIFF8 cell records: `LABELSST`, `LABEL`, `RSTRING`, `NUMBER`, `RK`, `MULRK`,
  `BLANK`, `MULBLANK`, `BOOLERR`, and `FORMULA` (with its cached `STRING`
  result).
- Shared-string table (`SST`) with `CONTINUE`-split strings.
- Date detection via `XF` + `FORMAT`, honoring the 1900 and 1904 date systems.
- Dual ESM/CJS output, full type declarations, and npm provenance.
