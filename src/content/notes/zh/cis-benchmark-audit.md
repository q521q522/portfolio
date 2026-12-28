---
title: 用 CIS Benchmark 做 Kubernetes 定期組態檢核
description: 把 CIS Kubernetes Benchmark 拆成叢集層與節點層兩支腳本，自動判斷 PASS／FAIL 並輸出 CSV，作為定期檢核與稽核佐證。
date: 2026-11-25
series: k8s
order: 4
tags: [Kubernetes, CIS Benchmark, Security, Audit, Bash]
---

受監管產業對系統組態有定期檢核的要求。我把 CIS Kubernetes Benchmark 中常用的項目寫成兩支 Bash 腳本，每次檢核只要執行、收 CSV，結果可以直接當作稽核佐證，也能跟上一次的結果比對。

## 兩支腳本的分工

| 腳本 | 在哪裡執行 | 涵蓋章節 | 檢查方式 |
|---|---|---|---|
| `k8s_cluster_audit.sh` | 有 kubectl 權限的跳板機 | 第 5 章：Policies | 用 `kubectl` 查詢 RBAC、ServiceAccount、NetworkPolicy |
| `k8s_node_audit.sh` | 每一台 Control Plane／Worker（需要 root） | 第 1、2、3.2、4 章 | 檢查檔案權限與擁有者、元件啟動參數、kubelet 設定 |

節點腳本會**自動偵測**目前是 Control Plane 還是 Worker，只檢查該角色相關的項目。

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

結果同時印在畫面上並寫入 CSV。檔名包含叢集或主機名稱與時間，例如 `k8s_node_audit_<hostname>_<yyyymmdd_hhmmss>.csv`，依檢核日期歸檔保存。

## 關鍵寫法

**統一的結果紀錄函式**：畫面與 CSV 同時輸出，格式固定，後續好彙整。

```bash
record_result() {
  local id="$1" desc="$2" status="$3" detail="$4"
  printf "[%-6s] %-8s | %-45s | %s\n" "$status" "$id" "$desc" "$detail"
  echo "\"$id\",\"$desc\",\"$status\",\"$detail\"" >> "$REPORT_FILE"
}
```

**權限檢查用八進位比較**：要求「不寬於 600」，就把實際權限和上限都當成八進位數字比較。

```bash
check_perm() {
  local id="$1" desc="$2" file="$3" max_perm="$4"
  [[ -e "$file" ]] || { record_result "$id" "$desc" "N/A" "檔案不存在: $file"; return; }
  local actual; actual=$(stat -c %a "$file")
  if (( 8#$actual <= 8#$max_perm )); then
    record_result "$id" "$desc" "PASS" "$file 權限為 $actual (要求 <= $max_perm)"
  else
    record_result "$id" "$desc" "FAIL" "$file 權限為 $actual (要求 <= $max_perm)"
  fi
}
```

**從執行中的程序讀取參數**：直接從 `ps` 解析元件實際的啟動參數。kubelet 的設定可能寫在命令列，也可能寫在 `config.yaml`，所以兩邊都要檢查。

```bash
get_proc_arg() {   # 用法：get_proc_arg "$APISERVER_CMD" "--anonymous-auth"
  echo "$1" | grep -oE -- "$2=[^ ]+" | cut -d'=' -f2- | head -n 1
}
APISERVER_CMD=$(ps -ef | grep '[k]ube-apiserver' || true)
```

> `grep '[k]ube-apiserver'` 的寫法可以避免 grep 自己的程序也被抓進來。

## 執行方式

```bash
# 叢集層：在跳板機，已登入目標 TKC
bash k8s_cluster_audit.sh

# 節點層：登入每一台節點（方法見〈登入 Supervisor 與 TKC 節點〉）
sudo bash k8s_node_audit.sh
```

## 實務建議

- **FAIL 不一定要改**。例如 Tanzu 管理的元件參數由平台決定，這類項目改成記錄例外原因即可。
- 每次檢核保留 CSV，和上一次比對，**有變化的項目**最值得注意。
- `INFO` 的項目要人工看過並簽核，例如有 bind／escalate 權限的自訂 Role。
