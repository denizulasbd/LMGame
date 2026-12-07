#!/bin/bash
# (44.0) Akan Para ölçüm seti: 42 ve 101 x 60 gün, 42 / 7 / 101 x 30 gün, acemi 42 x 30 gün (üçer koşu paralel) + --spend-hint ile 42 / 101 x 60.
# Kullanım: tools/sim/measure44.sh <etiket> ; çıktı: tools/sim/out/44/<etiket>-<ad>.{log,json}
# Sunucu açık olmalı (python3 tools/serve.py). Özet için: node tools/sim/summary44.mjs <etiket>
tag=${1:-run}
dir="$(dirname "$0")"
out="$dir/out/44"
mkdir -p "$out"
run() { # ad tohum gün [ek bayraklar]
  local name=$1 seed=$2 days=$3; shift 3
  node "$dir/autopilot.mjs" "$seed" "$days" --flow --verbose "$@" --json "$out/$tag-$name.json" > "$out/$tag-$name.log" 2>&1
}
run s42x60 42 60 & run s7x60 7 60 & run s101x60 101 60 &
wait
run s42x30 42 30 & run s7x30 7 30 & run s101x30 101 30 &
wait
run novice42 42 30 --profile novice &
wait
# (44) ipucuna uyan oyuncu: Harika beklemeden lüks mal / Altın Fermanı alır (varsayılan otopilot yalnızca Harika'dan sonra harcar)
run hint42x60 42 60 --spend-hint & run hint101x60 101 60 --spend-hint &
wait
echo "bitti: $out/$tag-*"
