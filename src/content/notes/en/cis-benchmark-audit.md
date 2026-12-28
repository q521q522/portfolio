---
title: Routine Kubernetes Configuration Audits with the CIS Benchmark
description: Splitting the CIS Kubernetes Benchmark into a cluster-level and a node-level script that decide PASS / FAIL automatically and write CSV reports for periodic audits.
date: 2026-11-25
series: k8s
order: 4
tags: [Kubernetes, CIS Benchmark, Security, Audit, Bash]
---

Regulated industries require periodic configuration reviews. I turned the commonly used CIS Kubernetes Benchmark items into two Bash scripts: run them, collect the CSVs, and the results serve as audit evidence and can be compared with the previous run.

## How the two scripts split the work

| Script | Runs on | CIS sections | Method |
|---|---|---|---|
| `k8s_cluster_audit.sh` | A jump host with kubectl access | 5: Policies | Queries RBAC, ServiceAccounts and NetworkPolicies with `kubectl` |
| `k8s_node_audit.sh` | Every control-plane / worker node (root) | 1, 2, 3.2, 4 | File permissions and owners, component flags, kubelet config |

The node script **detects** whether it runs on a control plane or a worker and only checks the relevant items.

## What is checked

| Area | Representative items |
|---|---|
| **1. Control-plane files** | Permissions and owners of manifests, admin.conf, scheduler.conf, PKI files |
| **1. apiserver flags** | `--anonymous-auth=false`, no `--token-auth-file`, authorization-mode not `AlwaysAllow` and includes `Node`, `AlwaysAdmit` disabled, `AlwaysPullImages` enabled |
| **1. Audit logging** | `--audit-log-path` set, `maxage ≥ 30`, `maxbackup ≥ 10`, `maxsize ≥ 100` |
| **1. ServiceAccounts** | `--service-account-lookup=true`, key file and private key file set |
| **2. etcd** | `--peer-client-cert-auth=true`, no `--peer-auto-tls`, etcd CA separate from the apiserver CA |
| **3.2 Audit policy** | `--audit-policy-file` set and the file exists |
| **4. Worker nodes** | kubelet file permissions and owners, kubelet `anonymous-auth=false`, authorization-mode not `AlwaysAllow`, eventRecordQPS |
| **5. Policies** | Default ServiceAccount token automount disabled, no custom bindings to `system:masters`, impersonate / bind / escalate restricted, CNI supports NetworkPolicy, every user namespace has a NetworkPolicy |

## Output

Each item gets one of four states:

| State | Meaning |
|---|---|
| `PASS` | Compliant |
| `FAIL` | Not compliant — fix it or document an exception |
| `INFO` | Needs human judgement, e.g. roles with high-risk verbs listed for review |
| `N/A` | The file doesn't exist on this node role |

Results go to the screen and a CSV named with the cluster or host and a timestamp, e.g. `k8s_node_audit_<hostname>_<yyyymmdd_hhmmss>.csv`, filed by audit date.

## Key techniques

**One result function** writes screen and CSV in a fixed format, which keeps consolidation easy.

```bash
record_result() {
  local id="$1" desc="$2" status="$3" detail="$4"
  printf "[%-6s] %-8s | %-45s | %s\n" "$status" "$id" "$desc" "$detail"
  echo "\"$id\",\"$desc\",\"$status\",\"$detail\"" >> "$REPORT_FILE"
}
```

**Compare permissions as octal numbers** — "no wider than 600" means comparing actual and maximum as octal.

```bash
check_perm() {
  local id="$1" desc="$2" file="$3" max_perm="$4"
  [[ -e "$file" ]] || { record_result "$id" "$desc" "N/A" "file not found: $file"; return; }
  local actual; actual=$(stat -c %a "$file")
  if (( 8#$actual <= 8#$max_perm )); then
    record_result "$id" "$desc" "PASS" "$file is $actual (required <= $max_perm)"
  else
    record_result "$id" "$desc" "FAIL" "$file is $actual (required <= $max_perm)"
  fi
}
```

**Read flags from the running process** — parse the real arguments from `ps`. kubelet settings may be on the command line or in `config.yaml`, so check both.

```bash
get_proc_arg() {   # usage: get_proc_arg "$APISERVER_CMD" "--anonymous-auth"
  echo "$1" | grep -oE -- "$2=[^ ]+" | cut -d'=' -f2- | head -n 1
}
APISERVER_CMD=$(ps -ef | grep '[k]ube-apiserver' || true)
```

> `grep '[k]ube-apiserver'` keeps grep from matching its own process.

## Running them

```bash
# cluster level: on the jump host, logged in to the target TKC
bash k8s_cluster_audit.sh

# node level: on each node (see "Three Ways to Log In")
sudo bash k8s_node_audit.sh
```

## Practical advice

- **A FAIL doesn't always mean change it.** Flags on Tanzu-managed components are set by the platform; record an exception instead.
- Keep every CSV and diff against the last run — **items that changed** deserve the most attention.
- `INFO` items need a human review and sign-off, e.g. custom roles with bind / escalate.
