#!/bin/zsh
# Three fresh-eyes reads per dashboard, then the majority (review/majority.py). Needs review/shots/<id>/ from review/fresh_eyes.py.
cd "${0:A:h}/.."
for did in "$@"; do for i in 1 2 3; do zsh review/srijan_pass.sh $did && cp review/srijan_$did.md review/srijan_${did}_run$i.md; done; done
python3 review/majority.py "$@"
