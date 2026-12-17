---
"xls-reader": patch
---

Reject crafted workbooks that would allocate far more memory than their size justifies. Two sheets pointing at the same substream are now a "corrupt" `XlsError`, and the dense grids of all sheets together are capped at one full BIFF8 sheet plus 16 cells per byte of the Workbook stream, checked before any grid is allocated. Previously a few-KB file could ask for ~137 MB per sheet and exhaust the heap.
