---
title: ESXi 升級或重開機後無法啟用 Host Encryption Mode（Native Key Provider）
description: 使用 Native Key Provider 的主機在升級或重開機後遺失主機金鑰，透過 vCenter MOB 呼叫 configureCryptoKey 重新設定。
date: 2026-12-28
series: vsphere
order: 6
tags: [ESXi, vCenter, Encryption, Native Key Provider, Troubleshooting]
---

## 症狀

vCenter 使用 **Native Key Provider（NKP）** 提供加密金鑰，主機升級或重開機後出現：

```text
Failed to enable ESXi Host Encryption Mode after upgrading/rebooting with Native Key Provider
```

主機無法進入加密模式，加密的 VM（或有 vTPM 的 VM）也無法開機。

## 原因

主機重開後遺失了 host key，可以在主機的 **Configure → Security**（或 Key Management 相關頁面）確認狀態。這是已知問題，Broadcom 有對應的 KB，搜尋上面的錯誤訊息即可找到。

## 處理方式：透過 MOB 重新設定主機金鑰

1. **找出主機的 MoRef ID**：在 vSphere Client 點選主機，網址列中的 `HostSystem:host-xxxxx` 就是 ID；或用 PowerCLI：

   ```powershell
   (Get-VMHost <esxi-host>).ExtensionData.MoRef.Value
   ```

2. **開啟 MOB 並呼叫方法**：用 vCenter SSO 的管理員帳號登入：

   ```text
   https://<vcenter-fqdn>/mob/?moid=host-<id>&method=configureCryptoKey
   ```

3. 依 KB 的說明填入參數（留空表示讓 vCenter 使用預設的 Key Provider 產生金鑰），點選 **Invoke Method**。

4. 回到 vSphere Client 確認主機的加密模式恢復為 **Enabled**，再把加密 VM 開機。

## 注意事項

- MOB（Managed Object Browser）預設可能是停用的。啟用後記得在處理完再關閉。
- 處理前先確認 Native Key Provider 的**備份**已經匯出並妥善保存。遺失 NKP 的備份，等於遺失所有加密 VM 的金鑰。
