import { ContinuedReader } from "./continued-reader";

// fHighByte. The STRING record's value is an XLUnicodeString ([MS-XLS] 2.4.268),
// whose other 7 flag bits are reserved and ignored — see unicode-string.ts.
const F_WIDE = 0x01;

/**
 * Reads the cached string result of a FORMULA from its STRING record plus any
 * CONTINUE records after it. A result longer than one record (8224 bytes) is
 * split like an SST string: each CONTINUE starts with a fresh grbit that says
 * whether the remaining characters are 8- or 16-bit. LibreOffice writes this
 * for e.g. `=REPT("a";10000)`; xlrd handles it the same way.
 *
 * @example readFormulaString([stringData, continueData]) // "aaaa…" (10000 chars)
 */
export function readFormulaString(chunks: readonly Uint8Array[]): string {
  const reader = new ContinuedReader(chunks);
  const charCount = reader.u16();
  const wide = (reader.u8() & F_WIDE) !== 0;
  return reader.readChars(charCount, wide);
}
