---
"xls-reader": minor
---

`sheetToObjects` gains two opt-in options. `skipBlankRows: true` drops rows whose cells are all `null` or whitespace-only text. `duplicateHeaders: "suffix"` keeps every column when a header repeats, renaming the repeats `Id_2`, `Id_3`, … instead of letting the rightmost column overwrite the others. Defaults are unchanged.
