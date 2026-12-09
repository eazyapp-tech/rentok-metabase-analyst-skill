"""Majority of 3 fresh-eyes reads per card (9 Dec 2026: the same unchanged KYC dashboard scored 19, 14 and 21 of 29 on three reads, 9 cards flipped).
Usage: python3 review/majority.py 263 [265 ...]  reads review/srijan_<id>_run1..3.md, prints each run's score, the majority score, and every card that fails on the majority."""
import re, sys
def read(p):
    v = {}
    for l in open(p):
        m = re.match(r'\s*[`*]*(\d\d\.png)', l)
        if m: v[m.group(1)] = (not re.search(r'MISREAD|UNCLEAR', l), l.strip())
    return v
for did in sys.argv[1:]:
    runs = [read(f'review/srijan_{did}_run{i}.md') for i in (1, 2, 3)]
    keys = sorted(set().union(*runs))
    ok = {k: [r[k][0] for r in runs if k in r] for k in keys}
    maj = [k for k in keys if ok[k].count(True) >= 2]
    print(f'## {did}: runs {", ".join(str(sum(x[0] for x in r.values())) for r in runs)} of {len(keys)}; majority read {len(maj)} of {len(keys)}')
    for k in keys:
        if k not in maj:
            why = next((r[k][1] for r in runs if k in r and not r[k][0]), '')
            print(f'- {k} ({ok[k].count(True)} of 3 read): {why[:260]}')
