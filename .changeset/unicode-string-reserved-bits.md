---
"xls-reader": patch
---

Ignore the reserved flag bits on sheet names and inline LABEL, FORMAT and formula STRING values, as [MS-XLS] requires. They used to be read as rich-text/phonetic markers, which consumed the first character bytes as a run count and garbled the string or threw an `XlsError`. Shared strings (SST) are unchanged.
