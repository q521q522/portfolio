---
title: VM 硬碟加大後，線上擴充 LVM 與檔案系統
description: 在 vCenter 或 Hyper-V 加大虛擬硬碟後，不重開機重新掃描磁碟、擴大分割區、PV、LV 與 XFS 檔案系統。
date: 2026-12-28
series: linux
order: 3
tags: [Linux, RHEL, LVM, XFS, Storage]
---

在 vCenter 或 Hyper-V 把虛擬硬碟加大後，Linux 不會自動使用多出來的空間，需要一路往上擴充：

```text
磁碟 (sdb) → 分割區 (sdb1) → PV → VG → LV → 檔案系統 (/data)
```

以下以「`/data` 使用 `/dev/sdb1`，LV 為 `/dev/vg01/data01`」為例。

## 0. 先確認目前的結構

```bash
lsblk
df -h /data
pvs; vgs; lvs
```

`sdb1` 的 `1` 代表 `sdb` 這顆磁碟上的第一個分割區。

## 1. 讓 OS 重新掃描磁碟大小

```bash
echo 1 > /sys/block/sdb/device/rescan
lsblk /dev/sdb     # 確認容量已經變大
```

## 2. 擴大分割區

```bash
# 把第 1 個分割區延伸到磁碟尾端
parted --script /dev/sdb resizepart 1 100%
```

也可以用 `growpart /dev/sdb 1`（`cloud-utils-growpart` 套件）。

## 3. 擴大 PV

```bash
pvresize /dev/sdb1
pvs
```

## 4. 擴大 LV 與檔案系統

```bash
# -r 會自動執行 xfs_growfs 或 resize2fs
lvextend -r -l +100%FREE /dev/vg01/data01
df -h /data
```

不加 `-r` 的話，要另外擴大檔案系統：

```bash
lvextend -l +100%FREE /dev/vg01/data01
xfs_growfs /data           # XFS
# resize2fs /dev/vg01/data01   # ext4
```

## 根目錄（/）也一樣

根目錄通常在 `sda` 的第 2 個分割區，LV 名稱依安裝時的設定而定（例如 `/dev/rhel/root`）：

```bash
echo 1 > /sys/block/sda/device/rescan
parted --script /dev/sda resizepart 2 100%
pvresize /dev/sda2
lvextend -r -l +100%FREE /dev/rhel/root
```

## 另一個選擇：直接加一顆新磁碟

如果不想動分割區，也可以新增一顆虛擬硬碟，加入既有的 VG：

```bash
pvcreate /dev/sdc
vgextend vg01 /dev/sdc
lvextend -r -l +100%FREE /dev/vg01/data01
```

## 注意事項

- **XFS 只能加大，不能縮小**。規劃時寧可先給少一點，之後再加。
- 擴充前先做 VM 快照。
- `parted resizepart` 只適用於分割區在磁碟**最後面**的情況。若後面還有其他分割區，就改用新增磁碟的方式。
