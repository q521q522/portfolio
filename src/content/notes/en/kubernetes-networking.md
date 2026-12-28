---
title: "Kubernetes Networking: From docker0 to Services"
description: Container networking step by step — veth pairs and Linux bridges, how a CNI plugin is installed, how a Pod gets its network, and the difference between ClusterIP, NodePort and LoadBalancer.
date: 2025-04-23
series: k8s
order: 2
tags: [Kubernetes, Networking, CNI, Flannel, Service]
---

Kubernetes networking looks complicated, but it is built in layers. Start with Docker on a single host and work up to Services.

## Layer 1: container networking on one host

![Docker bridge networking](/portfolio/images/notes/k8s-docker-bridge.svg)

- Each container has its own network namespace; inside, the interface is `eth0`.
- `eth0` is one end of a **veth pair**; the other end (`vethXXXX`) is plugged into a **Linux bridge** on the host. Think of a veth pair as a virtual patch cable.
- Docker's default bridge is `docker0` on `172.17.x.x`, gateway `172.17.x.1`. Each user-defined network gets its own `br-xxxx` bridge.
- Outbound traffic is **NATed (MASQUERADE)** by iptables and leaves through the host's physical NIC.

```bash
ip addr show docker0
bridge link                 # which veths are on which bridge
iptables -t nat -S | grep MASQUERADE
```

## Layer 2: the CNI plugin

In Kubernetes, Pod networking is handled by a **CNI plugin**. With Flannel, installation goes like this:

1. `kubectl apply -f kube-flannel.yml` creates a **DaemonSet** — one Flannel Pod per node.
2. The Flannel Pod's init container mounts the host's `/opt/cni/bin/`.
3. It copies the `flannel` binary to `/opt/cni/bin/flannel` on every node.
4. From then on, the kubelet calls this plugin to set up networking for each new Pod.

## Layer 3: how a Pod gets its network

1. Once the apiserver schedules a Pod onto a node, that node's kubelet is notified.
2. **Step 1**: the kubelet asks the container runtime to create the container — **with no network yet**.
3. **Step 2**: the kubelet calls the CNI plugin, which creates a veth pair, attaches it to the node's `cni0` bridge and assigns an IP.
4. Each node gets a slice of the Pod range, e.g. Node A `10.244.1.x`, Node B `10.244.2.x`. The CNI (VXLAN for Flannel) carries traffic between nodes.

> It is almost the same structure as Docker — the bridge becomes `cni0`, IPs are planned by the CNI, and nodes can reach each other.

## Layer 4: Services

Pods get recreated and their IPs change, so you need a stable entry point: a Service.

![The three Service types](/portfolio/images/notes/k8s-service-types.svg)

| Type | How it works | Reachable from |
|---|---|---|
| **ClusterIP** | A virtual IP (e.g. within `10.96.x.x`). **No interface owns it** — kube-proxy writes iptables / IPVS rules on every node that forward it to backend Pods | Inside the cluster |
| **NodePort** | On top of ClusterIP, **every node** opens the same port (30000–32767 by default); any node IP plus that port reaches the ClusterIP | Anywhere that can reach the nodes |
| **LoadBalancer** | Adds an external load balancer in front of the NodePorts with a single VIP | External networks |

On vSphere with Tanzu, the `LoadBalancer` VIP comes from NSX ALB (AVI) — which is why an expired AVI certificate leaves LoadBalancers in Pending.

## Troubleshooting map

| Symptom | Look at |
|---|---|
| Container can't reach outside | Layer 1: NAT, routes, proxy |
| Pod stuck in `ContainerCreating` with network events | Layers 2–3: is the CNI healthy, is the binary in `/opt/cni/bin` |
| Pods talk to each other, but not via the Service name | Layer 4: selector, Endpoints, kube-proxy |
| LoadBalancer unreachable from outside | Layer 4: external LB and VIP status |
