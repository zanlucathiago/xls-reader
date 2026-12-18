// Structure-aware mutations of a BIFF8 Workbook stream for fuzzing the record
// layer. Random bytes rarely get past the first record header, so each mutation
// works on whole records: it changes a body field, a header length or type, or
// adds, drops, reorders or truncates records. Every choice comes from a seeded
// PRNG, so a failing case is reproduced from its seed and case index alone.

// Record types the reader decodes or acts on, so a retype lands on a code path.
const INTERESTING_TYPES = [
  0x0809, 0x000a, 0x0085, 0x0022, 0x041e, 0x00e0, 0x00fc, 0x003c, 0x00fd, 0x0204, 0x00d6, 0x0203,
  0x027e, 0x00bd, 0x0201, 0x00be, 0x0205, 0x0006, 0x0207, 0x002f,
];

// Values that sit on bounds: zero, one, sign bits, and the u16 maximum.
const INTERESTING_U16 = [0, 1, 2, 0x00ff, 0x0100, 0x7fff, 0x8000, 0xfffe, 0xffff];

const MAX_RECORD_BODY = 8224;

export interface StreamRecord {
  type: number;
  body: Uint8Array;
}

type Mutation = (records: StreamRecord[], donor: readonly StreamRecord[]) => string;

export class BiffMutator {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  /**
   * Applies 1-4 random mutations to a copy of `records` and returns the new
   * stream plus a log of what was done, for reproducing a finding.
   *
   * @example
   *   const { stream, log } = new BiffMutator(7).mutate(splitRecords(seed), donorRecords);
   */
  mutate(
    records: readonly StreamRecord[],
    donor: readonly StreamRecord[],
  ): { stream: Uint8Array; log: string[] } {
    const copy = records.map((r) => ({ type: r.type, body: r.body.slice() }));
    const count = 1 + this.below(4);
    const log = Array.from({ length: count }, () => this.pick(this.mutations())(copy, donor));
    const stream = joinRecords(copy);
    return { stream: this.maybeTruncate(stream, log), log };
  }

  private mutations(): Mutation[] {
    return [
      (r) => this.flipBodyBytes(r),
      (r) => this.setBodyU16(r),
      (r) => this.retype(r),
      (r) => this.resizeBody(r),
      (r) => this.duplicate(r),
      (r) => this.remove(r),
      (r, d) => this.spliceFromDonor(r, d),
    ];
  }

  private flipBodyBytes(records: StreamRecord[]): string {
    const at = this.below(records.length);
    const body = records[at]?.body;
    if (!body || body.length === 0) return "flip:none";
    const flips = 1 + this.below(4);
    for (let i = 0; i < flips; i++) body[this.below(body.length)] = this.below(256);
    return `flip:${at}x${flips}`;
  }

  private setBodyU16(records: StreamRecord[]): string {
    const at = this.below(records.length);
    const body = records[at]?.body;
    if (!body || body.length < 2) return "u16:none";
    const offset = this.below(body.length - 1);
    const value = this.pick(INTERESTING_U16);
    body[offset] = value & 0xff;
    body[offset + 1] = value >>> 8;
    return `u16:${at}@${offset}=${value}`;
  }

  private retype(records: StreamRecord[]): string {
    const at = this.below(records.length);
    const record = records[at];
    if (!record) return "retype:none";
    record.type = this.pick(INTERESTING_TYPES);
    return `retype:${at}=${record.type.toString(16)}`;
  }

  // Grows or shrinks a body, so the header length no longer matches the
  // fields a decoder expects inside it.
  private resizeBody(records: StreamRecord[]): string {
    const at = this.below(records.length);
    const record = records[at];
    if (!record) return "resize:none";
    const size = this.pick([0, 1, 2, 3, 7, record.body.length - 1, record.body.length + 5]);
    const body = new Uint8Array(Math.max(0, Math.min(size, MAX_RECORD_BODY)));
    body.set(record.body.subarray(0, body.length));
    record.body = body;
    return `resize:${at}=${body.length}`;
  }

  private duplicate(records: StreamRecord[]): string {
    const from = this.below(records.length);
    const record = records[from];
    if (!record) return "dup:none";
    const to = this.below(records.length + 1);
    records.splice(to, 0, { type: record.type, body: record.body.slice() });
    return `dup:${from}->${to}`;
  }

  private remove(records: StreamRecord[]): string {
    if (records.length < 2) return "remove:none";
    const at = this.below(records.length);
    records.splice(at, 1);
    return `remove:${at}`;
  }

  private spliceFromDonor(records: StreamRecord[], donor: readonly StreamRecord[]): string {
    const from = this.below(donor.length);
    const record = donor[from];
    if (!record) return "splice:none";
    const to = this.below(records.length + 1);
    records.splice(to, 0, { type: record.type, body: record.body.slice() });
    return `splice:${from}->${to}`;
  }

  private maybeTruncate(stream: Uint8Array, log: string[]): Uint8Array {
    if (this.below(8) !== 0) return stream;
    const length = this.below(stream.length + 1);
    log.push(`truncate:${length}`);
    return stream.subarray(0, length);
  }

  private pick<T>(items: readonly T[]): T {
    const item = items[this.below(items.length)];
    if (item === undefined) throw new Error(`pick from an empty list of ${items.length}`);
    return item;
  }

  // xorshift32: tiny, fast and fully determined by the seed.
  private below(limit: number): number {
    this.state ^= this.state << 13;
    this.state ^= this.state >>> 17;
    this.state ^= this.state << 5;
    return (this.state >>> 0) % Math.max(1, limit);
  }
}

/**
 * Splits a BIFF stream into records (type + body copy), stopping at the first
 * incomplete header or body.
 *
 * @example splitRecords(workbookStream).length; // number of records
 */
export function splitRecords(stream: Uint8Array): StreamRecord[] {
  const records: StreamRecord[] = [];
  for (let at = 0; at + 4 <= stream.length;) {
    const type = (stream[at] ?? 0) | ((stream[at + 1] ?? 0) << 8);
    const length = (stream[at + 2] ?? 0) | ((stream[at + 3] ?? 0) << 8);
    if (at + 4 + length > stream.length) break;
    records.push({ type, body: stream.slice(at + 4, at + 4 + length) });
    at += 4 + length;
  }
  return records;
}

function joinRecords(records: readonly StreamRecord[]): Uint8Array {
  const total = records.reduce((n, r) => n + 4 + r.body.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const record of records) {
    out.set(
      [record.type & 0xff, record.type >>> 8, record.body.length & 0xff, record.body.length >>> 8],
      at,
    );
    out.set(record.body, at + 4);
    at += 4 + record.body.length;
  }
  return out;
}
