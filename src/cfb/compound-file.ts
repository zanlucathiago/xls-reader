import { ByteReader } from "../byte-reader";
import { parseCfbHeader, type CfbHeader } from "./cfb-header";
import { parseDirectory, findRoot, type DirectoryEntry } from "./directory";
import { buildFat, fileSectorCount, followChain, readChainBytes } from "./sector-chains";

// A read-only view over an opened Compound File: look up a named stream and get
// its raw bytes. This is the OLE2 container layer only — it knows nothing about
// BIFF/Excel; it just extracts streams like "Workbook".
export interface CompoundFile {
  // A stream's bytes, or only its first `maxBytes` when given (to peek at a
  // header without reading the whole stream).
  readStream(name: string, maxBytes?: number): Uint8Array | undefined;
}

// Everything derived once when the file is opened, so each readStream call is a
// cheap lookup rather than a re-parse.
interface OpenedFile {
  readonly bytes: Uint8Array;
  readonly header: CfbHeader;
  readonly fat: number[];
  readonly directory: readonly DirectoryEntry[];
  readonly miniStream: Uint8Array;
  readonly miniFat: number[];
  // Sector ids at or past this aren't in the file; see fileSectorCount.
  readonly sectorLimit: number;
}

export function openCompoundFile(bytes: Uint8Array): CompoundFile {
  const header = parseCfbHeader(bytes);
  const fat = buildFat(bytes, header);
  const sectorLimit = fileSectorCount(bytes, header.sectorSize);
  const base = { bytes, header, fat, sectorLimit };
  const directory = parseDirectory(directoryBytes(base));
  const file: OpenedFile = {
    ...base,
    directory,
    miniStream: readMiniStreamContainer(base, directory),
    miniFat: buildMiniFat(base),
  };

  return {
    readStream(name, maxBytes = Infinity) {
      const entry = directory.find((e) => e.name === name);
      if (!entry) return undefined;
      const size = Math.min(entry.size, maxBytes);
      return entry.size < header.miniStreamCutoff
        ? readMiniStream(file, entry, size)
        : readRegularStream(file, entry, size);
    },
  };
}

// The parts of OpenedFile known before the directory is parsed.
type FileBase = Pick<OpenedFile, "bytes" | "header" | "fat" | "sectorLimit">;

// The full byte run of a FAT chain (directory, mini-FAT): no declared size.
function wholeChainBytes(base: FileBase, start: number): Uint8Array {
  const chain = followChain(base.fat, start, base.sectorLimit);
  const { sectorSize } = base.header;
  return readChainBytes(base.bytes, chain, sectorSize, chain.length * sectorSize);
}

function directoryBytes(base: FileBase): Uint8Array {
  return wholeChainBytes(base, base.header.firstDirSector);
}

// A stream at or above the cutoff lives directly in the main FAT sectors.
function readRegularStream(file: OpenedFile, entry: DirectoryEntry, size: number): Uint8Array {
  const chain = followChain(file.fat, entry.startSector, file.sectorLimit);
  return readChainBytes(file.bytes, chain, file.header.sectorSize, size);
}

// The root entry's chain is the container that holds all small streams packed
// into mini sectors; it is itself a regular stream in the main FAT.
function readMiniStreamContainer(base: FileBase, directory: readonly DirectoryEntry[]): Uint8Array {
  const root = findRoot(directory);
  if (!root) return new Uint8Array(0);
  const chain = followChain(base.fat, root.startSector, base.sectorLimit);
  return readChainBytes(base.bytes, chain, base.header.sectorSize, root.size);
}

// The mini-FAT is a regular stream chain in the main file; each 4-byte entry
// links mini sectors the way the FAT links normal sectors.
function buildMiniFat(base: FileBase): number[] {
  return toU32Array(wholeChainBytes(base, base.header.firstMiniFatSector));
}

// A stream below the cutoff is stored in mini sectors within the mini-stream
// container, chained through the mini-FAT.
function readMiniStream(file: OpenedFile, entry: DirectoryEntry, size: number): Uint8Array {
  const { miniStream, miniFat, header } = file;
  const miniSize = header.miniSectorSize;
  const chain = followChain(miniFat, entry.startSector, Math.ceil(miniStream.length / miniSize));
  return readChainBytes(miniStream, chain, miniSize, size, 0);
}

function toU32Array(raw: Uint8Array): number[] {
  const reader = new ByteReader(raw);
  const values: number[] = [];
  const count = Math.floor(raw.length / 4);
  for (let i = 0; i < count; i++) values.push(reader.u32());
  return values;
}
