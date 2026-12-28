---
title: vCenter 更新失敗：maximum number of retries to resume the patching
description: vCenter 更新中斷後一直重試失敗，清除更新暫存與狀態檔，讓 applmgmt 重新開始更新流程。
date: 2026-12-28
series: vsphere
order: 4
tags: [vCenter, VCSA, Upgrade, Troubleshooting]
---

## 症狀

在 VAMI（`https://<vcenter>:5480`）更新 vCenter 時中斷，之後每次重試都出現：

```text
Installation failed - Install in progress - You have reached maximum number of retries
to resume the patching. Please restore the vCenter using the backup.
```

訊息要求從備份還原，但如果更新還沒真正開始修改系統，通常可以清掉更新的暫存狀態後重新來過。這個處理方式來自 Broadcom 的 KB，搜尋上面的錯誤訊息即可找到。

## 處理步驟

**先對 vCenter 做快照或檔案層級備份**，再用 SSH 登入 VCSA 執行：

```bash
# 1. 停止 appliance 管理服務
service-control --stop applmgmt

# 2. 清除已下載與已暫存的更新檔
rm -rf /storage/core/software-update/updates/*
rm -rf /storage/core/software-update/stage/*

# 3. 刪除更新進度資料庫
rm -rf /storage/db/patching.db

# 4. 把更新狀態檔移走（保留下來，必要時可以還原）
mv /storage/core/software-packages/staged-configuration.json /storage/core/
mv /etc/applmgmt/appliance/software_update_state.conf /storage/core/

# 5. 啟動服務
service-control --start applmgmt
```

完成後回到 VAMI 重新執行更新。

## 注意事項

- `staged-configuration.json` 不一定存在，找不到時跳過這一步即可。
- 這些步驟只是重設更新狀態。如果更新已經做到一半（例如部分 RPM 已經換掉），重試仍然失敗時，就要照錯誤訊息的建議從備份還原。
- 更新前先確認 `/storage` 等分割區的剩餘空間（`df -h`），空間不足也是更新中斷的常見原因。
