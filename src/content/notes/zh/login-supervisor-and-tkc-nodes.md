---
title: 登入 Supervisor 與 TKC 節點的三種方式
description: 排錯時常需要進到節點裡看。整理 Supervisor Control Plane 的 root 登入，以及 TKC 節點用私鑰（推薦）或密碼登入的步驟。
date: 2025-07-25
series: tanzu
order: 4
tags: [Tanzu, SSH, Troubleshooting]
---

大部分操作用 `kubectl` 就能完成，但遇到映像匯入、網路路由、憑證這類問題，還是得登入節點查看。以下三種方式都要**從跳板機出發**。

## 一、登入 Supervisor Control Plane VM

Supervisor 的 root 密碼不會顯示在介面上，要從 vCenter 取得。

1. SSH 登入 vCenter Appliance，執行官方提供的腳本：

   ```bash
   /usr/lib/vmware-wcp/decryptK8Pwd.py
   ```

   輸出會包含 Control Plane 的 IP 與 root 密碼。
2. 從跳板機連線：

   ```bash
   ssh root@<supervisor-control-plane-ip>
   ```

> 這組密碼權限很大，用完就關掉連線，也不要記在任何筆記裡。

## 二、登入 TKC 節點：使用私鑰（推薦）

以登入 `ns-infra` 底下 `tkc-template` 的節點為例。

1. 登入 TKC 所屬的 Namespace：

   ```bash
   kubectl-vsphere login --server <supervisor-vip> --vsphere-username <your-account> \
     --tanzu-kubernetes-cluster-namespace ns-infra --insecure-skip-tls-verify
   ```

2. 從 Secret 取出私鑰（Secret 名稱為 `<cluster-name>-ssh`）：

   ```bash
   kubectl get secret tkc-template-ssh -o jsonpath='{.data.ssh-privatekey}' | base64 -d > tkc_id_rsa
   chmod 400 tkc_id_rsa
   ```

3. 到 vCenter 確認節點 IP，再用 `vmware-system-user` 登入：

   ```bash
   ssh -i tkc_id_rsa vmware-system-user@<node-ip>
   ```

4. 用完記得刪掉私鑰檔：`shred -u tkc_id_rsa`。

## 三、登入 TKC 節點：使用密碼

步驟和私鑰相同，只是改取密碼（Secret 名稱為 `<cluster-name>-ssh-password`）：

```bash
kubectl get secret tkc-template-ssh-password -o jsonpath='{.data.ssh-passwordkey}' | base64 -d; echo
ssh vmware-system-user@<node-ip>
```

> 我實測舊版 TKr 可以用密碼登入，新版常常登入不了，所以現在都改用私鑰。

## 該用哪一種？

| 要做的事 | 登入對象 |
|---|---|
| Supervisor 的系統 Pod 異常、要手動匯入映像 | Supervisor Control Plane |
| Worker 拉不到映像、檢查路由或憑證 | TKC 節點 |
| 執行 CIS 節點檢核腳本 | TKC 節點（需要 sudo） |
