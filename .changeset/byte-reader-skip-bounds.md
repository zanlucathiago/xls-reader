---
"xls-reader": patch
---

Bounds-check `ByteReader.skip()` and reject invalid read lengths, so a corrupt rich-text or phonetic tail on an inline unicode string (sheet names, number formats, formula string results) fails as `XlsError` instead of leaving the cursor past the end of the record.
