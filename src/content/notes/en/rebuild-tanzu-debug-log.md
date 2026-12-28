---
title: "Debug Log: Rebuilding a Tanzu Environment"
description: A chain of problems from one environment rebuild — a broken storage policy, AVI unable to find a port group, a Harbor certificate without IP SANs, and an expired AVI certificate leaving LoadBalancers pending.
date: 2025-11-26
series: tanzu
order: 6
tags: [Tanzu, NSX ALB, Harbor, Troubleshooting, x509]
---

My debug log from rebuilding a Tanzu environment. Problems surfaced one after another, so it is organized chronologically in three phases. **Read this before the next rebuild.**

## Phase 1: the Supervisor won't deploy

**Symptom**: after the rebuild, Supervisor deployment never completed.

**Cause**: the datastores had changed, and the LUN the storage policy pointed at (via tags) no longer existed. The Supervisor places its control plane according to the storage policy, and the TKC YAML names a `storageClass`, so a broken policy breaks both.

**Fix**: reconfigure the storage policy so its tags match the correct datastore, then enable again.

> Before a rebuild, confirm the storage policy resolves to a datastore and the compatible-storage list isn't empty.

## Phase 2: the jump host can't reach Tanzu

**Symptom**: the Supervisor was up, but logging in from the jump host gave `No Route to Host`. In AVI, every virtual service was red.

**First lead**: check that AVI's vCenter binding and network settings match the current environment. Rebinding didn't help, so I **rebuilt AVI**.

**New error after rebuilding AVI**:

```text
Invalid Configuration for Device 0
```

**Actual cause**: when AVI deploys a Service Engine it attaches a NIC to the workload network's port group. If AVI cannot find the configured port group on vCenter, NIC configuration fails.

**Fix**:

1. On the vCenter distributed switch, create a port group with **the same VLAN ID**.
2. In AVI, point the workload network at the new port group.
3. Reference KB: Error "Invalid Configuration for Device 0" on NSX-ALB (Avi).

**Side note**: Service Engines are created automatically when Tanzu deploys. I deleted all the old SEs and they came back on their own — I haven't confirmed why yet.

## Phase 3: Harbor images won't pull

**Symptom**: TKC login worked, but images never pulled:

```text
failed to verify certificate: x509: cannot validate certificate for <harbor-ip>
because it doesn't contain any IP SANs
```

This was really two problems stacked together.

### Problem A: the TKC couldn't resolve Harbor's FQDN

Harbor was normally accessed by FQDN, but the TKC nodes couldn't resolve it, so I switched to the IP.

### Problem B: the certificate listed only the FQDN

With access by IP, the certificate's SAN had no IP entry and validation failed.

### Fix

1. **Reissue the certificate with both FQDN and IP in the SAN** and place it where Harbor expects it.
2. Harbor runs on docker-compose, so **restart it through docker-compose** for the new certificate to take effect.
3. Change `hostname` in Harbor's config as well. Harbor builds its pull address from `hostname`; it was the FQDN, so even with a fixed certificate pulls still hit the resolution problem. Setting `hostname` to the IP and reapplying made the default pull address use the IP.

```bash
cd /opt/harbor            # Harbor install directory
vi harbor.yml             # hostname -> IP, point to the new certificate
sudo ./prepare
sudo docker compose down && sudo docker compose up -d
```

> The real fix is making Harbor's FQDN resolvable from the TKC. Until DNS is sorted, IP plus an IP SAN is a workable compromise.

## Aftermath: LoadBalancer stuck in Pending

When redeploying a TKC, its `LoadBalancer` Service stayed Pending:

```text
Error syncing load balancer: failed to ensure load balancer: VirtualMachineService IP not found
```

AVI showed no certificate warnings and Tanzu's settings looked correct, yet **replacing the AVI certificate fixed it**. You can replace it in place; Tanzu updates the related settings itself. Reference: *TKG LoadBalancer service is in a pending state – Expired Avi SSL/TLS certificate* (vMattroman).

## Pre-rebuild checklist

- [ ] Storage policy tags map to an existing datastore
- [ ] AVI is bound to the current vCenter; the workload port group exists with the right VLAN
- [ ] AVI controller certificate expiry date
- [ ] Harbor certificate SAN contains both FQDN and IP
- [ ] TKC nodes can resolve Harbor's FQDN
- [ ] Firewall: 6443 (ESXi ↔ Supervisor), 5000 (vCenter → Supervisor), 443 (TKC → Harbor)
