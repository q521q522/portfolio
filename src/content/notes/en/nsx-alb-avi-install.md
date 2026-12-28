---
title: "Installing NSX ALB (AVI): Load Balancing Before Tanzu"
description: Controller cluster, Default-Cloud, VIP network, IPAM/DNS profiles, certificates and licensing — in the order that lets the Supervisor get its VIP.
date: 2026-12-28
series: tanzu
order: 2
tags: [NSX ALB, AVI, Tanzu, Load Balancer]
---

When vSphere with Tanzu uses NSX ALB (formerly AVI), **AVI must be fully configured before you enable the Supervisor**. The Supervisor API VIP and every TKC `LoadBalancer` Service are allocated from it. The steps below are in order.

## Plan the addresses first

Changing these later is painful:

| Item | Example | Notes |
|---|---|---|
| Controllers × 3 | `192.0.2.21`–`192.0.2.23` | Management network, clustered |
| Controller cluster VIP | `192.0.2.20` | Use this for login and integrations from now on |
| Service Engine mgmt pool | `192.0.2.30`–`192.0.2.39` | Static IP pool on Default-Cloud |
| VIP network | `198.51.100.0/24` | Handed out to the Supervisor and LoadBalancer Services |

> Keep test and production VIP ranges separate so they never compete for addresses.

## Steps

| # | Task | Where | Key points |
|---|---|---|---|
| 1 | Deploy controller VMs | vCenter (OVA) | Hostname, IP and gateway for each of the three |
| 2 | Set the admin password | First login | A strong password per your password policy — **never in your notes** |
| 3 | Initial setup | First-login wizard | Backup passphrase, DNS resolvers, SMTP sender and mail server |
| 4 | Configure Default-Cloud | Infrastructure › Clouds | Management subnet, gateway, static IP pool for Service Engines |
| 5 | Configure the VIP network | Infrastructure › Cloud Resources › Networks | Subnet prefix and IP range on the matching port group |
| 6 | Service Engine Group | Infrastructure › Cloud Resources › Service Engine Group | Review only — SEs are created when Tanzu is enabled |
| 7 | IPAM / DNS profiles | Templates › Profiles › IPAM/DNS Profiles | Create both and attach them to Default-Cloud |
| 8 | Replace the controller certificate | Administration › System Settings | Replace the default with one whose SAN includes the cluster VIP (and FQDN); vCenter validates it |
| 9 | Form the cluster | Administration › Controller › Nodes | Add the other two controllers and set the cluster VIP |
| 10 | License | Administration › Licensing | Apply the licensed tier |

## Post-install checks

- All three controllers are **Active** on the Nodes page, and the cluster VIP is reachable.
- Default-Cloud is green and the IPAM/DNS profiles are attached.
- After enabling the Supervisor, confirm Service Engines were deployed and the virtual services are green.

## Common problems

- **TKC LoadBalancer stuck in Pending** with `VirtualMachineService IP not found`: check whether the AVI certificate has expired. Even with no warning in the UI, replacing the certificate can fix it. Details in *Debug Log: Rebuilding a Tanzu Environment*.
- **All virtual services red**: usually AVI's vCenter or network settings no longer match reality — see phase two of the same post.
