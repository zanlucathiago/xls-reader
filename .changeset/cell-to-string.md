---
"xls-reader": minor
---

Export `cellToString(cell, { dateFormat })`, the per-cell text rendering that `sheetToCsv` already used, so importers that build their own rows don't have to reimplement it. `dateFormat: "compact"` writes a midnight date as `2024-04-02` and drops milliseconds otherwise; `sheetToCsv` accepts the same option. The default (`"iso"`) keeps today's output.
