#!/bin/bash
# (44 son ayar) Onaylı ölçüm seti: 42 / 7 / 101 x 60 gün, --spend-hint 42 x 60, acemi 42 x 30. Kullanım: tools/sim/measure44-final.sh <etiket>
# Çıktı: tools/sim/out/44/<etiket>-<ad>.{log,json}; özet: node tools/sim/summary44.mjs <etiket> (sunucu açık olmalı: python3 tools/serve.py)
tag=${1:-final}
dir="$(dirname "$0")"
out="$dir/out/44"
mkdir -p "$out"
run() { local name=$1 seed=$2 days=$3; shift 3; node "$dir/autopilot.mjs" "$seed" "$days" --flow --verbose "$@" --json "$out/$tag-$name.json" > "$out/$tag-$name.log" 2>&1; }
run s42x60 42 60 & run s7x60 7 60 & run s101x60 101 60 &
wait
run hint42x60 42 60 --spend-hint & run novice42 42 30 --profile novice &
wait
echo "bitti: $out/$tag-*"
