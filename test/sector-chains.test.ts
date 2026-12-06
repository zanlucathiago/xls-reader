import { describe, expect, it } from "vitest";
import { parseCfbHeader } from "../src/cfb/cfb-header";
import { buildFat, fileSectorCount, followChain, readChainBytes } from "../src/cfb/sector-chains";

const ENDOFCHAIN = 0xfffffffe;
const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

// A v3 (512-byte sector) header whose 109 initial DIFAT slots and `difatSectors`
// DIFAT sectors all name FAT sector 0 — the same sector repeated, which used to
// inflate the FAT to (ids × 128) entries regardless of the file size.
function repeatedFatIds(difatSectors: number): Uint8Array {
  const b = new Uint8Array(512 * (2 + difatSectors));
  const v = new DataView(b.buffer);
  b.set(SIGNATURE, 0);
  v.setUint16(30, 9, true); // 512-byte sectors
  v.setUint16(32, 6, true);
  v.setUint32(68, 1, true); // first DIFAT sector = 1
  v.setUint32(72, difatSectors, true);
  for (let i = 0; i < 109; i++) v.setUint32(76 + i * 4, 0, true);
  for (let d = 0; d < difatSectors; d++) {
    const at = 512 * (2 + d);
    for (let i = 0; i < 127; i++) v.setUint32(at + i * 4, 0, true);
    v.setUint32(at + 127 * 4, d + 1 < difatSectors ? d + 2 : ENDOFCHAIN, true);
  }
  return b;
}

describe("fileSectorCount", () => {
  it("counts whole and partial sectors after the header", () => {
    expect(fileSectorCount(new Uint8Array(2048), 512)).toBe(3);
    expect(fileSectorCount(new Uint8Array(2100), 512)).toBe(4);
    expect(fileSectorCount(new Uint8Array(100), 512)).toBe(0);
  });
});

describe("followChain", () => {
  it("follows the FAT to ENDOFCHAIN", () => {
    expect(followChain([1, 2, ENDOFCHAIN], 0, 3)).toEqual([0, 1, 2]);
  });

  // Regression (GHSA-29jh-wp5p-965w): a FAT describing sectors past the end of
  // the file produced a chain as long as the FAT, not the file.
  it("stops at the first sector that isn't in the file", () => {
    const fat = Array.from({ length: 10_000 }, (_, i) => i + 1);
    expect(followChain(fat, 0, 4)).toEqual([0, 1, 2, 3]);
  });

  it("stops on a cycle", () => {
    expect(followChain([1, 0], 0, 2)).toEqual([0, 1]);
  });
});

describe("readChainBytes", () => {
  const bytes = Uint8Array.from({ length: 512 * 4 }, (_, i) => Math.floor(i / 512));

  it("concatenates the chain's sectors up to the declared size", () => {
    const out = readChainBytes(bytes, [2, 0], 512, 600);
    expect(out.length).toBe(600);
    expect(out[0]).toBe(3); // sector 2 starts at file offset 1536
    expect(out[599]).toBe(1); // sector 0 starts at file offset 512
  });

  // Regression: the buffer used to be sized chain × sectorSize before trimming,
  // so a long chain with a small declared size still allocated the whole chain.
  it("allocates no more than the declared size", () => {
    const out = readChainBytes(bytes, [0, 1, 2], 512, 10);
    expect(out.buffer.byteLength).toBe(10);
  });

  it("never allocates past the chain, whatever size the file declares", () => {
    const out = readChainBytes(bytes, [0], 512, 0xffffffff);
    expect(out.buffer.byteLength).toBe(512);
  });
});

describe("buildFat", () => {
  // Regression: repeated FAT sector ids inflated the FAT array ~250x the input.
  it("caps the FAT at the sectors present in the file", () => {
    const bytes = repeatedFatIds(200);
    const fat = buildFat(bytes, parseCfbHeader(bytes));
    expect(fat.length).toBeLessThanOrEqual(fileSectorCount(bytes, 512) * 128);
  });
});
