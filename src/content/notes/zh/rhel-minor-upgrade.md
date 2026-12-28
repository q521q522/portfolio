---
title: RHEL 小版本升級：升到最新版，或鎖定在指定版本
description: 用 yum/dnf 把 RHEL 升到最新的小版本，或指定升到某個小版本與 kernel，以及常見的模組衝突處理。
date: 2026-12-28
series: linux
order: 4
tags: [RHEL, Linux, dnf, yum, Upgrade]
---

RHEL 的小版本升級（例如 8.x → 8.y）不需要重灌，用套件管理工具就能完成。這篇整理兩種情境：**直接升到最新版本**，以及**只升到指定版本**。後者常見於應用程式只支援特定版本的情況。

## 事前準備

- 先做 VM 快照
- 確認主機能連到 repo（Satellite、內部鏡像站，或 Red Hat CDN）
- 在 Red Hat Customer Portal 的 *Red Hat Enterprise Linux Release Dates* 查詢目標版本對應的 kernel 版本

```bash
cat /etc/os-release
uname -r
```

## 情境一：升級到最新版本

```bash
dnf clean all
dnf update -y
reboot
```

如果遇到模組相依性的錯誤（例如某些 Perl 模組），先重設有問題的模組：

```bash
dnf module reset perl-IO-Socket-SSL -y
dnf module reset perl-libwww-perl -y
```

仍然有衝突時，可以加上下面的參數。這些參數會略過或替換有衝突的套件，執行後要確認結果：

```bash
dnf update --allowerasing --skip-broken --nobest -y
```

| 參數 | 作用 |
|---|---|
| `--allowerasing` | 允許移除有衝突的套件以解決相依 |
| `--skip-broken` | 略過無法解決相依的套件 |
| `--nobest` | 最新版無法安裝時，改用可以安裝的較舊版本 |

## 情境二：升級到指定版本

以升到 `<target>`（例如 8.y）為例：

```bash
dnf clean all

# 1. 列出可用的 redhat-release 版本
dnf --showduplicates list redhat-release

# 2. 先把 release 套件升到目標版本
dnf install redhat-release-<target> -y

# 3. 升級 kernel 相關套件到目標版本對應的 kernel
KVER=<target-kernel-version>   # 例如 4.18.0-xxx.el8
dnf install kernel-$KVER kernel-core-$KVER kernel-modules-$KVER -y
dnf update kernel-tools-$KVER kernel-tools-libs-$KVER kernel-headers-$KVER kernel-devel-$KVER -y

reboot
```

更穩定的做法是**鎖定 release 版本**，讓之後的 `dnf update` 只會拿到該小版本的更新：

```bash
subscription-manager release --set=<target>
dnf clean all
dnf update -y
```

這個方法需要主機已經向 RHSM／Satellite 註冊。使用內部鏡像站的話，就要讓 repo 只提供目標版本的內容。

## 升級後確認

```bash
cat /etc/os-release      # 系統版本
uname -mrs               # 目前使用的 kernel
rpm -q kernel            # 已安裝的 kernel
grubby --default-kernel  # 預設開機的 kernel
```
