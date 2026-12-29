#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
echo "Starting Snowbound Valley on http://localhost:8080 ..."
echo "For mobile on the same Wi-Fi, open http://<YOUR-PC-IP>:8080"
cd "$DIR/dist"
if command -v python3 >/dev/null 2>&1; then
  (sleep 1 && (open "http://localhost:8080" 2>/dev/null || xdg-open "http://localhost:8080" 2>/dev/null || true)) &
  exec python3 -m http.server 8080 --bind 0.0.0.0
elif command -v npx >/dev/null 2>&1; then
  exec npx serve -l 8080
else
  echo "Please install Python 3 or Node.js to run the local server."
  exit 1
fi
