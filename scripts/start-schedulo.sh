#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f .env ]]; then
  echo "Run npm run demo:setup first."
  exit 1
fi
npm run dev:api & api_pid=$!
npm run dev:web & web_pid=$!
cleanup() {
  kill "$api_pid" "$web_pid" 2>/dev/null || true
  wait "$api_pid" "$web_pid" 2>/dev/null || true
}
trap cleanup EXIT
wait -n "$api_pid" "$web_pid"
