#!/usr/bin/env bash
# Puts Ramblesmith on its Fly.io Sprite: the pages, the ears and the night shift. Safe to run again. Orders already there are kept.
# ./deploy.sh [sprite]          copy, test, then switch everything on
# ./deploy.sh [sprite] --check  copy and test only
set -euo pipefail
export MSYS_NO_PATHCONV=1 # stops Git Bash rewriting the Sprite's paths
cd "$(dirname "$0")"

SPRITE="ramblesmith"; CHECK=""
for arg in "$@"; do if [ "$arg" = "--check" ]; then CHECK=yes; else SPRITE="$arg"; fi; done
FLY="$(command -v fly || command -v flyctl || true)"
[ -n "$FLY" ] || for at in "$HOME/.fly/bin/flyctl.exe" "$HOME/.fly/bin/flyctl"; do [ -x "$at" ] && FLY="$at" && break; done
[ -n "$FLY" ] || { echo "Run ./setup-fly.sh first."; exit 1; }
APP=/home/sprite/app DATA=/home/sprite/data

echo "Packing the site..."
[ -d node_modules/rolldown ] || npm install --no-fund --no-audit
npm run --silent build
echo "Copying to $SPRITE..."
tar -czf - --exclude=web/film deploy.sh build.js dist package.json forge server web shelf samples test | "$FLY" sprites exec -s "$SPRITE" --stdin -- sh -c "rm -rf $APP.new && mkdir -p $APP.new $DATA && tar -xzf - -C $APP.new"
echo "Testing it there..."
"$FLY" sprites exec -s "$SPRITE" --dir "$APP.new" -- sh -c 'npm test > test.log 2>&1; ok=$?; grep -E "(pass|fail) [0-9]+$" test.log; [ $ok = 0 ] || tail -40 test.log; exit $ok'
[ -z "$CHECK" ] || { echo "It works there. Nothing was switched on."; exit 0; }

# A connector's address looks like http://sprite.internal/v1/gateway/<kind>/<id>
CONNECTED="$("$FLY" sprites connectors list -s "$SPRITE" --json)"
address() { printf '%s' "$CONNECTED" | grep -oE "http://sprite\.internal/v1/gateway/$1/[A-Za-z0-9_-]+" | head -1 || true; }
GEMINI="$(address gemini)" DEEPGRAM="$(address deepgram)" OPENROUTER="$(address openrouter)"
for kind in gemini deepgram; do
  [ -n "$(address $kind)" ] || { if printf '%s' "$CONNECTED" | grep -q "\"provider\": *\"$kind\"" && printf '%s' "$CONNECTED" | grep -q "denies all sprites"; then echo "$kind has a key, but this Sprite isn't allowed to use it. Open it at https://fly.io/dashboard/anshul-956/sprites/connectors and set its name prefix to $SPRITE."; else echo "Not connected yet: $kind. Paste its key here, then run this again:"; echo "  https://fly.io/dashboard/anshul-956/sprites/connectors/new?type=$kind&sprite=$SPRITE"; fi; MISSING=yes; }
done
[ -z "${MISSING:-}" ] || exit 1

# Our own keys go along as a backup, for when a connector fails. They land in a file only the Sprite's user can read, outside the site's folder, and never in GitHub.
KEYS=/home/sprite/keys.env
# This one is ours alone: it opens the desk, where a story can be taken off the shelf. The whole link lands in keys/desk_link.txt.
[ -s keys/desk_key.txt ] || { mkdir -p keys; node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))" > keys/desk_key.txt; }
{ for pair in GEMINI_KEY:google_key DEEPGRAM_KEY:deepgram_key DESK_KEY:desk_key; do file="keys/${pair#*:}.txt"; [ -s "$file" ] && printf '%s=%s\n' "${pair%%:*}" "$(tr -d '\r\n' < "$file")"; done; } | "$FLY" sprites exec -s "$SPRITE" --stdin -- sh -c "umask 077; cat > $KEYS"
echo "Keys are in place."

echo "Switching over..."
# A waiting flock retains its working directory. Stop it before moving the app.
if "$FLY" sprites services status -s "$SPRITE" web-standby >/dev/null 2>&1; then
  "$FLY" sprites services stop -s "$SPRITE" web-standby
fi
"$FLY" sprites exec -s "$SPRITE" -- sh -c "rm -rf $APP.old; [ ! -d $APP ] || mv $APP $APP.old; mv $APP.new $APP"
# Only one process can serve orders. The other waits until the owner exits.
register_web() {
  "$FLY" sprites services register -s "$SPRITE" "$@" --restart always --state running --cwd "$APP" -e HOST=0.0.0.0 -e PORT=8080 -e SHIFT=off -e "WEB_DIR=$APP/dist" -e "DATA_DIR=$DATA" -e "KEYS_FILE=$KEYS" -e "DEEPGRAM_URL=$DEEPGRAM" -- flock -F /home/sprite/web.lock node server/server.js
  "$FLY" sprites services restart -s "$SPRITE" "$1"
}
register_web http --port 8080
register_web web-standby
# Every half hour he looks at the order book. With nothing due he goes straight back to sleep.
"$FLY" sprites automations create -s "$SPRITE" night-shift --cron '7,37 * * * *' --timeout 3h --after sleep_if_woken --exec -- env "DATA_DIR=$DATA" "KEYS_FILE=$KEYS" "GEMINI_URL=$GEMINI" "OPENROUTER_URL=$OPENROUTER" node "$APP/server/shift.js"
echo "Done. Only people signed in to your Fly.io account can open it until you make it public:"
"$FLY" sprites info -s "$SPRITE" | grep -E 'URL|Auth'
SITE="$("$FLY" sprites info -s "$SPRITE" | grep -oE 'https://[^ ]+\.sprites\.app' | head -1)"
printf '%s/desk#%s\n' "$SITE" "$(tr -d '\r\n' < keys/desk_key.txt)" > keys/desk_link.txt
echo "Your desk, for taking stories off the shelf: open the link in keys/desk_link.txt"
