---
title: Growing LVM and the Filesystem Online After Enlarging a VM Disk
description: After enlarging a virtual disk in vCenter or Hyper-V, rescan the disk and grow the partition, PV, LV and XFS filesystem without a reboot.
date: 2026-12-28
series: linux
order: 3
tags: [Linux, RHEL, LVM, XFS, Storage]
---

After you enlarge a virtual disk in vCenter or Hyper-V, Linux does not use the new space on its own. You have to grow every layer:

```text
disk (sdb) → partition (sdb1) → PV → VG → LV → filesystem (/data)
```

The example assumes `/data` lives on `/dev/sdb1` with the LV `/dev/vg01/data01`.

## 0. Check the current layout

```bash
lsblk
df -h /data
pvs; vgs; lvs
```

The `1` in `sdb1` means the first partition on disk `sdb`.

## 1. Rescan the disk size

```bash
echo 1 > /sys/block/sdb/device/rescan
lsblk /dev/sdb     # confirm the new size
```

## 2. Grow the partition

```bash
# Extend partition 1 to the end of the disk
parted --script /dev/sdb resizepart 1 100%
```

`growpart /dev/sdb 1` (from the `cloud-utils-growpart` package) works too.

## 3. Grow the PV

```bash
pvresize /dev/sdb1
pvs
```

## 4. Grow the LV and the filesystem

```bash
# -r runs xfs_growfs or resize2fs for you
lvextend -r -l +100%FREE /dev/vg01/data01
df -h /data
```

Without `-r`, grow the filesystem separately:

```bash
lvextend -l +100%FREE /dev/vg01/data01
xfs_growfs /data           # XFS
# resize2fs /dev/vg01/data01   # ext4
```

## The root filesystem works the same way

Root is usually partition 2 on `sda`, and the LV name depends on the installation (for example `/dev/rhel/root`):

```bash
echo 1 > /sys/block/sda/device/rescan
parted --script /dev/sda resizepart 2 100%
pvresize /dev/sda2
lvextend -r -l +100%FREE /dev/rhel/root
```

## Alternative: add a new disk

If you would rather not touch partitions, add a new virtual disk and put it in the existing VG:

```bash
pvcreate /dev/sdc
vgextend vg01 /dev/sdc
lvextend -r -l +100%FREE /dev/vg01/data01
```

## Notes

- **XFS can grow but never shrink.** Start small and add space later.
- Snapshot the VM before you start.
- `parted resizepart` only works when the partition is the **last** one on the disk. Otherwise, add a new disk instead.
