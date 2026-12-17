// Builds a minimal BIFF8 Workbook stream (no OLE2 wrapper) for parseWorkbook
// tests: a globals substream with one BOUNDSHEET8 per sheet, then one worksheet
// substream per real sheet holding NUMBER cells. An "alias" sheet gets its own
// BOUNDSHEET8 but points at another sheet's substream, as a crafted file would.

const BOF = 0x0809;
const EOF = 0x000a;
const BOUNDSHEET8 = 0x0085;
const FILEPASS = 0x002f;
const NUMBER = 0x0203;

export interface FakeNumberCell {
  readonly row: number;
  readonly col: number;
  readonly value: number;
}

interface SheetEntry {
  readonly name: string;
  readonly cells: readonly FakeNumberCell[];
  readonly aliasOf?: number;
}

export class BiffStreamBuilder {
  private readonly entries: SheetEntry[] = [];
  private filePass = false;

  // Marks the workbook as encrypted with an RC4 FILEPASS record after the BOF.
  encrypt(): void {
    this.filePass = true;
  }

  // Adds a worksheet with its own substream; returns its index for aliasing.
  addSheet(name: string, cells: readonly FakeNumberCell[]): number {
    this.entries.push({ name, cells });
    return this.entries.length - 1;
  }

  // Adds a BOUNDSHEET8 that points at the substream of sheet `targetIndex`.
  addAliasSheet(name: string, targetIndex: number): void {
    this.entries.push({ name, cells: [], aliasOf: targetIndex });
  }

  build(): Uint8Array {
    const filePassBytes = this.filePass ? [...record(FILEPASS, [0x01, 0x00])] : [];
    const globalsLength =
      20 + filePassBytes.length + this.entries.reduce((n, e) => n + 12 + e.name.length, 0) + 4;
    const substreams = this.entries.map((e) => (e.aliasOf === undefined ? sheetBytes(e) : null));
    const offsets = substreamOffsets(substreams, globalsLength);
    const resolved = this.entries.map((e, i) => offsets[e.aliasOf ?? i] ?? 0);
    const globals = [
      record(BOF, bofBody(0x0005)),
      filePassBytes,
      ...this.entries.map((e, i) => record(BOUNDSHEET8, boundSheetBody(resolved[i] ?? 0, e.name))),
      record(EOF, []),
    ];
    return Uint8Array.from([...globals.flat(), ...substreams.flatMap((s) => s ?? [])]);
  }
}

function substreamOffsets(substreams: readonly (number[] | null)[], start: number): number[] {
  let at = start;
  return substreams.map((bytes) => {
    const offset = at;
    at += bytes?.length ?? 0;
    return offset;
  });
}

function sheetBytes(entry: SheetEntry): number[] {
  const cells = entry.cells.map((c) => record(NUMBER, numberBody(c)));
  return [...record(BOF, bofBody(0x0010)), ...cells.flat(), ...record(EOF, [])];
}

function record(type: number, body: readonly number[]): number[] {
  return [...u16(type), ...u16(body.length), ...body];
}

function bofBody(substreamType: number): number[] {
  return [...u16(0x0600), ...u16(substreamType), ...new Array<number>(12).fill(0)];
}

function boundSheetBody(offset: number, name: string): number[] {
  const chars = [...name].map((c) => c.charCodeAt(0));
  return [...u32(offset), 0x00, 0x00, chars.length, 0x00, ...chars];
}

function numberBody(cell: FakeNumberCell): number[] {
  const value = new Uint8Array(new Float64Array([cell.value]).buffer);
  return [...u16(cell.row), ...u16(cell.col), ...u16(0), ...value];
}

function u16(v: number): number[] {
  return [v & 0xff, (v >>> 8) & 0xff];
}

function u32(v: number): number[] {
  return [...u16(v & 0xffff), ...u16(v >>> 16)];
}
