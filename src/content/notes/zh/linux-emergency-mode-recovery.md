---
title: RHEL 開機進入 emergency mode：重設 root 密碼與掛載問題排除
description: 開機卡在 emergency mode 時，從 GRUB 進入 shell 重設 root 密碼，並排查 fstab 掛載與 LVM 問題。
date: 2026-12-28
series: linux
order: 5
tags: [RHEL, Linux, GRUB, Boot, Troubleshooting]
---

開機後直接進入 **emergency mode**，最常見的原因是 `/etc/fstab` 中某個掛載點失敗，例如磁碟被移除、UUID 改變，或 LVM 異常。要排查問題得先登入，但如果不知道 root 密碼，就要先從 GRUB 進去重設。

## 一、知道 root 密碼

直接在 emergency mode 輸入 root 密碼，跳到第三步排查。

## 二、不知道 root 密碼：從 GRUB 進入 shell

1. 重開機，在 GRUB 選單出現時停住，選擇要使用的 kernel，按 **`e`** 進入編輯
2. 找到 `linux` 開頭的那一行，做以下修改：
   - 把 `ro` 改成 `rw`（掛載成可寫）
   - 刪除 `rhgb quiet`（顯示開機訊息）
   - 在行尾加上 `init=/bin/bash`（或使用 RHEL 建議的 `rd.break`）
3. 按 **Ctrl + X** 開機

使用 `init=/bin/bash` 會直接進入根目錄的 shell。若是 `rd.break`，則會停在 initramfs，要先 chroot：

```bash
mount -o remount,rw /sysroot
chroot /sysroot
```

### 重設 root 密碼

```bash
passwd root

# SELinux 啟用的系統要重新標記，否則重開後會無法登入
touch /.autorelabel

exit      # 離開 chroot（rd.break 的情況）
reboot -f
```

## 三、排查掛載問題

登入後先看哪個掛載點失敗：

```bash
journalctl -xb | grep -i -E "mount|fstab|timed out"
df -h
lsblk -f
```

### 有路徑沒掛上（例如 /data）

```bash
mount -a     # 依 fstab 重新掛載，錯誤訊息會指出是哪一行
```

常見原因：

- **磁碟或 UUID 變了**：用 `lsblk -f`／`blkid` 對照 fstab，修正 UUID
- **磁碟已經不需要**：把 fstab 中那一行註解掉
- **非必要的掛載點**：加上 `nofail`，就算掛載失敗也不會卡住開機

```text
/dev/mapper/vg01-data01  /data  xfs  defaults,nofail  0 0
```

### 磁碟或 LVM 異常

```bash
fdisk -l      # 磁碟是否都還在
pvs; vgs; lvs
vgchange -ay  # 啟用所有 VG
```

> **小心自動化的磁碟初始化腳本**：如果用腳本建立 LV 並執行 `mkfs`，重新執行前要先註解掉 `mkfs`，或在腳本中檢查是否已經有檔案系統（例如用 `blkid` 判斷），否則會把現有資料格式化。

## 四、修復後

```bash
systemctl daemon-reload
mount -a && reboot
```

開機正常後，確認所有服務與掛載點都恢復。
