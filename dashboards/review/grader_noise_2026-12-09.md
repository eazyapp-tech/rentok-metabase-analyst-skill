# Is the fresh-eyes grader steady? (9 Dec 2026)

Three reads of the same KYC dashboard (266), nothing changed between them, same screenshots, same prompt (review/srijan_pass.sh, Codex gpt-5.6-sol).

| Read | Cards read |
|---|---|
| A | 19 of 29 |
| B | 14 of 29 |
| C | 21 of 29 |

9 of 29 cards changed verdict between reads: 00, 03, 08, 09, 11, 17, 23, 28, 40. A move of 3 or more means the grader is noisy, so from now on each card is scored by a majority of 3 reads (review/majority.sh) and scores are reported as a range. Earlier single-read scores (Reviews 24 then 21, Tasks 14, KYC 19) carry about this much noise and should not be read as changes.

Files: review/srijan_266_noiseA.md, noiseB.md, noiseC.md.
