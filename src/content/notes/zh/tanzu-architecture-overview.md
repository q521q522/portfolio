---
title: vSphere with Tanzu 架構總覽：Supervisor、AVI、Harbor 與 TKC
description: 開始建置前先搞懂誰管誰：vCenter 啟用 Supervisor、NSX ALB 提供負載平衡、Harbor 放映像檔，最後由 Supervisor 生出一座座 TKC。
date: 2026-12-28
series: tanzu
order: 1
tags: [vSphere, Tanzu, Kubernetes, NSX ALB, Harbor]
---

這個系列整理在離線環境建置、重建 vSphere with Tanzu 的技術筆記。動手之前，先把幾個元件的關係弄清楚，後面遇到錯誤時才知道該往哪裡查。

![vSphere with Tanzu 架構總覽](/portfolio/images/notes/tanzu-overview.svg)

## 四個主角

| 元件 | 角色 | 什麼時候會碰到 |
|---|---|---|
| **Supervisor** | 在 vSphere 叢集上啟用 Workload Management 後產生的 Kubernetes 控制平面（3 台 Control Plane VM），負責管理 vSphere Namespace 與建立 TKC | 啟用 Tanzu、建立 Namespace、部署 TKC |
| **NSX ALB（AVI）** | 負載平衡。Controller 負責管理，Service Engine 負責實際轉送流量；Supervisor API 與 TKC 的 `LoadBalancer` Service 都靠它拿 VIP | 安裝前先建好；VIP 異常、憑證過期 |
| **Harbor** | 私有映像倉庫，離線環境無法直接拉外部映像時的來源 | TKC 拉映像、憑證信任 |
| **TKC** | Tanzu Kubernetes Cluster，真正給應用程式使用的 Kubernetes 叢集，由 Supervisor 透過 Cluster API 建立 | 日常部署與維運 |

> Service Engine 不需要手動建立，它們會在 vCenter 啟用 Tanzu 時由 AVI 自動部署。

## 一個 TKC 是怎麼誕生的

1. 在 vCenter 的 Workload Management 建立 **vSphere Namespace**，設定儲存原則、資源上限、可用的 VM Class 與權限。
2. 從跳板機用 `kubectl-vsphere login` 登入 Supervisor，切換到該 Namespace 的 context。
3. 套用一份 `Cluster` YAML，Supervisor 依照內容建立 Control Plane 與 Worker 節點 VM（約 20 分鐘）。
4. 節點要能從 Harbor 拉映像，必須事先在 YAML 裡放入 Harbor 的 CA 憑證。
5. 應用程式的 `LoadBalancer` Service 由 AVI 配發 VIP，對外提供服務。

## 容易被忽略的網路需求

下面幾個 port 很容易被防火牆擋住，建議事前就確認開通：

| 方向 | Port | 沒開會怎樣 |
|---|---|---|
| ESXi 主機 ↔ Supervisor Control Plane | 6443 | 啟用 Tanzu 時卡在 `context deadline exceeded` |
| vCenter → Supervisor Control Plane | 5000 | Supervisor Service（tkg、velero）安裝失敗 |
| TKC 節點 → Harbor | 443 | 拉映像逾時 |

## 這個系列的閱讀順序

1. **架構總覽**（本篇）
2. NSX ALB（AVI）安裝步驟
3. 建立 TKC：從 Namespace 到部署 YAML
4. 登入 Supervisor 與 TKC 節點
5. Supervisor 安裝失敗的 6 種錯誤與解法
6. 重建 Tanzu 環境的除錯日誌

如果你正在排除問題，可以直接跳到第 5、6 篇；第一次建置則建議照順序看。
