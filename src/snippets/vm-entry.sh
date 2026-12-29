#!/usr/bin/env bash
# Entry script (illustrative): the environment picks a folder, the action picks a playbook.
set -euo pipefail
env_name="$1"; action="$2"
[[ -d "envs/$env_name" ]] || { echo "unknown environment: $env_name" >&2; exit 1; }

case "$action" in
  "VM Creation")                                   playbook="vm_provision.yml" ;;
  "Snapshot Create"|"Snapshot Delete")             playbook="snapshot.yml"     ;;
  "VM Powered-On"|"VM Powered-Off"|"VM Restarted") playbook="power_state.yml"  ;;
  "VM Info")                                       playbook="vm_info.yml"      ;;
  *) echo "unknown action: $action" >&2; exit 1 ;;
esac

# The vault password file comes from Jenkins Credentials, never from the repo.
ansible-playbook "envs/$env_name/$playbook" \
  -i "$WORKSPACE/inventory.json" --vault-password-file "$VAULT_PASS_FILE"
