import type { ByteReader } from "../byte-reader";

// fHighByte: characters are 16-bit, not compressed 8-bit. The other 7 bits of
// the flags byte are reserved in XLUnicodeString ([MS-XLS] 2.5.294) and
// ShortXLUnicodeString (2.5.240): they "MUST be 0, and MUST be ignored". Only
// the SST's XLUnicodeRichExtendedString gives 0x04/0x08 a meaning (phonetic
// block / rich-text runs) — see shared-strings.ts.
const F_WIDE = 0x01;

/**
 * Reads a self-contained BIFF8 unicode string (XLUnicodeString or
 * ShortXLUnicodeString): a length, a flags byte, then the characters. Used for
 * sheet names (1-byte length) and inline LABEL, FORMAT and formula STRING
 * records (2-byte length). CONTINUE-spanning strings are only expected in the
 * SST, which has its own reader.
 *
 * Reserved flag bits are ignored, as the spec requires. Reading them as
 * rich/phonetic markers (as this did before) consumed character bytes as run
 * counts and garbled or rejected the string.
 *
 * @example readUnicodeString(new ByteReader(boundSheetData, 6), true) // "Sheet1"
 */
export function readUnicodeString(reader: ByteReader, shortLength: boolean): string {
  const charCount = shortLength ? reader.u8() : reader.u16();
  const wide = (reader.u8() & F_WIDE) !== 0;
  let text = "";
  for (let i = 0; i < charCount; i++)
    text += String.fromCharCode(wide ? reader.u16() : reader.u8());
  return text;
}
