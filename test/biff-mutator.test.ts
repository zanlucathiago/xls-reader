import { describe, expect, it } from "vitest";
import { BiffMutator, splitRecords } from "./support/biff-mutator";
import { checkContract, loadSeedStreams } from "./support/biff-fuzz-runner";

// The fuzzer is only useful if it replays exactly and its oracle can fail, so
// these pin both properties.

const sample = loadSeedStreams().get("sample.xls") ?? new Uint8Array(0);

describe("splitRecords", () => {
  it("splits a stream into its records and stops at a cut-off one", () => {
    const stream = Uint8Array.from([0x0a, 0x00, 0x00, 0x00, 0x22, 0x00, 0x02, 0x00, 0x01, 0x00]);
    expect(splitRecords(stream).map((r) => r.type)).toEqual([0x000a, 0x0022]);
    expect(splitRecords(stream.subarray(0, 9)).map((r) => r.type)).toEqual([0x000a]);
  });
});

describe("BiffMutator", () => {
  it("replays the same cases for the same seed", () => {
    const records = splitRecords(sample);
    const first = new BiffMutator(42).mutate(records, records);
    const again = new BiffMutator(42).mutate(records, records);
    expect(again).toEqual(first);
  });

  it("leaves the input records untouched", () => {
    const records = splitRecords(sample);
    const before = records.map((r) => [r.type, [...r.body]]);
    new BiffMutator(7).mutate(records, records);
    expect(records.map((r) => [r.type, [...r.body]])).toEqual(before);
  });
});

describe("checkContract", () => {
  it("accepts a real stream", () => {
    expect(sample.length).toBeGreaterThan(0);
    expect(checkContract(sample)).toBeUndefined();
  });
});
