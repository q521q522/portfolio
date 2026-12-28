---
title: Linux 校時：chrony 設定、檢查與手動調整時間
description: 虛擬化環境的校時架構，用 chrony 設定 NTP、確認同步狀態，以及手動調整時間與時區。
date: 2026-12-28
series: linux
order: 2
tags: [Linux, RHEL, chrony, NTP, Time]
---

時間不同步會造成很多看起來不相關的問題：Kerberos／AD 驗證失敗、憑證被判定為「尚未生效」、日誌時間對不上，以及叢集節點彼此誤判。

## 校時架構

虛擬化環境中，建議**每一層都有明確的時間來源**：

| 層級 | 時間來源 |
|---|---|
| ESXi 主機 | 內部 NTP 伺服器 |
| Windows VM | 網域成員向 AD（PDC Emulator）校時 |
| Linux VM | `chronyd` 向 NTP 伺服器校時 |

建議**不要同時啟用** VMware Tools 的「與主機同步時間」和 OS 內的 NTP，兩邊會互相拉扯。

## 設定 chrony

```bash
systemctl status chronyd
vim /etc/chrony.conf
```

在 `/etc/chrony.conf` 中指定 NTP 伺服器：

```text
server ntp1.example.com iburst
server ntp2.example.com iburst
```

`iburst` 會在啟動時連續送出幾次請求，加快第一次同步的速度。

```bash
systemctl enable --now chronyd
systemctl restart chronyd
```

## 確認同步狀態

```bash
timedatectl            # System clock synchronized: yes
chronyc sources -v     # 目前使用的來源，前面有 ^* 代表正在使用
chronyc tracking       # 與來源的誤差
```

## 手動調整時間

需要手動設定時間時（例如測試環境），要先關閉 NTP 同步，否則很快又會被校正回去：

```bash
sudo timedatectl set-ntp no
sudo timedatectl set-timezone Asia/Taipei
sudo timedatectl set-time "2026-01-01 09:00:00"

# 恢復自動校時
sudo timedatectl set-ntp yes
```

## 硬體時鐘

```bash
hwclock --show       # 查看硬體時鐘
hwclock --systohc    # 把系統時間寫回硬體時鐘
```

## 時間差太多時

chrony 預設只會**慢慢調整**時間（slew）。如果誤差很大，可以要求它直接跳到正確的時間：

```bash
chronyc makestep
```

或在 `chrony.conf` 設定 `makestep 1.0 3`，代表啟動後前 3 次更新時，誤差超過 1 秒就直接跳到正確時間。
