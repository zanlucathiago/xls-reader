---
"xls-reader": minor
---

`readFirstSheet(bytes, { visibleOnly: true })` returns the first sheet a user would see in Excel, skipping hidden and very-hidden sheets (often lookup tabs placed first). Without the option it still returns the first sheet, hidden or not.
