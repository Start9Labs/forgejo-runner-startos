#!/bin/bash
INCUS_REMOTE=runner

incus_instances() {
  timeout 60 env INCUS_CONF="/incus/$1" incus --project "$2" list "$INCUS_REMOTE:" --format json </dev/null
}

# Succeeds only when the server confirms the instance is gone; bounded so a stuck stop cannot pin its caller.
incus_delete() {
  local name=$1 connection=$2 project=$3 instances
  if timeout 120 env INCUS_CONF="/incus/$connection" incus --project "$project" delete --force "$INCUS_REMOTE:$name" </dev/null; then
    return 0
  fi
  instances=$(incus_instances "$connection" "$project") || return 1
  jq -e --arg name "$name" 'type == "array" and all(.[]; .name != $name)' <<< "$instances" >/dev/null
}

# Deletes the instance an `/vm/instance`-format record names, removing the record only once deletion is confirmed.
incus_dispose_record() {
  local record=$1 name connection project
  [ -f "$record" ] || return 0
  name=$(jq -er .name "$record") || return 1
  connection=$(jq -er .connectionId "$record") || return 1
  project=$(jq -er .project "$record") || return 1
  if ! incus_delete "$name" "$connection" "$project"; then
    echo "Could not delete Incus instance $name" >&2
    return 1
  fi
  rm -f "$record"
}
