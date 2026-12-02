#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
docker exec -i centinela-postgres psql -U centinela -d centinela360 < "$SCRIPT_DIR/clean_and_seed.sql"
echo "Base de datos reiniciada correctamente."
