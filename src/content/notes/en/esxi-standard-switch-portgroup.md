---
title: Creating a vSwitch, Port Groups and a vMotion VMkernel on ESXi
description: "When adding a host to a cluster, copy an existing host's networking: standard switch, port groups, NIC teaming and a VMkernel adapter for vMotion."
date: 2026-12-28
series: vsphere
order: 3
tags: [ESXi, vSwitch, Networking, vMotion]
---

A new host's networking must **match the existing hosts**. Otherwise vMotion fails, or VMs lose connectivity after migration. This is the procedure with standard switches.

## Prerequisites

- The **VMkernel IPs** for the new host (management and vMotion, depending on your design)
- An **existing host to use as a reference**: note its vSwitch, port group names, VLAN IDs and teaming settings

Port group names must match **exactly**, including case, for vMotion to treat them as the same network.

## 1. Standard switch and first port group

Location: **Host → Configure → Networking → Virtual switches**

1. **ADD NETWORKING**
2. **Virtual Machine Port Group for a Standard Switch**
3. **New standard switch**
4. Assign the physical NICs (vmnic)
5. Enter the first port group's name and VLAN ID, as on the reference host
6. **FINISH**

## 2. The other port groups

1. **ADD NETWORKING → Virtual Machine Port Group for a Standard Switch**
2. **Select an existing standard switch** and pick the new vSwitch
3. Enter the name and VLAN ID from the reference host
4. Repeat until all port groups exist

## 3. Teaming and failover

If the reference host has specific teaming settings, copy them:

1. On the vSwitch, **EDIT → Teaming and failover**
2. Set **Load balancing** as on the reference host, for example *Route based on IP hash*

> **Route based on IP hash** requires a **static EtherChannel / LAG** on the physical switch. Without it you will lose packets, so agree the change with the network team first.

## 4. VMkernel adapter for vMotion

1. **ADD NETWORKING → VMkernel Network Adapter**
2. Choose the vSwitch
3. Enable the services, for example **vMotion** and **Provisioning** (and Management, depending on your design)
4. Enter the IP and subnet mask
5. Finish

## Verify

```bash
# List VMkernel interfaces in the ESXi Shell
esxcli network ip interface ipv4 get

# Ping another host's vMotion IP through a specific VMkernel interface
vmkping -I vmk1 <peer-vmotion-ip>
```

Finally, vMotion a test VM to the new host and check its network.

## With many hosts

Manual setup does not scale and invites mistakes. Consider:

- A **Distributed Switch (VDS)**, managed centrally in vCenter
- **Host Profiles**, captured from the reference host and applied to new ones
- PowerCLI's `New-VirtualSwitch` and `New-VirtualPortGroup` for batch creation
