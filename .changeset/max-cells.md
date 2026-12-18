---
"xls-reader": minor
---

Add a `maxCells` option to `readXls` and `readFirstSheet`. Every sheet comes back as a dense grid, so one cell far down and to the right can legitimately cost up to 65536 × 256 cells (~137 MB) for a single sheet. `maxCells` caps the total grid size across all sheets (rows × columns, blank padding included). Over the limit, reading throws `XlsError` with a new `reason: "too-large"` before allocating any grid. There's no limit by default, so nothing changes unless you pass it. If you switch exhaustively over `XlsErrorReason`, add a case for `"too-large"`.
