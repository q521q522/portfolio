---
title: NSX ALB（AVI）安裝步驟：Tanzu 的負載平衡先準備好
description: 依序完成 Controller 叢集、Default-Cloud、VIP 網段、IPAM/DNS Profile、憑證與授權，讓 Supervisor 啟用時拿得到 VIP。
date: 2026-05-07
series: tanzu
order: 2
tags: [NSX ALB, AVI, Tanzu, Load Balancer]
---

vSphere with Tanzu 搭配 NSX ALB（舊稱 AVI）時，**AVI 必須在啟用 Supervisor 之前就設定好**。Supervisor 的 API VIP、TKC 的 `LoadBalancer` Service 都從這裡配發。以下是我在正式環境的安裝順序。

## 事前規劃

開始前先把 IP 規劃好，之後要改很麻煩：

| 項目 | 範例 | 說明 |
|---|---|---|
| Controller × 3 | `192.0.2.21`～`192.0.2.23` | 管理網段，三台組成叢集 |
| Controller 叢集 VIP | `192.0.2.20` | 之後一律用這個位址登入與整合 |
| Service Engine 管理 IP 池 | `192.0.2.30`～`192.0.2.39` | Default-Cloud 的 Static IP Pool |
| VIP 網段 | `198.51.100.0/24` | 配給 Supervisor 與 LoadBalancer Service |

> 測試與正式環境的 VIP 網段要分開，避免互相搶 IP。

## 安裝步驟

| # | 任務 | 位置 | 重點 |
|---|---|---|---|
| 1 | 部署 Controller VM | vCenter（OVA） | 三台分別設定主機名稱、IP、Gateway |
| 2 | 設定 admin 密碼 | 首次登入 | 依密碼原則產生的強密碼，**不要寫進筆記** |
| 3 | 初始化設定 | 首次登入精靈 | Backup Passphrase、DNS Resolver、SMTP 寄件者與郵件伺服器 |
| 4 | 設定 Default-Cloud | Infrastructure › Clouds | 管理網段的 Subnet、Gateway、Service Engine 用的 Static IP Pool |
| 5 | 設定 VIP 網段 | Infrastructure › Cloud Resources › Networks | 在對應的 port group 設定 Subnet Prefix 與 IP Address Range |
| 6 | Service Engine Group | Infrastructure › Cloud Resources › Service Engine Group | 先確認設定即可，SE 會在 vCenter 啟用 Tanzu 時才自動建立 |
| 7 | IPAM / DNS Profile | Templates › Profiles › IPAM/DNS Profiles | 建立兩個 Profile，並套用到 Default-Cloud |
| 8 | 更換 Controller 憑證 | Administration › System Settings | 移除預設憑證，改用 SAN 含叢集 VIP（與 FQDN）的憑證，vCenter 整合時會驗證它 |
| 9 | 叢集設定 | Administration › Controller › Nodes | 加入另外兩台 Controller，設定叢集 VIP |
| 10 | 啟用授權 | Administration › Licensing | 依採購的授權版本設定 |

## 安裝後檢查

- 三台 Controller 在 Nodes 頁面都是 **Active**，且用叢集 VIP 可以登入。
- Default-Cloud 狀態為綠燈，IPAM/DNS Profile 已套用。
- 啟用 Supervisor 後，回到 AVI 確認 Service Engine 已自動部署、Virtual Service 是綠燈。

## 常見問題

- **TKC 的 LoadBalancer 一直 Pending**，事件出現 `VirtualMachineService IP not found`：先檢查 AVI 憑證是否過期，即使前台沒有任何警告，換掉憑證後也可能就恢復。詳細過程寫在〈重建 Tanzu 環境的除錯日誌〉。
- **Virtual Service 全部紅燈**：通常是 AVI 綁定的 vCenter 或網路設定和實際環境不一致，見同一篇的第二階段。
