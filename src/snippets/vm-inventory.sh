#!/usr/bin/env bash
# gen_snapshot.sh (simplified rewrite): build this run's inventory from ticket fields.
# usage: gen_snapshot.sh <out> <action> "<vm1, vm2, ...>" <snapshot_name> <description> <true|false>
set -euo pipefail
out="$1"; vms="$3"; snap="$4"; desc="$5"; mem="$6"

# jq treats every field as data, so quotes or colons in a ticket cannot break the file.
# --argjson also rejects anything that is not true/false for the memory flag.
jq -n --arg vms "$vms" --arg snap "$snap" --arg desc "$desc" --argjson mem "$mem" '
  { vmlist: { hosts: (
      $vms | split(",") | map(gsub("^\\s+|\\s+$"; "")) | map(select(length > 0))
      | map({ (.): { snapshot_name: $snap, description: $desc, memory_dump: $mem } })
      | add ) } }' > "$out"
