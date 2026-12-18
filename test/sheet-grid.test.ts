import { describe, expect, it } from "vitest";
import { XlsError } from "../src/errors";
import { assertCellLimit, assertGridBudget, gridExtent, toGrid } from "../src/biff/sheet-grid";

const FULL_SHEET = { rows: 65536, cols: 256 };

describe("gridExtent", () => {
  it("is empty for a sheet with no cells", () => {
    expect(gridExtent([])).toEqual({ rows: 0, cols: 0 });
  });

  it("spans the last used row and column", () => {
    const cells = [
      { row: 2, col: 0, value: 1 },
      { row: 0, col: 4, value: 2 },
    ];
    expect(gridExtent(cells)).toEqual({ rows: 3, cols: 5 });
  });

  it("rejects a column past the BIFF8 limit", () => {
    expect(() => gridExtent([{ row: 0, col: 256, value: 1 }])).toThrow(XlsError);
  });
});

describe("assertGridBudget", () => {
  it("allows one full BIFF8 sheet from a tiny stream", () => {
    expect(() => assertGridBudget([FULL_SHEET], 100)).not.toThrow();
  });

  it("rejects a second full sheet the stream is too small to justify", () => {
    expect(() => assertGridBudget([FULL_SHEET, FULL_SHEET], 100)).toThrow(
      /need 33554432 grid cells, but a 100-byte Workbook stream supports at most 16778816/,
    );
  });

  it("grows with the stream size", () => {
    const streamBytes = (65536 * 256) / 16;
    expect(() => assertGridBudget([FULL_SHEET, FULL_SHEET], streamBytes)).not.toThrow();
  });
});

describe("assertCellLimit", () => {
  const extents = [
    { rows: 10, cols: 10 },
    { rows: 5, cols: 4 },
  ];

  it("does nothing without a limit", () => {
    expect(() => assertCellLimit([FULL_SHEET], undefined)).not.toThrow();
  });

  it("counts every sheet's padded grid and allows exactly the limit", () => {
    expect(() => assertCellLimit(extents, 120)).not.toThrow();
  });

  it("throws too-large one cell past the limit", () => {
    let reason: string | undefined;
    try {
      assertCellLimit(extents, 119);
    } catch (error) {
      reason = error instanceof XlsError ? error.reason : "not an XlsError";
    }
    expect(reason).toBe("too-large");
    expect(() => assertCellLimit(extents, 119)).toThrow(/need 120 grid cells.*maxCells 119/);
  });
});

describe("toGrid", () => {
  it("places cells and pads the rest with null", () => {
    const cells = [{ row: 1, col: 1, value: "x" }];
    expect(toGrid(cells, { rows: 2, cols: 2 })).toEqual([
      [null, null],
      [null, "x"],
    ]);
  });
});
