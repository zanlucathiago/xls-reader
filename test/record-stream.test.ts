import { describe, expect, it } from "vitest";
import { collectContinuedChunks, type BiffRecord } from "../src/biff/record-stream";
import { RecordType } from "../src/biff/record-types";

function record(type: number, ...bytes: number[]): BiffRecord {
  return { type, data: Uint8Array.from(bytes), offset: 0 };
}

describe("collectContinuedChunks", () => {
  it("returns the record's data followed by each CONTINUE after it", () => {
    const records = [
      record(RecordType.STRING, 1),
      record(RecordType.CONTINUE, 2),
      record(RecordType.CONTINUE, 3),
    ];
    expect(collectContinuedChunks(records, 0).map((c) => [...c])).toEqual([[1], [2], [3]]);
  });

  it("stops at the first record that is not a CONTINUE", () => {
    const records = [
      record(RecordType.SST, 1),
      record(RecordType.CONTINUE, 2),
      record(RecordType.EOF),
      record(RecordType.CONTINUE, 9),
    ];
    expect(collectContinuedChunks(records, 0).map((c) => [...c])).toEqual([[1], [2]]);
  });

  it("returns no chunks for an index past the end", () => {
    expect(collectContinuedChunks([], 3)).toEqual([]);
  });
});
