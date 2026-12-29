#!/usr/bin/env bash
# Installs Fly.io's command-line tool if it's missing, then signs you in.
set -euo pipefail
[ -t 0 ] && trap 'read -rp "Press Enter to close. "' EXIT # keeps the window open after a double-click

find_fly() {
  local at
  for at in "$(command -v fly || true)" "$(command -v flyctl || true)" "$HOME/.fly/bin/fly.exe" "$HOME/.fly/bin/flyctl.exe" "$HOME/.fly/bin/fly" "$HOME/.fly/bin/flyctl"; do
    if [ -n "$at" ] && [ -x "$at" ]; then echo "$at"; return; fi
  done
}

FLY="$(find_fly)"
if [ -z "$FLY" ]; then
  echo "Installing Fly.io's tool..."
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*)
      SHELL_APP="$(command -v pwsh || command -v powershell)"
      "$SHELL_APP" -NoProfile -ExecutionPolicy Bypass -Command "iwr https://fly.io/install.ps1 -useb | iex" ;;
    *) curl -fsSL https://fly.io/install.sh | sh ;;
  esac
  FLY="$(find_fly)"
fi
[ -n "$FLY" ] || { echo "The install didn't work. Copy the message above and show it to Claude."; exit 1; }

"$FLY" version
if ! "$FLY" auth whoami >/dev/null 2>&1; then
  echo "Opening your browser. Approve the sign-in there, then come back here."
  "$FLY" auth login
fi
echo "Signed in as $("$FLY" auth whoami). You're done. Tell Claude you've signed in."
