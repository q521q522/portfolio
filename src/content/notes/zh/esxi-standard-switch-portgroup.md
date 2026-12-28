---
title: 在 ESXi 主機建立 vSwitch、Port Group 與 vMotion VMkernel
description: 新主機加入叢集時，照既有主機的網路配置建立 Standard Switch、Port Group，設定 NIC Teaming，並新增 vMotion 用的 VMkernel。
date: 2026-12-28
series: vsphere
order: 3
tags: [ESXi, vSwitch, Networking, vMotion]
---

新主機加入叢集時，網路設定要**和既有主機一致**，否則 vMotion 會失敗，VM 遷移後也可能連不上網路。這篇整理使用 Standard Switch 時的設定流程。

## 事前準備

- 新主機要使用的 **VMkernel IP**（管理網路、vMotion 網路各一組，依架構而定）
- 一台**既有主機當作樣本**，記下它的 vSwitch、Port Group 名稱、VLAN ID 與 Teaming 設定

Port Group 名稱要**完全一致**（大小寫也是），vMotion 才會認得是同一個網路。

## 一、建立 Standard Switch 與第一個 Port Group

位置：**主機 → Configure → Networking → Virtual switches**

1. **ADD NETWORKING**
2. 選擇 **Virtual Machine Port Group for a Standard Switch**
3. 選擇 **New standard switch**
4. 指派實體網卡（vmnic）
5. 輸入第一個 Port Group 的名稱與 VLAN ID（照樣本主機）
6. **FINISH**

## 二、建立其他 Port Group

1. **ADD NETWORKING → Virtual Machine Port Group for a Standard Switch**
2. 選擇 **Select an existing standard switch**，選剛才建立的 vSwitch
3. 照樣本主機輸入名稱與 VLAN ID
4. 重複直到所有 Port Group 都建好

## 三、設定 Teaming and failover

樣本主機若有特別的 Teaming 設定，要一併套用：

1. 在 vSwitch 上點 **EDIT → Teaming and failover**
2. 依樣本調整 **Load balancing**，例如 *Route based on IP hash*

> **Route based on IP hash** 必須搭配實體交換器端的**靜態 EtherChannel／LAG**。如果交換器端沒有設定，會造成封包遺失。這個設定要和網路管理者確認後再改。

## 四、新增 vMotion 用的 VMkernel

1. **ADD NETWORKING → VMkernel Network Adapter**
2. 選擇要使用的 vSwitch
3. 勾選啟用的服務，例如 **vMotion**、**Provisioning**（依架構也可能包含 Management）
4. 輸入事先取得的 IP 與子網路遮罩
5. 完成

## 驗證

```bash
# 在 ESXi Shell 列出 VMkernel 介面
esxcli network ip interface ipv4 get

# 用指定的 VMkernel 介面 ping 另一台主機的 vMotion IP
vmkping -I vmk1 <peer-vmotion-ip>
```

最後實際 vMotion 一台測試用的 VM 到新主機，確認網路正常。

## 主機很多時

主機數量多時，手動設定容易出錯，可以考慮：

- 改用 **Distributed Switch（VDS）**，設定由 vCenter 集中管理
- 使用 **Host Profiles** 從樣本主機擷取設定再套用
- 用 PowerCLI 的 `New-VirtualSwitch`、`New-VirtualPortGroup` 批次建立
