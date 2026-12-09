#!/usr/bin/env python3
# Turns an old and a new page file into small find-and-replace edits for db_str_replace,
# so a republish sends only what changed. Works on characters; each old text is grown until it is unique
# in the file as it stands when that edit is applied. Usage: python3 edits.py old new -> JSON list of {"old","new"}
import sys, json, difflib
old, new = open(sys.argv[1]).read(), open(sys.argv[2]).read()
ops = [o for o in difflib.SequenceMatcher(None, old, new, autojunk=False).get_opcodes() if o[0] != 'equal']
groups = []  # merge changes closer than 40 characters
for o in ops:
    if groups and o[1] - groups[-1][2] < 40: groups[-1] = ('replace', groups[-1][1], o[2], groups[-1][3], o[4])
    else: groups.append(o)
edits, s, shift = [], old, 0
for _, i1, i2, j1, j2 in groups:
    a, b = i1 + shift, i2 + shift  # position in s
    lo, hi = a, b
    while not (hi > lo and s.count(s[lo:hi]) == 1):
        lo, hi = max(0, lo - 8), min(len(s), hi + 8)
    o_txt = s[lo:hi]; n_txt = s[lo:a] + new[j1:j2] + s[b:hi]
    edits.append({"old": o_txt, "new": n_txt}); s = s[:lo] + n_txt + s[hi:]; shift += (j2 - j1) - (i2 - i1)
assert s == new
print(json.dumps(edits))
