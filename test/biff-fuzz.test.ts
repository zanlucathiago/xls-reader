import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runBiffFuzz } from "./support/biff-fuzz-runner";

// Structure-aware fuzzing of the BIFF record layer (the CFB layer has its own
// suite in robustness.test.ts). CI runs a short, fixed-seed pass; a longer
// campaign runs on a schedule with FUZZ_CASES and FUZZ_SEED set. A finding is
// replayed by rerunning with the same seed.
const CASES = Number(process.env.FUZZ_CASES ?? 3000);
const SEED = Number(process.env.FUZZ_SEED ?? 20261218);

describe("BIFF fuzzing", () => {
  it(`returns a workbook or throws XlsError for ${CASES} mutated streams (seed ${SEED})`, () => {
    const findings = runBiffFuzz({ cases: CASES, seed: SEED });
    if (findings.length > 0 && process.env.FUZZ_REPORT) {
      writeFileSync(process.env.FUZZ_REPORT, JSON.stringify(findings, null, 2));
    }
    expect(findings.slice(0, 5)).toEqual([]);
  }, 600_000);
});
