import { ByteReader } from "../byte-reader";
import type { CfbHeader } from "./cfb-header";

// Special FAT sector markers ([MS-CFB] §2.2). ENDOFCHAIN terminates a chain;
// the others tag sectors that aren't part of a stream chain.
const ENDOFCHAIN = 0xfffffffe;
const FREESECT = 0xffffffff;

// Byte offset of sector `id` in the file. Sector 0 begins right after the
// 512-byte header, so sector `id` starts at (id + 1) * sectorSize.
function sectorOffset(id: number, sectorSize: number): number {
  return (id + 1) * sectorSize;
}

/**
 * How many whole-or-partial sectors follow the header in the file: valid sector
 * ids are 0..count-1. Every chain and the FAT itself are capped by this, because
 * the FAT is attacker-controlled and can describe sectors the file doesn't have
 * — sizing buffers by those claims let a ~400 KB file allocate hundreds of MB
 * (GHSA-29jh-wp5p-965w).
 *
 * @example fileSectorCount(bytes, 512) // 3 for a 2048-byte v3 file
 */
export function fileSectorCount(bytes: Uint8Array, sectorSize: number): number {
  return Math.max(0, Math.ceil(bytes.length / sectorSize) - 1);
}

// Reassembles the full FAT (File Allocation Table): a flat array where FAT[i] is
// the next sector after sector i, or ENDOFCHAIN. Built by concatenating every
// sector the DIFAT points to.
export function buildFat(bytes: Uint8Array, header: CfbHeader): number[] {
  // A real FAT can't need more sectors than the file has; repeated or excess ids
  // would otherwise inflate the FAT array far beyond the input size.
  const fatSectorIds = collectFatSectorIds(bytes, header).slice(
    0,
    fileSectorCount(bytes, header.sectorSize),
  );
  const fat: number[] = [];
  const perSector = header.sectorSize / 4;
  for (const id of fatSectorIds) {
    const reader = new ByteReader(bytes, sectorOffset(id, header.sectorSize));
    for (let i = 0; i < perSector; i++) fat.push(reader.u32());
  }
  return fat;
}

// The ordered list of sector ids that hold the FAT: the header's first 109, then
// any extra ones chained through DIFAT sectors. The DIFAT chain is walked with a
// cycle guard (`seen`): a crafted file can set numDifatSectors near 2^32 and
// point DIFAT sectors back in-bounds, which without the guard grows `ids`
// without bound and exhausts memory. Distinct in-file sectors is a natural cap.
function collectFatSectorIds(bytes: Uint8Array, header: CfbHeader): number[] {
  const ids = header.initialDifat.filter((id) => id !== FREESECT && id !== ENDOFCHAIN);
  const perSector = header.sectorSize / 4;
  const seen = new Set<number>();
  let difatSector = header.firstDifatSector;
  for (
    let n = 0;
    n < header.numDifatSectors && difatSector !== ENDOFCHAIN && !seen.has(difatSector);
    n++
  ) {
    seen.add(difatSector);
    const reader = new ByteReader(bytes, sectorOffset(difatSector, header.sectorSize));
    for (let i = 0; i < perSector - 1; i++) {
      const id = reader.u32();
      if (id !== FREESECT && id !== ENDOFCHAIN) ids.push(id);
    }
    difatSector = reader.u32(); // last entry links to the next DIFAT sector
  }
  return ids;
}

// Walks a sector chain from `start` through the FAT, returning the sector ids in
// order. Guards against cycles in a corrupt FAT, and stops at the first id that
// isn't a sector actually present (`sectorLimit`, see fileSectorCount) so a
// crafted FAT can't describe a chain longer than the file.
export function followChain(fat: readonly number[], start: number, sectorLimit: number): number[] {
  const chain: number[] = [];
  const seen = new Set<number>();
  const limit = Math.min(fat.length, sectorLimit);
  let current = start;
  while (current !== ENDOFCHAIN && current < limit && !seen.has(current)) {
    seen.add(current);
    chain.push(current);
    current = fat[current] ?? ENDOFCHAIN;
  }
  return chain;
}

/**
 * Concatenates the bytes of a sector chain, up to `size`. Used for the
 * directory, the mini-FAT and regular (non-mini) streams; also for mini streams
 * with the mini-stream container as `bytes` and `firstSectorAt = 0`. Allocates
 * at most `min(size, chain length × sectorSize)` — never the declared size alone
 * (a u32 from the file) nor a full chain past `size`.
 *
 * @example readChainBytes(bytes, [3, 4], 512, 700) // 700 bytes from sectors 3, 4
 */
export function readChainBytes(
  bytes: Uint8Array,
  chain: readonly number[],
  sectorSize: number,
  size: number,
  firstSectorAt = sectorSize,
): Uint8Array {
  const out = new Uint8Array(Math.max(0, Math.min(size, chain.length * sectorSize)));
  chain.forEach((id, index) => {
    const at = index * sectorSize;
    if (at >= out.length) return;
    const start = firstSectorAt + id * sectorSize;
    out.set(bytes.subarray(start, start + Math.min(sectorSize, out.length - at)), at);
  });
  return out;
}
