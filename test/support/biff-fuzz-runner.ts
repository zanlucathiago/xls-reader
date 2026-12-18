import { readFileSync, readdirSync } from "node:fs";
import { parseWorkbook } from "../../src/biff/parse-workbook";
import { openCompoundFile } from "../../src/cfb/compound-file";
import { XlsError } from "../../src/errors";
import { BiffMutator, splitRecords } from "./biff-mutator";

// Drives BiffMutator over the Workbook streams of the real fixtures and checks
// the parser's contract on every case: it returns a workbook or throws
// XlsError, never another exception, and it finishes quickly.

const FIXTURES = new URL("../fixtures/", import.meta.url);

// A case slower than this is reported as a hang. Honest fixtures parse in
// well under a millisecond; the budget is loose so CI noise can't trip it.
const MAX_CASE_MS = 250;

export interface FuzzFinding {
  readonly caseIndex: number;
  readonly seedFile: string;
  readonly mutations: readonly string[];
  readonly problem: string;
}

export interface FuzzOptions {
  readonly cases: number;
  readonly seed: number;
}

/**
 * The Workbook stream of every readable fixture, keyed by file name.
 *
 * @example loadSeedStreams().get("sample.xls")?.length;
 */
export function loadSeedStreams(): Map<string, Uint8Array> {
  const seeds = new Map<string, Uint8Array>();
  for (const name of readdirSync(FIXTURES).filter((n) => n.endsWith(".xls"))) {
    const bytes = new Uint8Array(readFileSync(new URL(name, FIXTURES)));
    const stream = openCompoundFile(bytes).readStream("Workbook");
    if (stream) seeds.set(name, stream);
  }
  return seeds;
}

/**
 * Runs `cases` mutated streams and returns every contract violation found.
 * The same seed always replays the same cases.
 *
 * @example expect(runBiffFuzz({ cases: 2000, seed: 1 })).toEqual([]);
 */
export function runBiffFuzz(options: FuzzOptions): FuzzFinding[] {
  const seeds = [...loadSeedStreams()].map(([name, s]) => ({ name, records: splitRecords(s) }));
  const mutator = new BiffMutator(options.seed);
  const findings: FuzzFinding[] = [];
  for (let caseIndex = 0; caseIndex < options.cases; caseIndex++) {
    const seed = seeds[caseIndex % seeds.length];
    const donor = seeds[(caseIndex * 7 + 3) % seeds.length];
    if (!seed || !donor) continue;
    const { stream, log } = mutator.mutate(seed.records, donor.records);
    const problem = checkContract(stream);
    if (problem) findings.push({ caseIndex, seedFile: seed.name, mutations: log, problem });
  }
  return findings;
}

/**
 * Parses one stream and describes how it broke the contract, or returns
 * undefined when it behaved.
 *
 * @example checkContract(new Uint8Array(0)); // undefined: an empty workbook
 */
export function checkContract(stream: Uint8Array): string | undefined {
  const started = performance.now();
  try {
    parseWorkbook(stream);
  } catch (error) {
    if (!(error instanceof XlsError)) return `${describe(error)}`;
  }
  const elapsed = performance.now() - started;
  return elapsed > MAX_CASE_MS ? `slow: ${Math.round(elapsed)} ms` : undefined;
}

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.constructor.name}: ${error.message}`;
  return `non-Error thrown: ${String(error)}`;
}
