#!/usr/bin/env bash
# Inventory generator (illustrative): "web-01, web-02" from the ticket -> one host each.
# jq treats every field as data, so quotes or colons in a ticket cannot break the file.
jq -n --arg vms "$VM_NAMES" --arg snap "$SNAPSHOT_NAME" '
  { vmlist: { hosts: (
      $vms | split(",") | map(gsub("^\\s+|\\s+$"; "")) | map(select(length > 0))
      | map({ (.): { snapshot_name: $snap } }) | add ) } }' > "$WORKSPACE/inventory.json"
