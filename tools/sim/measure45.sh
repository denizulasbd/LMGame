#!/bin/bash
# (45.0) Onaylı uzun ölçüm: 2 tohum (42, 101) × 150 gün, ipucusuz otopilot (--spend-hint YOK).
# Kullanım: tools/sim/measure45.sh  (sunucu açık olmalı: python3 tools/serve.py)
set -e
dir="$(dirname "$0")"
out="$dir/out/45"
mkdir -p "$out"
t0=$(date +%s)
run() {
  local seed=$1
  node "$dir/autopilot.mjs" "$seed" 150 --flow --tempo --gen45 --checkpoints 30,60,100,150 \
    --save "$out/s${seed}-g150.save.json" \
    --json "$out/s${seed}-g150.report.json" \
    > "$out/s${seed}-g150.log" 2>&1
}
run 42 &
p42=$!
run 101 &
p101=$!
rc=0
wait $p42 || { echo "s42 hata verdi (çıkış $?)"; rc=1; }
wait $p101 || { echo "s101 hata verdi (çıkış $?)"; rc=1; }
t1=$(date +%s)
echo "bitti ($((t1 - t0)) sn): $out/s{42,101}-g150.*"
exit $rc
