---
title: vCenter 憑證到期導致服務異常：用 vCert 重新產生憑證
description: vCenter 內部憑證（如 SPS）到期造成服務異常時，用 Broadcom 提供的 vCert 腳本重新產生憑證，以及修復後 ESXi 主機斷線的處理。
date: 2026-12-28
series: vsphere
order: 5
tags: [vCenter, Certificate, vCert, Troubleshooting]
---

vCenter 內部有許多服務各自使用憑證（Machine SSL、Solution Users、SPS 等）。其中一張到期，就可能造成部分服務無法啟動，例如 **SPS（Storage Profile Service）**，導致儲存原則相關功能異常，甚至無法登入 vSphere Client。

## 先確認是哪張憑證過期

```bash
# 列出所有服務狀態，找出沒有啟動的服務
service-control --status --all

# 列出 VECS 中各 store 的憑證與到期日
for s in $(/usr/lib/vmware-vmafd/bin/vecs-cli store list); do
  echo "== $s"
  /usr/lib/vmware-vmafd/bin/vecs-cli entry list --store "$s" --text | grep -E "Alias|Not After"
done
```

## 使用 vCert 腳本

**vCert** 是 Broadcom 提供的互動式腳本，可以檢查並重新產生 vCenter 的各種憑證。搜尋 *vCert - Scripted vCenter expired certificate replacement* 可以找到 KB，腳本在頁面最下方下載。

### 1. 上傳腳本到 vCenter

vCenter 預設的 shell 是 appliance shell，SCP／SFTP 工具會連不上。可以先把 root 的 shell 改成 bash，或在 WinSCP 的 **Advanced → SFTP** 中，把 SFTP server 設為：

```text
shell /usr/libexec/sftp-server
```

### 2. 執行腳本

```bash
chmod +x vCert.py
./vCert.py
```

在選單中選擇 **Manage certificates**，再依提示選擇要重新產生的憑證（例如 SPS）。重新產生後服務會重啟，約需要 **10–15 分鐘**。

```bash
# 觀察服務啟動狀況
watch service-control --status --all

# 必要時手動重啟全部服務
service-control --stop --all && service-control --start --all
```

## 修復後 ESXi 主機全部斷線

更換憑證後，vCenter 與 ESXi 之間的信任關係可能失效，導致所有主機顯示 **Not responding／Disconnected**。

處理方式：在 vSphere Client 對主機執行 **Disconnect**，再 **Connect**，依提示重新輸入主機的帳號密碼並接受新的憑證指紋，主機就會恢復正常。

## 預防

- 定期檢查 vCenter 各憑證的到期日，例如在 vSphere Client 的 **Administration → Certificates → Certificate Management** 查看，或把上面的檢查指令加入排程
- 把到期日納入監控告警，提前 30–60 天提醒
