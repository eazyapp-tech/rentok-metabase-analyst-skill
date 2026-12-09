#!/bin/zsh
# Daily refresh of the feature pages: runs every dashboard's full check, one after another (parallel runs time out),
# and writes artifacts/<feature>/snapshot.json only when that dashboard's checks all pass.
# Needs METABASE_USER_EMAIL and METABASE_PASSWORD in the environment. Usage: artifacts/refresh.sh [feature ...]
cd "${0:A:h}/.." || exit 1
for f in ${@:-kyc tasks reviews addons}; do
  [ -f specs/$f/built.json ] || continue
  rm -f artifacts/$f/snapshot.json.new
  SNAPSHOT=artifacts/$f/snapshot.json.new node verify.js specs/$f > artifacts/$f/verify_last.txt 2>&1
  if [ -s artifacts/$f/snapshot.json.new ]; then mv artifacts/$f/snapshot.json.new artifacts/$f/snapshot.json; echo "$f OK $(grep -c '^OK' artifacts/$f/verify_last.txt) checks"
  else echo "$f FAILED, snapshot kept from before: $(grep -E '^(BAD|ERR|FAILED)' artifacts/$f/verify_last.txt | head -5 | cut -c1-160)"; fi
done
