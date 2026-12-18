---
"xls-reader": minor
---

Require Node 20 or newer (`engines.node` is now `>=20`, was `>=18`). Node 18 reached end of life in April 2025, and nothing tested it any more. CI now runs the test suite and a smoke test of the published build on Node 20, 22 and 24. The code itself didn't change, and npm only warns about `engines` unless `engine-strict` is set.
