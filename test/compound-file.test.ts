import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openCompoundFile } from "../src/cfb/compound-file";

const sample = new Uint8Array(readFileSync(new URL("./fixtures/sample.xls", import.meta.url)));

describe("CompoundFile.readStream", () => {
  it("returns only the first maxBytes of a stream", () => {
    const cfb = openCompoundFile(sample);
    const whole = cfb.readStream("Workbook");
    const head = cfb.readStream("Workbook", 6);
    expect(head).toEqual(whole?.subarray(0, 6));
  });

  it("returns the whole stream when maxBytes exceeds its size", () => {
    const cfb = openCompoundFile(sample);
    expect(cfb.readStream("Workbook", 1e9)).toEqual(cfb.readStream("Workbook"));
  });
});
