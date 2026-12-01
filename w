#!/usr/bin/env bash
# ./w — AEGIS launcher.
#   ./w -dictionary     mistake dictionary (words without a definition)
#   ./w -net            the mistake network
#   ./w add <word>      ./w dictionary    ./w net    ./w conversation    ./w help
#   ./w                 interactive shell
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ $# -eq 0 ]; then exec node "$DIR/bin/aegis.js"; fi
case "$1" in
  -*) exec node "$DIR/bin/aegis.js" w "$@" ;;
  *)  exec node "$DIR/bin/aegis.js" "$@" ;;
esac
