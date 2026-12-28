---
title: Removing a Third-Party VIB from an ESXi Host
description: Old third-party VIBs often block an upgrade. How to list, dry-run and remove a VIB with esxcli.
date: 2026-12-28
series: vsphere
order: 2
tags: [ESXi, esxcli, VIB, Upgrade]
---

A VIB (vSphere Installation Bundle) is ESXi's package format, used for vendor drivers and management agents. During an ESXi upgrade, **an old third-party VIB is a common reason the compatibility check fails**, and you have to remove it first.

## Before you start

- Power off the host's VMs or vMotion them to another host
- Put the host in **maintenance mode**
- If the removal needs a reboot and the host is in an HA cluster, make sure HA will not misread the reboot
- Enable the ESXi Shell or SSH

## Steps

```bash
# 1. List installed VIBs and find the one to remove
esxcli software vib list

# 2. Show its details (vendor, version, dependencies)
esxcli software vib get -n <vib-name>

# 3. Dry-run: see what would be removed and whether a reboot is needed
esxcli software vib remove --dry-run -n <vib-name>

# 4. Remove it
esxcli software vib remove -n <vib-name>

# 5. Check again
esxcli software vib list | grep <vib-name>
```

Then:

1. Reboot if the dry run showed `Reboot Required: true`
2. Exit maintenance mode
3. Move the VMs back or power them on

## Naming a VIB

`-n` accepts any of these formats. Add the vendor or version when names clash:

- `name`
- `name:version`
- `vendor:name`
- `vendor:name:version`

## Tips

- **Always dry-run first.** It shows whether dependent VIBs would be removed too.
- After removing a vendor's management agent, hardware health data (fans, temperatures) may disappear until you install the new version after the upgrade.
- In a cluster, **do one host at a time** so the others have enough capacity for the VMs.
