---
title: "Two VMware Tools Problems: Tools Missing, and open-vm-tools Won't Update"
description: Reinstalling VMware Tools when it vanishes from a Windows VM and takes the NIC with it, and fixing open-vm-tools updates blocked by dnf's modulefailsafe on RHEL 8.
date: 2026-12-28
series: vsphere
order: 7
tags: [VMware Tools, open-vm-tools, Windows, RHEL, dnf]
---

## 1. VMware Tools disappears from a Windows VM, and the NIC goes with it

### Symptom

vCenter reports that **VMware Tools is not installed**, and inside the OS the network interface is gone. The vmxnet3 NIC driver ships with VMware Tools, so without Tools the NIC is unusable.

### Fix

1. Make sure the VM has a **virtual CD/DVD drive** (add one if not)
2. In the vSphere Client choose **Guest OS → Install VMware Tools**, which mounts the installer ISO
3. Log in through the console, run `setup64.exe` from the drive, and reboot when done
4. The NIC comes back, but **its IP settings may be lost**: set the IP, DNS and gateway again
5. Check with `ipconfig /all` and a ping

### The install option is greyed out

If **Install VMware Tools** is greyed out, **shut the VM down completely and power it on again** (a guest restart is not enough). That usually brings it back.

> Note the original IP settings before you start. If you lost them, check the VM's notes, the CMDB or DNS records.

## 2. open-vm-tools won't update on RHEL 8

### Symptom

The Linux VM uses open-vm-tools and the repo has a newer version, but `dnf update open-vm-tools` reports nothing to update.

### Cause

On RHEL 8, dnf keeps module "failsafe" data in `/var/lib/dnf/modulefailsafe`. If module metadata cannot be loaded properly, dnf falls back to that stale copy, which pins the installable versions to an old range.

### Fix

```bash
# Move the failsafe data aside (it is only cached data; installed packages are unaffected)
sudo mv /var/lib/dnf/modulefailsafe /var/lib/dnf/modulefailsafe.bak
sudo dnf clean all

# Query and update again
dnf list --showduplicates open-vm-tools
sudo dnf update open-vm-tools
```

Then check the service:

```bash
systemctl status vmtoolsd
vmware-toolbox-cmd -v
```
