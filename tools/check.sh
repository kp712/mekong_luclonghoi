#!/bin/sh
# Quiet gate: pyflakes + test_build print only failures and one summary line. `tools/check.sh ui` also runs ui_check.
cd "$(dirname "$0")/.." || exit 1
fail=0
out=$(python3 -m pyflakes pipeline 2>&1) || { echo "$out"; echo "FAIL pyflakes"; fail=1; }
out=$(python3 pipeline/test_build.py 2>&1) || { echo "$out" | tail -40; echo "FAIL test_build"; fail=1; }
if [ "$1" = ui ]; then
  out=$(node tools/ui_check.js 2>&1) || { echo "$out" | grep -v '^ok ' | tail -40; echo "FAIL ui_check"; fail=1; }
fi
[ $fail = 0 ] && echo "ok: pyflakes, tests${1:+, $1}"
exit $fail
