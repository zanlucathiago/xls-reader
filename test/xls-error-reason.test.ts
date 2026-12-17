import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isXls, readXls, sheetToObjects, XlsError, type XlsErrorReason } from "../src/index";

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));

const sample = fixture("sample.xls");
const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

// sample.xls with its "Workbook" directory name (UTF-16LE) renamed, so it stays a
// valid OLE2 container that simply holds no Excel stream — like a .doc would.
function withoutWorkbookStream(bytes: Uint8Array): Uint8Array {
  const copy = bytes.slice();
  const name = new Uint8Array([..."Workbook"].flatMap((ch) => [ch.charCodeAt(0), 0]));
  const at = Buffer.from(copy).indexOf(Buffer.from(name));
  if (at < 0) throw new Error("fixture has no 'Workbook' directory entry to rename");
  copy[at] = "X".charCodeAt(0);
  return copy;
}

// sample.xls with the record right after the globals BOF retyped as FILEPASS,
// the marker Excel writes into a password-protected workbook. The container and
// every record header stay valid, as they do in a real encrypted file.
function withFilePassRecord(bytes: Uint8Array): Uint8Array {
  const copy = bytes.slice();
  const globalsBof = Buffer.from([0x09, 0x08, 0x10, 0x00, 0x00, 0x06, 0x05, 0x00]);
  const at = Buffer.from(copy).indexOf(globalsBof);
  if (at < 0) throw new Error("fixture has no BIFF8 globals BOF record to follow");
  copy[at + 20] = 0x2f; // the next record header starts after BOF's 4 + 16 bytes
  copy[at + 21] = 0x00;
  return copy;
}

// sample.xls with its globals BOF `vers` field set to BIFF5/BIFF7 (0x0500), as
// an Excel 5.0/95 file would have. Only the version check reads that field, so
// this isolates it from any decoding difference.
function asBiff5(bytes: Uint8Array): Uint8Array {
  const copy = bytes.slice();
  const globalsBof = Buffer.from([0x09, 0x08, 0x10, 0x00, 0x00, 0x06, 0x05, 0x00]);
  const at = Buffer.from(copy).indexOf(globalsBof);
  if (at < 0) throw new Error("fixture has no BIFF8 globals BOF record to downgrade");
  copy[at + 5] = 0x05; // vers 0x0600 → 0x0500
  return copy;
}

// sample.xls with its "Workbook" stream renamed "Book" (the Excel 5.0/95 name),
// keeping the BIFF8 content: the version, not the name, decides readability.
function renamedToBook(bytes: Uint8Array): Uint8Array {
  const copy = bytes.slice();
  const name = Buffer.from("Workbook\0", "utf16le");
  const at = Buffer.from(copy).indexOf(name);
  if (at < 0) throw new Error("fixture has no 'Workbook' directory entry to rename");
  copy.fill(0, at, at + name.length);
  copy.set(Buffer.from("Book\0", "utf16le"), at);
  copy[at + 64] = 10; // directory entry name length in bytes, incl. the NUL
  copy[at + 65] = 0;
  return copy;
}

// Runs `read` and returns the XlsError's reason; fails if it doesn't throw one.
function reasonOf(read: () => unknown): XlsErrorReason {
  try {
    read();
  } catch (err) {
    if (err instanceof XlsError) return err.reason;
    throw err;
  }
  throw new Error("expected an XlsError, but nothing was thrown");
}

describe("XlsError.reason", () => {
  it("is not-ole2 for input that isn't a compound file", () => {
    expect(reasonOf(() => readXls(new Uint8Array([1, 2, 3, 4])))).toBe("not-ole2");
    const zip = new Uint8Array(1024);
    zip.set([0x50, 0x4b, 0x03, 0x04]); // an .xlsx starts with the ZIP "PK" signature
    expect(reasonOf(() => readXls(zip))).toBe("not-ole2");
  });

  it("is not-xls for an OLE2 file without a Workbook stream", () => {
    expect(reasonOf(() => readXls(withoutWorkbookStream(sample)))).toBe("not-xls");
  });

  it("is corrupt for a damaged OLE2 container", () => {
    const header = new Uint8Array(512);
    header.set(OLE2_MAGIC);
    expect(reasonOf(() => readXls(header))).toBe("corrupt");
    expect(reasonOf(() => readXls(fixture("corrupt-huge-column.xls")))).toBe("corrupt");
  });

  it("is encrypted for a password-protected workbook", () => {
    const encrypted = withFilePassRecord(sample);
    expect(reasonOf(() => readXls(encrypted))).toBe("encrypted");
    expect(() => readXls(encrypted)).toThrow(/password-protected/);
  });

  it("is unsupported-version for an Excel 5.0/95 (BIFF5/BIFF7) workbook", () => {
    const biff5 = asBiff5(sample);
    expect(reasonOf(() => readXls(biff5))).toBe("unsupported-version");
    expect(() => readXls(biff5)).toThrow(/BIFF5\/BIFF7/);
  });

  it("is invalid-option for a bad argument", () => {
    const sheet = { name: "S", visibility: "visible" as const, rows: [["A"]] };
    expect(reasonOf(() => sheetToObjects(sheet, { headerRow: -1 }))).toBe("invalid-option");
  });

  it("defaults to corrupt when constructed without one", () => {
    expect(new XlsError("x").reason).toBe("corrupt");
  });
});

describe("isXls", () => {
  it("accepts a real .xls, as Uint8Array or ArrayBuffer", () => {
    expect(isXls(sample)).toBe(true);
    expect(isXls(sample.slice().buffer)).toBe(true);
  });

  it("rejects non-OLE2 bytes and an OLE2 file with no workbook, without throwing", () => {
    expect(isXls(new Uint8Array([1, 2, 3]))).toBe(false);
    expect(isXls(new Uint8Array(0))).toBe(false);
    expect(isXls(withoutWorkbookStream(sample))).toBe(false);
  });

  // Regression: isXls used to say yes to any "Book" stream, so an Excel 95 file
  // passed the upfront check and then failed in readXls.
  it("agrees with readXls about an older BIFF version", () => {
    expect(isXls(asBiff5(sample))).toBe(false);
  });

  it("accepts BIFF8 content in a stream named Book, as readXls does", () => {
    const book = renamedToBook(sample);
    expect(isXls(book)).toBe(true);
    expect(readXls(book).sheets.length).toBe(readXls(sample).sheets.length);
  });
});
