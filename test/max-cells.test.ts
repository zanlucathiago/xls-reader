import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readFirstSheet, readXls, XlsError, type XlsErrorReason } from "../src/index";

const sample = new Uint8Array(readFileSync(new URL("./fixtures/sample.xls", import.meta.url)));

function reasonOf(read: () => unknown): XlsErrorReason | "no error" {
  try {
    read();
  } catch (error) {
    if (error instanceof XlsError) return error.reason;
    throw error;
  }
  return "no error";
}

// Grid cells sample.xls needs across all its sheets, padding included.
function sampleGridCells(): number {
  const sheets = readXls(sample).sheets;
  return sheets.reduce((n, s) => n + s.rows.length * (s.rows[0]?.length ?? 0), 0);
}

describe("maxCells", () => {
  it("reads a workbook that fits exactly", () => {
    const limit = sampleGridCells();
    expect(readXls(sample, { maxCells: limit }).sheets).toEqual(readXls(sample).sheets);
  });

  it("throws too-large one cell under what the workbook needs", () => {
    const limit = sampleGridCells() - 1;
    expect(reasonOf(() => readXls(sample, { maxCells: limit }))).toBe("too-large");
  });

  it("applies to readFirstSheet across every sheet", () => {
    expect(reasonOf(() => readFirstSheet(sample, { maxCells: 0 }))).toBe("too-large");
    expect(readFirstSheet(sample, { maxCells: sampleGridCells() })).toBeDefined();
  });

  it("rejects a limit that isn't a non-negative integer", () => {
    for (const maxCells of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(reasonOf(() => readXls(sample, { maxCells }))).toBe("invalid-option");
    }
  });
});
