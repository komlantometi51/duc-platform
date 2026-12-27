#!/usr/bin/env bash
# bash tests/charge/lancer.sh NOM GENS RAMPE PALIER [VARIABLE=valeur…] : lance k6 et relève l'occupation du processeur.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p resultats; chmod 777 resultats
NOM=$1 GENS=$2 RAMPE=$3 PALIER=$4; shift 4; ARGS=(); for x in "$@"; do ARGS+=(-e "$x"); done
( while true; do read -r _ u n s i w _ < /proc/stat; sleep 5; read -r _ u2 n2 s2 i2 w2 _ < /proc/stat; o=$((u2+n2+s2-u-n-s)); t=$((o+i2-i+w2-w)); echo "$((100*o/t))"; done > "resultats/$NOM.cpu" ) & M=$!
trap 'kill $M 2>/dev/null' EXIT
( sleep $((RAMPE + PALIER / 2)); top -b -d 5 -n 2 -c -w 200 | awk '/^top/{n++} n==2' | sed -n 7,22p | awk '{print $9, $12, $13, $14, $15}' > "resultats/$NOM.top" ) &
docker run --rm --name duc_charge_k6 --network host -v "$PWD:/essai" grafana/k6 run --quiet --no-usage-report -e NOM="$NOM" -e GENS="$GENS" -e RAMPE="$RAMPE" -e PALIER="$PALIER" "${ARGS[@]}" /essai/essai.js 2>&1 | tail -40 || true
echo "Processeur (toutes les 5 s, %) : $(tr '\n' ' ' < "resultats/$NOM.cpu")"; cat "resultats/$NOM.top" 2>/dev/null || true
