#!/bin/bash
# (52) Kasaba Yıllığı ölçümü: tohum 101 x 90 ve tohum 7 x 60 (careless), dilekler açık ve kapalı. Aynı anda en çok iki koşu.
# Kullanım: tools/sim/measure52.sh <etiket> [ad deseni]   (sunucu açık olmalı)   Özet: node tools/sim/summary52.mjs <etiket>
tag=${1:?etiket}
want=${2:-.}
dir="$(cd "$(dirname "$0")" && pwd)"
out="$dir/out/52"
mkdir -p "$out"
export dir out tag
one() { read -r name seed days rest <<< "$1"; node "$dir/autopilot.mjs" "$seed" "$days" --stock51 --verbose $rest --json "$out/$tag-$name.json" --save "$out/$tag-$name-save.json" > "$out/$tag-$name.log" 2>&1; echo "$tag-$name bitti ($?)"; }
export -f one
printf '%s\n' \
  "s101on 101 90" \
  "s101off 101 90 --no-wishes" \
  "s7on 7 60 --profile careless" \
  "s7off 7 60 --profile careless --no-wishes" | grep -E "$want" | xargs -P 2 -d '\n' -I{} bash -c 'one "$1"' _ {}
