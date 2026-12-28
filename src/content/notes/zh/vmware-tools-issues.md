---
title: VMware Tools 異常兩則：Tools 消失與 open-vm-tools 無法更新
description: Windows VM 的 VMware Tools 消失導致網卡不見的重新安裝方式，以及 RHEL 8 因 dnf modulefailsafe 而無法更新 open-vm-tools 的處理。
date: 2026-12-28
series: vsphere
order: 7
tags: [VMware Tools, open-vm-tools, Windows, RHEL, dnf]
---

## 一、Windows VM 的 VMware Tools 消失，網卡跟著不見

### 症狀

vCenter 顯示 VM **沒有安裝 VMware Tools**，進入 OS 後發現網路介面不見了。原因是 vmxnet3 網卡的驅動隨 VMware Tools 安裝，Tools 消失後網卡就無法使用。

### 處理方式

1. 確認 VM 有一台**虛擬光碟機**（沒有的話先新增）
2. 在 vSphere Client 對 VM 選擇 **Guest OS → Install VMware Tools**，系統會自動掛載安裝 ISO
3. 從主控台登入 VM，到光碟機執行 `setup64.exe`，完成後重新開機
4. 重開後網卡會重新出現，但**原本的 IP 設定可能遺失**，要重新設定 IP、DNS 與閘道
5. 用 `ipconfig /all` 與 ping 確認網路正常

### 安裝選項反灰

如果 **Install VMware Tools** 選項是灰色的，把 VM **完全關機後再開機**（不是重新啟動），通常就能恢復。

> 重新設定網卡前，先記下原本的 IP 設定。可以從 VM 的「備註」欄、CMDB 或 DNS 紀錄查詢。

## 二、RHEL 8 無法更新 open-vm-tools

### 症狀

Linux VM 使用 open-vm-tools，repo 上已經有新版，但執行 `dnf update open-vm-tools` 卻顯示沒有可更新的套件。

### 原因

RHEL 8 的 dnf 會在 `/var/lib/dnf/modulefailsafe` 中保存模組的「failsafe」資料。當模組 metadata 無法正確載入時，dnf 會改用這份舊資料，結果把可以安裝的版本鎖定在舊的範圍。

### 處理方式

```bash
# 把 failsafe 資料移走（只是快取資料，不影響已安裝的套件）
sudo mv /var/lib/dnf/modulefailsafe /var/lib/dnf/modulefailsafe.bak
sudo dnf clean all

# 重新查詢並更新
dnf list --showduplicates open-vm-tools
sudo dnf update open-vm-tools
```

更新完成後確認服務狀態：

```bash
systemctl status vmtoolsd
vmware-toolbox-cmd -v
```
