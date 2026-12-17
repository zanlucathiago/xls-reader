import { describe, expect, it } from "vitest";
import { BOF_PEEK_BYTES, olderBiffVersion } from "../src/biff/biff-version";

// The first bytes of a stream: a BOF record header (type, length 16) and its
// `vers` field.
function bofHead(type: number, vers: number): Uint8Array {
  return Uint8Array.from([type & 0xff, type >> 8, 0x10, 0x00, vers & 0xff, vers >> 8]);
}

describe("olderBiffVersion", () => {
  it("is undefined for a BIFF8 BOF", () => {
    expect(olderBiffVersion(bofHead(0x0809, 0x0600))).toBeUndefined();
  });

  it("names BIFF5/BIFF7 from the shared BOF type and vers 0x0500", () => {
    expect(olderBiffVersion(bofHead(0x0809, 0x0500))).toBe("BIFF5/BIFF7");
  });

  it("names the BIFF2-4 BOF types", () => {
    expect(olderBiffVersion(bofHead(0x0009, 0))).toBe("BIFF2");
    expect(olderBiffVersion(bofHead(0x0209, 0))).toBe("BIFF3");
    expect(olderBiffVersion(bofHead(0x0409, 0))).toBe("BIFF4");
  });

  it("leaves unrecognized or short heads to the BIFF8 decoder", () => {
    expect(olderBiffVersion(bofHead(0x0809, 0x0000))).toBeUndefined();
    expect(
      olderBiffVersion(bofHead(0x0809, 0x0500).subarray(0, BOF_PEEK_BYTES - 1)),
    ).toBeUndefined();
  });
});
