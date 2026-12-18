import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../src/biff/parse-workbook";
import { XlsError } from "../src/errors";
import { BiffStreamBuilder } from "./support/biff-stream-builder";

// The last cell position BIFF8 allows. A sheet using it needs a 65536 × 256
// dense grid (~137 MB), so it is the cheapest way for a crafted file to ask for
// a huge allocation.
const LAST_CELL = { row: 65535, col: 255, value: 1 };

function reasonOf(stream: Uint8Array): string {
  try {
    parseWorkbook(stream);
    return "parsed";
  } catch (error) {
    if (error instanceof XlsError) return error.reason;
    throw error;
  }
}

describe("parseWorkbook", () => {
  it("decodes each sheet from its own substream", () => {
    const builder = new BiffStreamBuilder();
    builder.addSheet("A", [{ row: 0, col: 0, value: 1 }]);
    builder.addSheet("B", [{ row: 1, col: 1, value: 2 }]);
    const workbook = parseWorkbook(builder.build());
    expect(workbook.sheets.map((s) => s.name)).toEqual(["A", "B"]);
    expect(workbook.sheets[1]?.rows).toEqual([
      [null, null],
      [null, 2],
    ]);
  });

  it("reports an encrypted workbook before decoding its scrambled records", () => {
    const builder = new BiffStreamBuilder();
    builder.encrypt();
    builder.addSheet("A", [{ row: 0, col: 0, value: 1 }]);
    expect(reasonOf(builder.build())).toBe("encrypted");
  });

  // A single far cell is a legitimate (if wasteful) sheet, so only the caller's
  // maxCells stops its ~137 MB grid; it must do so before allocating it.
  it("enforces maxCells before allocating a grid", () => {
    const builder = new BiffStreamBuilder();
    builder.addSheet("Far", [LAST_CELL]);
    const before = process.memoryUsage().heapUsed;
    expect(() => parseWorkbook(builder.build(), { maxCells: 1_000_000 })).toThrow(
      expect.objectContaining({ reason: "too-large" }),
    );
    const grewMB = (process.memoryUsage().heapUsed - before) / 1024 / 1024;
    expect(grewMB).toBeLessThan(50);
  });

  it("reports a crafted workbook as corrupt even when it is also over maxCells", () => {
    const builder = new BiffStreamBuilder();
    for (let i = 0; i < 8; i++) builder.addSheet(`S${i}`, [LAST_CELL]);
    expect(() => parseWorkbook(builder.build(), { maxCells: 10 })).toThrow(
      expect.objectContaining({ reason: "corrupt" }),
    );
  });

  it("rejects two sheets that point at the same substream", () => {
    const builder = new BiffStreamBuilder();
    const first = builder.addSheet("A", [{ row: 0, col: 0, value: 1 }]);
    builder.addAliasSheet("A copy", first);
    expect(reasonOf(builder.build())).toBe("corrupt");
  });

  it("names the reused offset in the error", () => {
    const builder = new BiffStreamBuilder();
    builder.addAliasSheet("Copy", builder.addSheet("A", []));
    expect(() => parseWorkbook(builder.build())).toThrow(/sheet "Copy" reuses the substream/);
  });

  // Regression: a few-hundred-byte stream whose sheets each hold one cell at the
  // last BIFF8 position used to allocate ~137 MB per sheet before failing.
  it("rejects many far-flung sheets before allocating their grids", () => {
    const builder = new BiffStreamBuilder();
    for (let i = 0; i < 8; i++) builder.addSheet(`S${i}`, [LAST_CELL]);
    const before = process.memoryUsage().heapUsed;
    expect(reasonOf(builder.build())).toBe("corrupt");
    const grewMB = (process.memoryUsage().heapUsed - before) / 1024 / 1024;
    expect(grewMB).toBeLessThan(50);
  });
});
