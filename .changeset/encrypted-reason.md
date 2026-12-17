---
"xls-reader": minor
---

Add an `"encrypted"` reason to `XlsError`. A password-protected .xls (one with a FILEPASS record) now throws `XlsError` with `reason: "encrypted"` and a message saying so, instead of a misleading `"corrupt"` error from decoding its scrambled records. If you switch exhaustively over `XlsErrorReason`, add a case for it.
