#!/bin/zsh
# Fresh-eyes pass (PLAYBOOK step 3b): Codex, acting as the CEO, reads each card's screenshot with no spec.
# Usage: zsh review/srijan_pass.sh 263 [265 ...]  -> review/srijan_<id>.md
# Needs review/shots/<id>/ from review/fresh_eyes.py. Skips one-line headings (cards 120px tall or less). Sends 12 images per call.
cd "${0:A:h}"
for did in "$@"; do
  files=(); names=()
  for f in shots/$did/*.png; do
    h=$(/opt/anaconda3/bin/python3 -c "from PIL import Image;print(Image.open('$f').size[1])")
    (( h > 120 )) || continue
    first=$(python3 -c "import json;d={x['file']:x['first_line'] for x in json.load(open('shots/$did/index.json'))};print(d.get('${f:t}',''))")
    files+=("$f"); names+=("${f:t}: $first")
  done
  : > srijan_$did.md
  for (( i=1; i<=${#files}; i+=12 )); do
    batch=("${files[@]:$((i-1)):12}"); bnames=("${names[@]:$((i-1)):12}")
    imgs=(); for f in $batch; do imgs+=(-i "$f"); done
    prompt="You are Srijan, CEO of RentOk, a property management app for PG and rental owners in India. You have never seen this dashboard or its spec. Below are screenshots of some of its cards, in page order, one image per card:
$(printf '%s\n' "${bnames[@]}")
For EACH image write one line: file name | what it tells you, in one sentence | what you would do about it, in one sentence | READ if you could explain it without help, or MISREAD or UNCLEAR with the exact reason (a label you could not decode, a number with no unit, an order that looked random, a total that did not add up, two cards saying the same thing, a word you did not know, a chart you could not follow).
Be strict: a card that needs someone to explain it fails. No preamble. One line per image."
    codex exec -m gpt-5.6-sol -s read-only --skip-git-repo-check -o /tmp/srijan_last_$$.txt "$prompt" "${imgs[@]}" < /dev/null > /dev/null 2>&1
    cat /tmp/srijan_last_$$.txt >> srijan_$did.md; echo >> srijan_$did.md
  done
  echo "$did ${#files} cards -> review/srijan_$did.md"
done
