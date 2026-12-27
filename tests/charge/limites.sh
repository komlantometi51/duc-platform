#!/usr/bin/env bash
# Base LOCALE seulement : lève les limites qui gênent un essai lancé depuis une seule machine.
#   bash tests/charge/limites.sh lever       connexions et temps réel comme si chacun avait sa propre adresse, formule Pro
#   bash tests/charge/limites.sh remettre    réglages d'origine
# En ligne, ces limites existent : elles sont décrites dans docs/RAPPORT-CHARGE.md.
set -euo pipefail
AUTH=supabase_auth_duc-platform; ESSAI=duc_charge_auth
base() { docker exec supabase_db_duc-platform psql -U supabase_admin -d postgres -qc "$1"; }
case "${1:-}" in
  lever)
    F=$(mktemp); trap 'rm -f "$F"' EXIT
    docker inspect $AUTH --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -vE '^$|^GOTRUE_RATE_LIMIT_(OTP|TOKEN_REFRESH|VERIFY)=' > "$F"
    printf 'GOTRUE_RATE_LIMIT_OTP=9000000\nGOTRUE_RATE_LIMIT_TOKEN_REFRESH=9000000\nGOTRUE_RATE_LIMIT_VERIFY=9000000\n' >> "$F"
    IMAGE=$(docker inspect $AUTH --format '{{.Config.Image}}'); RESEAU=$(docker inspect $AUTH --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}{{end}}')
    docker stop -t 2 $AUTH > /dev/null
    docker run -d --name $ESSAI --env-file "$F" --network "$RESEAU" --network-alias auth --network-alias $AUTH "$IMAGE" auth > /dev/null
    # Le service remet ses limites d'origine (200 connexions) à chaque démarrage : les nouvelles se posent après.
    docker restart -t 2 supabase_realtime_duc-platform > /dev/null; sleep 15
    base "update _realtime.tenants set max_concurrent_users = 10000, max_events_per_second = 2500, max_joins_per_second = 2500, max_channels_per_client = 100" ;;
  remettre)
    docker rm -f $ESSAI > /dev/null 2>&1 || true; docker start $AUTH > /dev/null
    docker restart -t 2 supabase_realtime_duc-platform > /dev/null ;;
  *) echo "lever ou remettre"; exit 1 ;;
esac
echo fait
