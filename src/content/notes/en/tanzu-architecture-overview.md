---
title: "vSphere with Tanzu at a Glance: Supervisor, AVI, Harbor and TKC"
description: Know who manages whom before you build. vCenter enables the Supervisor, NSX ALB provides load balancing, Harbor stores images, and the Supervisor provisions each TKC.
date: 2026-12-28
series: tanzu
order: 1
tags: [vSphere, Tanzu, Kubernetes, NSX ALB, Harbor]
---

This series collects my notes from building and rebuilding vSphere with Tanzu on an air-gapped enterprise network. Understanding how the pieces fit together first makes it much easier to know where to look when something breaks.

![vSphere with Tanzu overview](/portfolio/images/notes/tanzu-overview.svg)

## The four main pieces

| Component | Role | When you deal with it |
|---|---|---|
| **Supervisor** | The Kubernetes control plane created when Workload Management is enabled on a vSphere cluster (3 control-plane VMs). It manages vSphere Namespaces and creates TKCs | Enabling Tanzu, creating namespaces, deploying TKCs |
| **NSX ALB (AVI)** | Load balancing. The Controller manages; Service Engines carry traffic. The Supervisor API and every TKC `LoadBalancer` Service get their VIP from here | Set up before enabling Tanzu; VIP problems, expired certificates |
| **Harbor** | Private registry — the image source when the network cannot reach public registries | Pulling images, certificate trust |
| **TKC** | Tanzu Kubernetes Cluster — the cluster applications actually run on, created by the Supervisor via Cluster API | Day-to-day deployment and operations |

> You don't create Service Engines by hand. AVI deploys them automatically when Tanzu is enabled in vCenter.

## How a TKC is born

1. Create a **vSphere Namespace** under Workload Management: storage policy, resource limits, allowed VM classes and permissions.
2. From a jump host, `kubectl-vsphere login` to the Supervisor and switch to that namespace's context.
3. Apply a `Cluster` YAML. The Supervisor creates control-plane and worker VMs (about 20 minutes).
4. For nodes to pull from Harbor, the Harbor CA must already be in the YAML.
5. Application `LoadBalancer` Services receive a VIP from AVI.

## Network requirements that are easy to miss

Every one of these blocked me at some point before it was opened:

| Direction | Port | Symptom if closed |
|---|---|---|
| ESXi hosts ↔ Supervisor control plane | 6443 | Enablement stuck on `context deadline exceeded` |
| vCenter → Supervisor control plane | 5000 | Supervisor Services (tkg, velero) fail to install |
| TKC nodes → Harbor | 443 | Image pulls time out |

## Reading order

1. **Overview** (this post)
2. Installing NSX ALB (AVI)
3. Creating a TKC: from namespace to YAML
4. Logging in to the Supervisor and TKC nodes
5. Six Supervisor install errors and their fixes
6. Debug log: rebuilding a Tanzu environment

If you are troubleshooting, jump straight to posts 5 and 6. For a first build, read them in order.
