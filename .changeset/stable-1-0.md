---
"xls-reader": major
---

1.0.0: the API is now stable and follows semver. Nothing changes in code — 1.0.0 is the same API as 0.11.0. If you depend on `^0.7.0` (or any `0.x` range), change it to `^1.0.0`; a `0.x` caret range never picks up later minors, which is why 0.8–0.11 (`cellToString`, `sheetToObjects` options, `readFirstSheet` `visibleOnly`, `isXls` and `XlsError.reason`) didn't reach you automatically.
