---
title: Routine Kubernetes Configuration Audits with the CIS Benchmark
description: Splitting the CIS Kubernetes Benchmark into a cluster-level and a node-level script that decide PASS / FAIL automatically and write CSV reports for periodic audits.
date: 2026-12-28
series: k8s
order: 4
tags: [Kubernetes, CIS Benchmark, Security, Audit, Bash]
---

For periodic configuration reviews, the commonly used CIS Kubernetes Benchmark items can be turned into two Bash scripts, one cluster-level and one node-level: run them, collect the CSVs, and the results serve as audit evidence and can be compared with the previous run.

## How the two levels split the work

| Level | Runs on | CIS sections | Method |
|---|---|---|---|
| Cluster level | A jump host with kubectl access | 5: Policies | Queries RBAC, ServiceAccounts and NetworkPolicies with `kubectl` |
| Node level | Every control-plane / worker node (root) | 1, 2, 3.2, 4 | File permissions and owners, component flags, kubelet config |

The node-level script can detect whether it runs on a control plane or a worker and only check the relevant items.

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


Results go to the screen and to a CSV named with the cluster or host and a timestamp, filed by audit date.

## Implementation notes

- **One result function**: every item goes through the same function that writes "ID, description, state, detail", so screen and CSV share one format that is easy to consolidate and diff.
- **Compare permissions as octal**: for "no wider than 600", treat the value from `stat -c %a` and the limit as octal numbers rather than comparing strings.
- **Read flags from the running process**: parse the real arguments of kube-apiserver, etcd and kubelet from `ps` — it reflects reality better than config files. kubelet settings may be on the command line or in `/var/lib/kubelet/config.yaml`, so check both.
- **Missing files are N/A**: a worker has no control-plane config files; that is expected, not a FAIL.

> Community tools such as kube-bench already exist — run one first, then add your own custom checks on top.

## Practical advice

- **A FAIL doesn't always mean change it.** Flags on Tanzu-managed components are set by the platform; record an exception instead.
- Keep every CSV and diff against the last run — **items that changed** deserve the most attention.
- `INFO` items need a human review and sign-off, e.g. custom roles with bind / escalate.
