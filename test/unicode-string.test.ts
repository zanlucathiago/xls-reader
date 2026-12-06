import { describe, expect, it } from "vitest";
import { readUnicodeString } from "../src/biff/unicode-string";
import { ByteReader } from "../src/byte-reader";

const F_WIDE = 0x01;
const RESERVED_RICH = 0x08; // fRichSt only exists in the SST's rich string
const RESERVED_EXT = 0x04; // fExtSt likewise

function read(bytes: readonly number[], shortLength = false): string {
  return readUnicodeString(new ByteReader(Uint8Array.from(bytes)), shortLength);
}

describe("readUnicodeString", () => {
  it("reads compressed 8-bit characters with a 2-byte length", () => {
    expect(read([2, 0, 0x00, 0x41, 0x42])).toBe("AB");
  });

  it("reads 16-bit characters when fHighByte is set", () => {
    expect(read([2, 0, F_WIDE, 0xe9, 0x00, 0x3b, 0x26])).toBe("é☻");
  });

  it("reads a 1-byte length for ShortXLUnicodeString", () => {
    expect(read([3, 0x00, 0x61, 0x62, 0x63], true)).toBe("abc");
  });

  // Regression: reserved bits were read as fRichSt/fExtSt, so the first
  // character bytes were consumed as a run count / phonetic size.
  it("ignores reserved flag bits instead of reading rich/phonetic headers", () => {
    expect(read([2, 0, RESERVED_RICH, 0x41, 0x42])).toBe("AB");
    expect(read([2, 0, RESERVED_EXT | RESERVED_RICH, 0x41, 0x42])).toBe("AB");
    expect(read([1, 0, 0xfe | F_WIDE, 0x3b, 0x26])).toBe("☻");
  });

  it("leaves the cursor right after the characters", () => {
    const reader = new ByteReader(Uint8Array.from([1, 0, RESERVED_RICH, 0x41, 0x99]));
    readUnicodeString(reader, false);
    expect(reader.u8()).toBe(0x99);
  });
});
