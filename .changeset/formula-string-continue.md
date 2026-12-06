---
"xls-reader": patch
---

Read long formula string results that spill into `CONTINUE` records. A cached formula result longer than one BIFF record (about 8,200 characters, e.g. `=REPT("a";10000)`) is split across a `STRING` record and one or more `CONTINUE` records; reading such a workbook used to throw `XlsError: Unexpected end of data`. Both 8-bit and 16-bit characters are handled, including a switch between them at a record boundary.
