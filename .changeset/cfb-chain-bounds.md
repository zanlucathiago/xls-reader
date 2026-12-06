---
"xls-reader": patch
---

Security: bound OLE2 sector chains and stream buffers by the size of the input. A crafted `.xls` could describe a sector chain far longer than the file and make the parser allocate about 1000× its size (hundreds of MB from a ~400 KB file), crashing the process. Chains now stop at the last sector present in the file, the FAT is capped the same way, and buffers are allocated at most at their declared size. See GHSA-29jh-wp5p-965w.
