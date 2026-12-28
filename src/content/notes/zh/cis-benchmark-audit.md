---
title: 用 CIS Benchmark 做 Kubernetes 定期組態檢核
description: 把 CIS Kubernetes Benchmark 拆成叢集層與節點層兩支腳本，自動判斷 PASS／FAIL 並輸出 CSV，作為定期檢核與稽核佐證。
date: 2026-12-28
series: k8s
order: 4
tags: [Kubernetes, CIS Benchmark, Security, Audit, Bash]
---

需要定期做組態檢核時，可以把 CIS Kubernetes Benchmark 中常用的項目寫成叢集層與節點層兩支 Bash 腳本，每次檢核只要執行、收 CSV，結果可以直接當作稽核佐證，也能跟上一次的結果比對。


## 兩層檢核的分工

| 檢核層 | 在哪裡執行 | 涵蓋章節 | 檢查方式 |
|---|---|---|---|
| 叢集層 | 有 kubectl 權限的跳板機 | 第 5 章：Policies | 用 `kubectl` 查詢 RBAC、ServiceAccount、NetworkPolicy |
| 節點層 | 每一台 Control Plane／Worker（需要 root） | 第 1、2、3.2、4 章 | 檢查檔案權限與擁有者、元件啟動參數、kubelet 設定 |

節點層的腳本可以先判斷目前是 Control Plane 還是 Worker，只檢查該角色相關的項目。

## 檢核項目

| 分類 | 代表性項目 |
|---|---|
| **1. Control Plane 設定檔** | manifests、admin.conf、scheduler.conf、PKI 檔案的權限與擁有者 |
| **1. apiserver 參數** | `--anonymous-auth=false`、不使用 `--token-auth-file`、authorization-mode 不是 `AlwaysAllow` 且包含 `Node`、停用 `AlwaysAdmit`、啟用 `AlwaysPullImages` |
| **1. 稽核日誌** | 設定 `--audit-log-path`、`maxage ≥ 30`、`maxbackup ≥ 10`、`maxsize ≥ 100` |
| **1. ServiceAccount** | `--service-account-lookup=true`、指定 key file 與 private key file |
| **2. etcd** | `--peer-client-cert-auth=true`、不使用 `--peer-auto-tls`、etcd CA 與 apiserver CA 分開 |
| **3.2 稽核政策** | 設定 `--audit-policy-file`，且檔案確實存在 |
| **4. Worker 節點** | kubelet 相關檔案的權限與擁有者、kubelet `anonymous-auth=false`、authorization-mode 不是 `AlwaysAllow`、eventRecordQPS |
| **5. Policies** | default ServiceAccount 停用自動掛載、沒有自訂綁定 `system:masters`、限制 impersonate／bind／escalate、CNI 支援 NetworkPolicy、每個使用者 Namespace 都有 NetworkPolicy |

## 輸出格式

每個項目會得到四種狀態之一：

| 狀態 | 意義 |
|---|---|
| `PASS` | 符合要求 |
| `FAIL` | 不符合，需要修正或提出例外說明 |
| `INFO` | 需要人工判斷，例如列出有高風險權限的 Role 供檢視 |
| `N/A` | 這個角色的節點上沒有該檔案 |


結果同時印在畫面上並寫入 CSV，檔名帶上叢集或主機名稱與時間，依檢核日期歸檔保存。

## 實作要點

- **統一的結果紀錄函式**：每個項目都透過同一個函式輸出「編號、說明、狀態、細節」，畫面與 CSV 格式一致，後續好彙整與比對。
- **權限用八進位比較**：例如要求「不寬於 600」，就把 `stat -c %a` 取得的實際權限和上限都當成八進位數字比較，而不是比字串。
- **從執行中的程序讀參數**：直接從 `ps` 解析 kube-apiserver、etcd、kubelet 實際的啟動參數，比讀設定檔更能反映真實狀態。kubelet 的設定可能寫在命令列，也可能寫在 `/var/lib/kubelet/config.yaml`，兩邊都要檢查。
- **找不到檔案記為 N/A**：Worker 上沒有 Control Plane 的設定檔是正常的，不應該記成 FAIL。

> 社群也有現成工具，例如 kube-bench，可以先用它跑一次，再依自己的需求補上客製項目。

## 實務建議

- **FAIL 不一定要改**。例如 Tanzu 管理的元件參數由平台決定，這類項目改成記錄例外原因即可。
- 每次檢核保留 CSV，和上一次比對，**有變化的項目**最值得注意。
- `INFO` 的項目要人工看過並簽核，例如有 bind／escalate 權限的自訂 Role。
