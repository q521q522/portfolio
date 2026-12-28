---
title: "RHEL Boots into Emergency Mode: Resetting the Root Password and Fixing Mounts"
description: When boot stops in emergency mode, get a shell from GRUB to reset the root password, then track down fstab and LVM mount problems.
date: 2026-12-28
series: linux
order: 5
tags: [RHEL, Linux, GRUB, Boot, Troubleshooting]
---

A boot that drops straight into **emergency mode** usually means a mount in `/etc/fstab` failed: a disk was removed, a UUID changed, or LVM has a problem. You have to log in to investigate, and if nobody knows the root password, you reset it from GRUB first.

## 1. You know the root password

Enter it at the emergency-mode prompt and skip to step 3.

## 2. You don't: get a shell from GRUB

1. Reboot, stop at the GRUB menu, select the kernel and press **`e`** to edit
2. On the line that starts with `linux`:
   - change `ro` to `rw` (mount read-write)
   - delete `rhgb quiet` (show boot messages)
   - append `init=/bin/bash` (or `rd.break`, which RHEL recommends)
3. Press **Ctrl + X** to boot

`init=/bin/bash` drops you into a shell on the real root. With `rd.break` you stop in the initramfs and need to chroot first:

```bash
mount -o remount,rw /sysroot
chroot /sysroot
```

### Reset the root password

```bash
passwd root

# On SELinux systems, relabel, or you will not be able to log in after reboot
touch /.autorelabel

exit      # leave the chroot (rd.break case)
reboot -f
```

## 3. Find the mount problem

Once logged in, find which mount failed:

```bash
journalctl -xb | grep -i -E "mount|fstab|timed out"
df -h
lsblk -f
```

### A path is not mounted (for example /data)

```bash
mount -a     # remount from fstab; errors point to the failing line
```

Typical causes:

- **The disk or UUID changed**: compare `lsblk -f` / `blkid` with fstab and fix the UUID
- **The disk is no longer needed**: comment out its fstab line
- **A non-critical mount**: add `nofail` so a failure never blocks boot

```text
/dev/mapper/vg01-data01  /data  xfs  defaults,nofail  0 0
```

### Disk or LVM problems

```bash
fdisk -l      # are all disks still there?
pvs; vgs; lvs
vgchange -ay  # activate all VGs
```

> **Be careful with automated disk-initialisation scripts.** If a script creates the LV and runs `mkfs`, comment out the `mkfs` before running it again, or make the script check for an existing filesystem first (with `blkid`, for example). Otherwise it will format your data.

## 4. After the fix

```bash
systemctl daemon-reload
mount -a && reboot
```

Once it boots normally, check that every service and mount is back.
