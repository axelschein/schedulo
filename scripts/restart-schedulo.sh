#!/usr/bin/env bash
set -euo pipefail
echo "Stop the running Schedulo development terminals first (Ctrl+C)."
exec bash "$(dirname "$0")/start-schedulo.sh"
