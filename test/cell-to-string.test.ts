import { describe, expect, it } from "vitest";
import { cellToString, type DateTextFormat } from "../src/cell-to-string";
import { XlsError } from "../src/errors";
import { CellError } from "../src/types";

const midnight = new Date(Date.UTC(2024, 3, 2));
const morning = new Date(Date.UTC(2024, 3, 2, 9, 30, 15, 250));

describe("cellToString", () => {
  it("renders a blank cell as an empty string", () => {
    expect(cellToString(null)).toBe("");
  });

  it("renders a CellError as its code, not as an object", () => {
    expect(cellToString(new CellError("#N/A"))).toBe("#N/A");
  });

  it("keeps false, 0 and text verbatim", () => {
    expect([false, 0, 1.5, "Ada"].map((cell) => cellToString(cell))).toEqual([
      "false",
      "0",
      "1.5",
      "Ada",
    ]);
  });

  it("renders a Date as full ISO-8601 by default", () => {
    expect(cellToString(midnight)).toBe("2024-04-02T00:00:00.000Z");
  });

  it("renders a midnight Date as a bare day in compact format", () => {
    expect(cellToString(midnight, { dateFormat: "compact" })).toBe("2024-04-02");
  });

  it("keeps the time but drops milliseconds in compact format", () => {
    expect(cellToString(morning, { dateFormat: "compact" })).toBe("2024-04-02T09:30:15Z");
  });

  it("rejects an unknown dateFormat with the offending value", () => {
    const bogus = "locale" as DateTextFormat;
    expect(() => cellToString(midnight, { dateFormat: bogus })).toThrow(XlsError);
    expect(() => cellToString(midnight, { dateFormat: bogus })).toThrow(/"locale"/);
  });
});
