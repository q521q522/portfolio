---
title: 從 ESXi 主機移除第三方 VIB
description: 升級前常會遇到舊的第三方 VIB 不相容。用 esxcli 查詢、dry-run、再移除 VIB 的完整步驟。
date: 2026-12-28
series: vsphere
order: 2
tags: [ESXi, esxcli, VIB, Upgrade]
---

VIB（vSphere Installation Bundle）是 ESXi 上的軟體套件格式，硬體廠商的驅動與管理代理程式都是以 VIB 形式安裝。升級 ESXi 時，**舊的第三方 VIB 常常是相容性檢查失敗的原因**，這時就需要先移除。

## 事前準備

- 主機上的 VM 先關機或 vMotion 到其他主機
- 主機進入**維護模式**
- 如果移除後需要重開機，而主機屬於 HA 叢集，先確認 HA 不會在重開期間誤判
- 開啟 ESXi Shell 或 SSH

## 步驟

```bash
# 1. 列出已安裝的 VIB，找出要移除的名稱
esxcli software vib list

# 2. 查看該 VIB 的詳細資訊（廠商、版本、相依性）
esxcli software vib get -n <vib-name>

# 3. 先 dry-run，確認會移除哪些套件、是否需要重開機
esxcli software vib remove --dry-run -n <vib-name>

# 4. 實際移除
esxcli software vib remove -n <vib-name>

# 5. 再確認一次
esxcli software vib list | grep <vib-name>
```

移除完成後：

1. 若 dry-run 顯示 `Reboot Required: true`，重新開機
2. 解除維護模式
3. 把 VM 移回或開機

## 指定 VIB 的方式

`-n` 參數可以用下列格式指定，名稱重複時可以加上廠商或版本：

- `name`
- `name:version`
- `vendor:name`
- `vendor:name:version`

## 小提醒

- **一定先 dry-run**：可以看到相依的 VIB 是否會被一起移除。
- 移除廠商的管理代理程式後，硬體監控資訊（風扇、溫度等）可能會暫時看不到，升級完再安裝新版即可。
- 叢集內的主機要**逐台處理**，確保其他主機有足夠資源承接 VM。
