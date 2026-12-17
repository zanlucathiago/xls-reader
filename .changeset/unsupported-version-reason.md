---
"xls-reader": minor
---

Make `isXls` and `readXls` agree on Excel 5.0/95 files. Both now check the BIFF version in the workbook stream's first record instead of trusting the stream name. An Excel 5.0/95 (BIFF5/BIFF7) or older workbook makes `isXls` return `false` (it used to return `true` for any `Book` stream), and makes `readXls` throw `XlsError` with a new `reason: "unsupported-version"` instead of a garbled read or a misleading `"corrupt"` error. BIFF8 content in a stream named `Book` is still read. If you switch exhaustively over `XlsErrorReason`, add a case for `"unsupported-version"`.
