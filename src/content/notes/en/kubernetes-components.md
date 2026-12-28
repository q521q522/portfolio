---
title: Kubernetes Components and Where Their Config Lives
description: What runs on the control plane and on worker nodes, who talks to whom, and where the config files you reach for during troubleshooting and audits live.
date: 2026-12-28
series: k8s
order: 1
tags: [Kubernetes, Architecture, kubelet, etcd]
---

The most common troubleshooting question is "where do I change this?". Mapping components to files first makes both debugging and CIS audits much faster.

![Kubernetes components and config files](/portfolio/images/notes/k8s-components.svg)

## Control plane

| Component | Responsibility |
|---|---|
| **kube-apiserver** | The single entry point. kubectl, kubelet and controllers all talk only to it (port 6443 by default) |
| **etcd** | Cluster state database; only the apiserver reads and writes it directly |
| **kube-scheduler** | Decides which node a new Pod goes to |
| **kube-controller-manager** | Runs the controllers that drive actual state towards desired state, e.g. keeping a Deployment's replica count |
| **cloud-controller-manager** | Integrates with the underlying platform — load balancers, node lifecycle; on Tanzu, vSphere |

In kubeadm-style clusters most of these run as **static pods** defined by YAML in `/etc/kubernetes/manifests/`. The kubelet watches that directory and restarts a component whenever its file changes.

## Worker node

| Component | Responsibility |
|---|---|
| **kubelet** | The node agent, run as a systemd service. Reports status to the apiserver and creates Pods as instructed |
| **kube-proxy** | Writes iptables / IPVS rules from Service definitions so traffic reaches Pods |
| **Container runtime (CRI)** | Actually runs containers, e.g. containerd |

## Key files

| Path | Contents |
|---|---|
| `~/.kube/config` | kubeconfig used by kubectl |
| `/etc/kubernetes/manifests/` | Static pod definitions for apiserver, controller-manager, scheduler, etcd |
| `/etc/kubernetes/pki/` | Cluster certificates and keys |
| `/etc/kubernetes/admin.conf` | Admin kubeconfig — the most powerful credential |
| `/etc/kubernetes/scheduler.conf`, `controller-manager.conf` | kubeconfigs those components use to reach the apiserver |
| `/etc/kubernetes/kubelet.conf` | kubeconfig the kubelet uses to reach the apiserver |
| `/var/lib/kubelet/config.yaml` | kubelet configuration |

> The **permissions and ownership** of these files are exactly what the CIS Benchmark checks — see *Routine Kubernetes Configuration Audits with the CIS Benchmark*.

## Where to start when debugging

```bash
# control-plane components (static pods)
kubectl get pods -n kube-system
crictl ps | grep kube-apiserver          # when the apiserver is down and kubectl doesn't work

# kubelet (systemd)
systemctl status kubelet
journalctl -u kubelet -f
```
