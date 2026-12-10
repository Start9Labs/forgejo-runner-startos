#!/bin/bash
set -uo pipefail
: "${INCUS_ACTIVE_SLOTS:?}" "${INCUS_PREPARATION_ACTIVE:?}"
source /usr/local/libexec/runner-incus-records.sh
STATUS=/run/incus-cleanup.status

retired_records() {
  local record slot
  for record in /workers/*/instance; do
    [ -f "$record" ] || continue
    slot=$(basename "$(dirname "$record")")
    if [[ "$slot" =~ ^[0-9]+$ ]] && ((slot >= INCUS_ACTIVE_SLOTS)); then printf '%s\n' "$record"; fi
  done
  if [ "$INCUS_PREPARATION_ACTIVE" != true ] && [ -f /preparation/instance ]; then printf '%s\n' /preparation/instance; fi
}

record_status() {
  printf '%s %s %s\n' "$$" "$1" "$2" > "$STATUS.tmp"
  mv "$STATUS.tmp" "$STATUS"
}

case "${1:-}" in
  list) retired_records ;;
  serve)
    state=pending
    while true; do
      mapfile -t records < <(retired_records)
      if [ "${#records[@]}" -eq 0 ]; then
        record_status done 0
        while true; do sleep 3600; done
      fi
      record_status "$state" "${#records[@]}"
      for record in "${records[@]}"; do incus_dispose_record "$record" || true; done
      state=retrying
      sleep 30
    done
    ;;
  *) echo 'Usage: incus-cleanup.sh list|serve' >&2; exit 2 ;;
esac
