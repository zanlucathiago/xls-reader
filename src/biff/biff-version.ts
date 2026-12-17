import { ByteReader } from "../byte-reader";

// Which BIFF generation a Workbook/Book stream holds, read from the BOF record
// that opens it. Only BIFF8 (Excel 97-2003) is decoded here; older generations
// store strings and sheet records differently, so feeding them to the BIFF8
// decoder yields garbled text or a misleading "corrupt" error.

// BOF record types by generation. BIFF5, BIFF7 and BIFF8 share 0x0809 and
// differ in the BOF's `vers` field ([MS-XLS] 2.4.21: BIFF8 writes 0x0600).
const BOF_BIFF2 = 0x0009;
const BOF_BIFF3 = 0x0209;
const BOF_BIFF4 = 0x0409;
const BOF_BIFF5_TO_8 = 0x0809;
const VERS_BIFF5_OR_7 = 0x0500;

const OLDER_BOF_TYPES: ReadonlyMap<number, string> = new Map([
  [BOF_BIFF2, "BIFF2"],
  [BOF_BIFF3, "BIFF3"],
  [BOF_BIFF4, "BIFF4"],
]);

// How many leading stream bytes olderBiffVersion needs: the BOF record header
// (type, length) plus its `vers` field.
export const BOF_PEEK_BYTES = 6;

/**
 * The name of the pre-BIFF8 generation a stream starts with, or undefined when
 * it isn't one we recognize as older. Anything that isn't positively older is
 * left to the BIFF8 decoder, as before, so odd but readable writers keep
 * working.
 *
 * @example
 *   olderBiffVersion(bookStream); // "BIFF5/BIFF7" for an Excel 95 file
 */
export function olderBiffVersion(head: Uint8Array): string | undefined {
  if (head.length < BOF_PEEK_BYTES) return undefined;
  const reader = new ByteReader(head);
  const type = reader.u16();
  const older = OLDER_BOF_TYPES.get(type);
  if (older) return older;
  reader.skip(2); // the BOF's record length
  const vers = reader.u16();
  return type === BOF_BIFF5_TO_8 && vers === VERS_BIFF5_OR_7 ? "BIFF5/BIFF7" : undefined;
}
