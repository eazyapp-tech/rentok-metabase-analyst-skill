"""One table per dashboard: each card's verdict in every fresh-eyes pass, for the morning summary.
Usage: python3 review/ledger.py 263 265 266 267 > review/fresh_eyes_ledger.md
Reads review/srijan_<id>_pass1.md (first pass) and review/srijan_<id>.md (latest), and shots/<id>/index.json for titles."""
import json, re, sys
from pathlib import Path
D = Path(__file__).parent
def verdicts(p):
    out = {}
    if not p.exists(): return out
    for line in p.read_text().splitlines():
        m = re.match(r"\s*(\d+\.png)\s*\|(.*)", line)
        if not m: continue
        v = "MISREAD" if "MISREAD" in line else ("UNCLEAR" if "UNCLEAR" in line else "READ")  # the reader sometimes ends a READ line without the bar
        why = line.split(v, 1)[1].lstrip(": ").strip() if v != "READ" else ""
        out[m.group(1)] = (v, why)
    return out
for did in sys.argv[1:]:
    idx = {x["file"]: x["first_line"] for x in json.loads((D / f"shots/{did}/index.json").read_text())}
    a, b = verdicts(D / f"srijan_{did}_pass1.md"), verdicts(D / f"srijan_{did}.md")
    files = sorted(set(a) | set(b))
    print(f"\n## Dashboard {did}: read {sum(v[0]=='READ' for v in b.values())} of {len(b)} on the latest pass" + (f" (first pass {sum(v[0]=='READ' for v in a.values())} of {len(a)})" if a else "") + "\n")
    print("| Card | First pass | Latest pass | Why it failed (latest) |\n|---|---|---|---|")
    for f in files:
        print(f"| {f} {idx.get(f, '')[:60]} | {a.get(f, ('-',))[0]} | {b.get(f, ('-',))[0]} | {b.get(f, ('', ''))[1][:220].replace('|', '/')} |")
