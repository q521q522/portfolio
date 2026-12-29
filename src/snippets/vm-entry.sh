#!/usr/bin/env bash
# Entry script (simplified rewrite). Jenkins passes the environment and the action;
# the remaining ticket fields go to the inventory generator for that action.
set -euo pipefail

env_name="$1"; action="$2"; shift 2

case "$env_name" in
  test)   ENV_DIR="envs/test"   ;;
  prod-a) ENV_DIR="envs/prod-a" ;;
  *) echo "unknown environment: $env_name" >&2; exit 1 ;;
esac

case "$action" in
  "Snapshot Create") playbook="snapshot_create.yml"; gen="gen_snapshot.sh"  ;;
  "Snapshot Delete") playbook="snapshot_delete.yml"; gen="gen_vmlist.sh"    ;;
  "VM Powered-On"|"VM Powered-Off"|"VM Restarted")
                     playbook="power_state.yml";     gen="gen_power.sh"     ;;
  "VM Creation")     playbook="vm_provision.yml";    gen="gen_provision.sh" ;;
  *) echo "unknown action: $action" >&2; exit 1 ;;
esac

# Each Jenkins build has its own workspace, so runs never share an inventory.
inventory="$WORKSPACE/inventory.json"
bash "actions/$gen" "$inventory" "$action" "$@"

# Stop before touching anything if a piece is missing.
for f in "$ENV_DIR/$playbook" "$inventory" "$ENV_DIR/vars/vault.yml"; do
  [[ -f "$f" ]] || { echo "missing: $f" >&2; exit 2; }
done

# VAULT_PASS_FILE is injected by Jenkins withCredentials, never stored in the repo.
ansible-playbook "$ENV_DIR/$playbook" -i "$inventory" \
  --vault-password-file "$VAULT_PASS_FILE"
