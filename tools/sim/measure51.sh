#!/bin/bash
# (51) Kararın Bedeli ölçümü: tohum 7 x 45 (üç yönetim), 101 x 75 (profilsiz), 42 x 45 (iyi ve zorba). Aynı anda en çok iki koşu.
# Kullanım: tools/sim/measure51.sh <etiket> [ad deseni]   (sunucu açık olmalı; LMGAME_URL ile başka bir kopya ölçülebilir)
# Çıktı: tools/sim/out/51/<etiket>-<ad>.{log,json}; özet: node tools/sim/summary51.mjs <etiket> [...]
tag=${1:?etiket}
want=${2:-.}
dir="$(cd "$(dirname "$0")" && pwd)"
out="$dir/out/51"
mkdir -p "$out"
export dir out tag
one() { read -r name seed days rest <<< "$1"; node "$dir/autopilot.mjs" "$seed" "$days" --flow --stock51 --verbose $rest --json "$out/$tag-$name.json" > "$out/$tag-$name.log" 2>&1; echo "$tag-$name bitti ($?)"; }
export -f one
printf '%s\n' \
  "s101 101 75" \
  "s7ben 7 45 --profile benevolent" \
  "s7car 7 45 --profile careless" \
  "s7tyr 7 45 --profile tyrant" \
  "s42ben 42 45 --profile benevolent" \
  "s42tyr 42 45 --profile tyrant" | grep -E "$want" | xargs -P 2 -d '\n' -I{} bash -c 'one "$1"' _ {}
