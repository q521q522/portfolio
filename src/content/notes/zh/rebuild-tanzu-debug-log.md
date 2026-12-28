---
title: 重建 Tanzu 環境的除錯日誌
description: 一次環境重建遇到的連環問題：儲存原則失效、AVI 網卡找不到 port group、Harbor 憑證缺少 IP SAN，以及 AVI 憑證過期造成 LoadBalancer Pending。
date: 2025-11-26
series: tanzu
order: 6
tags: [Tanzu, NSX ALB, Harbor, Troubleshooting, x509]
---

這是我重建 Tanzu 環境時寫下的除錯紀錄。問題是一個接一個冒出來的，所以照時間順序分成三個階段。**下次重建前請先讀這篇，避免重複踩雷。**

## 第一階段：Supervisor 無法正常部署

**症狀**：重建後 Supervisor 一直無法完成部署。

**原因**：Datastore 經過異動，原本儲存原則（Storage Policy）透過 tag 綁定的 LUN 已經不存在了。Supervisor 會依據儲存原則建立 Control Plane，TKC 的 YAML 也指定了 `storageClass`，所以儲存原則一失效，兩邊都會受影響。

**解法**：重新設定儲存原則，讓 tag 指到正確的 Datastore，再重新啟用。

> 重建前先確認：儲存原則選得到 Datastore，而且相容儲存區清單不是空的。

## 第二階段：跳板機連不到 Tanzu

**症狀**：Supervisor 建好後，從跳板機登入一直出現 `No Route to Host`。到 AVI 查看，Virtual Service 全部是紅燈。

**第一個方向**：檢查 AVI 綁定的 vCenter 與網路設定是否和目前環境一致。重新綁定後問題依舊，最後選擇**重建 AVI**。

**重建 AVI 後的新錯誤**：

```text
Invalid Configuration for Device 0
```

**真正的原因**：AVI 部署 Service Engine 時，要把網卡接到 Workload 網段的 port group。如果 AVI 在 vCenter 上找不到設定中的 port group，網卡設定就會失敗。

**解法**：

1. 在 vCenter 的分散式交換器上，建立一個**相同 VLAN ID** 的 port group。
2. 回到 AVI，把 Workload 網段的網路改指到這個新的 port group。
3. 參考 KB：Error "Invalid Configuration for Device 0" on NSX-ALB (Avi)。

**補充觀察**：Service Engine 會在 Tanzu 部署時自動建立。我把舊的 SE 全部刪掉後，它們又自己長出來了，原因目前還不確定，先記錄下來。

## 第三階段：Harbor 拉不到映像

**症狀**：TKC 可以正常登入，但部署時一直拉不到映像：

```text
failed to verify certificate: x509: cannot validate certificate for <harbor-ip>
because it doesn't contain any IP SANs
```

這個錯誤其實是兩個問題疊在一起。

### 問題 A：TKC 解析不到 Harbor 的 FQDN

Harbor 原本用 FQDN 存取，但 TKC 節點無法解析這個名稱，所以我先改用 IP 存取。

### 問題 B：憑證只有 FQDN，沒有 IP

改用 IP 之後，憑證的 SAN 只列了 FQDN，沒有 IP，驗證就失敗了。

### 解法

1. **重新產生憑證，SAN 同時加入 FQDN 與 IP**，放到 Harbor 指定的位置。
2. Harbor 是用 docker-compose 建立的，所以要**透過 docker-compose 重新啟動 Harbor**，新憑證才會生效。
3. 還要調整 Harbor 設定檔的 `hostname`。Harbor 預設產生的拉取位址會帶 `hostname`，原本設成 FQDN，所以就算憑證修好了，拉取時還是會遇到 FQDN 解析失敗。我把 `hostname` 改成 IP，重新套用設定後，預設的拉取網址就變成 IP 了。

```bash
cd /opt/harbor            # Harbor 安裝目錄
vi harbor.yml             # hostname 改為 IP，並指定新的憑證路徑
sudo ./prepare
sudo docker compose down && sudo docker compose up -d
```

> 根本的解法是讓 TKC 能解析 Harbor 的 FQDN。在 DNS 搞定之前，IP 加上 IP SAN 是可行的折衷方案。

## 後續：LoadBalancer 一直 Pending

重新部署 TKC 時，`LoadBalancer` Service 一直停在 Pending：

```text
Error syncing load balancer: failed to ensure load balancer: VirtualMachineService IP not found
```

AVI 前台沒有出現任何憑證過期或錯誤的警告，Tanzu 的設定看起來也都正常，但**更換 AVI 的憑證後就恢復了**。換憑證時可以直接替換，Tanzu 會自己把相關設定更新。參考文章：*TKG LoadBalancer service is in a pending state – Expired Avi SSL/TLS certificate*（vMattroman）。

## 重建前檢查清單

- [ ] 儲存原則的 tag 對應到現存的 Datastore
- [ ] AVI 綁定的是目前的 vCenter，Workload port group 存在且 VLAN 正確
- [ ] AVI Controller 憑證的有效期限
- [ ] Harbor 憑證的 SAN 同時包含 FQDN 與 IP
- [ ] TKC 節點能解析 Harbor 的 FQDN
- [ ] 防火牆：6443（ESXi ↔ Supervisor）、5000（vCenter → Supervisor）、443（TKC → Harbor）
