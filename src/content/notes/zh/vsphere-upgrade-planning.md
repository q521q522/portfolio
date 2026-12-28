---
title: vCenter 與 ESXi 升級前的檢查：相容性、順序與韌體
description: 升級 vSphere 之前要先確認的三件事：元件升級順序、軟體與硬體相容性，以及先更新伺服器韌體。
date: 2026-12-28
series: vsphere
order: 1
tags: [vSphere, vCenter, ESXi, Upgrade]
---

vSphere 升級最常出問題的地方，往往不是升級本身，而是**沒先確認相容性**就動手。這篇整理升級前的檢查流程。

## 一、先確認升級順序

vSphere 的元件有固定的升級順序，原則是**管理端先、被管理端後**：

1. 周邊整合產品（如備份、NSX 等）先確認是否支援新版本
2. vCenter Server
3. ESXi 主機
4. VM 的 VMware Tools 與虛擬硬體版本（VM Compatibility）
5. vSAN／VDS 等需要「升級磁碟格式／交換器版本」的項目最後再做

vCenter 可以管理比自己舊的 ESXi，反過來則不行。所以 vCenter 一定要先升，而且 ESXi 的目標版本不能高於 vCenter。

## 二、軟體相容性：Interoperability Matrix

在 Broadcom 的 **Product Interoperability Matrix** 中，選擇 vCenter Server 與 VMware ESXi 兩個產品，就能看到哪些版本組合是支援的。

- 目標組合要顯示為支援（綠色勾）
- 周邊產品（備份軟體、監控代理程式等）也要一併查詢

## 三、硬體相容性：Compatibility Guide

軟體相容後，再查伺服器硬體是否支援目標 ESXi 版本：

1. 先在 vCenter 查詢主機的廠牌、型號與 CPU 系列（主機的 **Summary → Hardware**）
2. 到 **Broadcom Compatibility Guide** 選 Systems / Servers，帶入廠牌、型號、CPU 系列與目標版本
3. 查詢結果有出現該型號，代表主機支援這個版本

同時記下指南中列出的**建議韌體與驅動版本**，下一步會用到。

## 四、先更新伺服器韌體

新版 ESXi 搭配舊的 BIOS／RAID／網卡韌體，可能出現驅動不相容或效能問題，所以建議先把韌體更新到廠商建議的版本。

多數伺服器廠商都有 out-of-band 管理介面（如 iDRAC、iLO、XClarity），可以透過它掛載韌體更新映像：

1. 從廠商支援網站下載對應型號的韌體更新套件（ISO 或可開機映像）
2. 連到主機的 out-of-band 管理介面，開啟虛擬主控台
3. 用 **Virtual Media** 把更新映像掛成虛擬光碟
4. 進入廠商的 Lifecycle／Firmware Update 介面，選擇從本機光碟更新並套用

更新前記得先把主機切到**維護模式**，並確認上面的 VM 已經遷移到其他主機。

## 五、準備安裝媒體

- 從 Broadcom Support Portal 下載目標版本的 ESXi ISO，或伺服器廠商客製的 ISO（內含該廠牌的驅動）
- 匯入 vCenter 的 **Lifecycle Manager**，建立 Image 或 Baseline，再對叢集逐台修補

## 檢查清單

| 項目 | 確認方式 |
|---|---|
| 升級順序 | vCenter → ESXi → VMware Tools／VM 硬體版本 |
| 軟體相容 | Interoperability Matrix |
| 硬體相容 | Compatibility Guide，含建議韌體版本 |
| 韌體 | 透過 out-of-band 管理介面先更新 |
| 備份 | vCenter 做好檔案層級備份與快照 |
