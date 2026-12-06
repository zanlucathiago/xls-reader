import { describe, expect, it } from "vitest";
import { XlsError } from "../src/errors";
import { readFormulaString } from "../src/biff/formula-string";

const F_WIDE = 0x01;

// STRING body: cch (u16), flags, then the characters.
function stringRecord(charCount: number, flags: number, chars: readonly number[]): Uint8Array {
  return Uint8Array.from([charCount & 0xff, charCount >> 8, flags, ...chars]);
}

describe("readFormulaString", () => {
  it("reads a result that fits in one STRING record", () => {
    expect(readFormulaString([stringRecord(3, 0x00, [0x61, 0x62, 0x63])])).toBe("abc");
  });

  it("continues 8-bit characters into a CONTINUE record", () => {
    const first = stringRecord(4, 0x00, [0x61, 0x62]);
    const rest = Uint8Array.from([0x00, 0x63, 0x64]); // fresh grbit: still 8-bit
    expect(readFormulaString([first, rest])).toBe("abcd");
  });

  it("honors a CONTINUE grbit that switches to 16-bit characters", () => {
    const first = stringRecord(3, 0x00, [0x61]);
    const rest = Uint8Array.from([F_WIDE, 0xe5, 0x65, 0x2c, 0x67]); // 日本 as UTF-16LE
    expect(readFormulaString([first, rest])).toBe("a日本");
  });

  it("ignores reserved flag bits", () => {
    expect(readFormulaString([stringRecord(1, 0x08, [0x41])])).toBe("A");
  });

  it("throws XlsError when the characters run past the last CONTINUE", () => {
    expect(() => readFormulaString([stringRecord(5, 0x00, [0x61])])).toThrow(XlsError);
  });
});
