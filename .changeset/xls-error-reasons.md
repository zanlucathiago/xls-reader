---
"xls-reader": minor
---

Add `isXls(bytes)`, a cheap check that never throws for bad input: it reads only the OLE2 header and directory to see whether an Excel workbook stream is there, so you can reject an upload before parsing. `XlsError` now carries a stable `reason` (`"not-ole2"`, `"not-xls"`, `"corrupt"` or `"invalid-option"`) so callers can branch without matching message text. Messages are unchanged.
