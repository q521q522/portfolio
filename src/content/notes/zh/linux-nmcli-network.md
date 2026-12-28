---
title: 用 nmcli 調整 RHEL 網路：改 IP、加第二張網卡、路由與主機名稱
description: 不重開機修改 IP 與閘道、新增不帶閘道的第二張網卡、調整靜態路由、確認 DNS 與修改主機名稱的常用指令。
date: 2026-12-28
series: linux
order: 1
tags: [RHEL, Linux, nmcli, NetworkManager, Networking]
---

RHEL 8 之後網路由 NetworkManager 管理，直接改 `ifcfg` 檔案不一定會生效。建議統一用 `nmcli`（或文字介面的 `nmtui`）修改設定。下面的 IP 都是示意值。

## 先看目前的狀態

```bash
ip a                 # 介面與 IP
ip route             # 路由表（舊指令：route -n）
nmcli con show       # 連線設定檔（connection）與對應的裝置
nmcli dev show eth0  # 單一裝置的詳細資訊
```

`nmcli` 修改的對象是 **connection**（設定檔），名稱不一定等於裝置名稱，先用 `nmcli con show` 確認。

## 一、修改 IP 與閘道（不需重開機）

如果 VM 要換到另一個網段，先在 vCenter 把網卡**取消連線（uncheck Connected）**，改到新的 Port Group，再修改 OS 內的設定：

```bash
nmcli con mod eth0 ipv4.addresses 192.0.2.20/24
nmcli con mod eth0 ipv4.gateway 192.0.2.254
nmcli con mod eth0 ipv4.method manual

# 重新套用設定
nmcli con up eth0
```

改完後在 vCenter 把網卡**重新連線（check Connected）**，再確認：

```bash
ip a show eth0
ip route
ping -c 3 192.0.2.254
```

> 從遠端 SSH 修改 IP 時，`nmcli con up` 執行後連線就會中斷，建議從 VM 主控台操作。

## 二、新增第二張網卡（例如備份網路）

第二張網卡通常只用來連特定網段（備份、儲存、管理網路），**不要設定閘道**，否則會和主要網卡的預設路由衝突。

新增網卡後，NetworkManager 預設會用 DHCP，要改成手動：

```bash
nmcli con show   # 找到新網卡的 connection 名稱，例如 "Wired connection 1"

nmcli con mod "Wired connection 1" con-name eth1 \
  ipv4.addresses 198.51.100.20/24 ipv4.method manual ipv4.never-default yes
nmcli con up eth1
```

`ipv4.never-default yes` 可以確保這張網卡永遠不會成為預設路由。

## 三、新增或修改靜態路由

如果要透過第二張網卡連到其他網段，可以加上靜態路由：

```bash
# 新增（+ 表示附加，不會覆蓋既有路由）
nmcli con mod eth1 +ipv4.routes "203.0.113.0/24 198.51.100.254"

# 移除
nmcli con mod eth1 -ipv4.routes "203.0.113.0/24 198.51.100.254"

nmcli con up eth1
ip route
```

不熟指令的話，也可以用 `nmtui` → **Edit a connection** → 選擇網卡 → **Routing → Edit** 在介面上修改，存檔後同樣執行 `nmcli con up`。

## 四、確認 DNS

```bash
nmcli dev show | grep DNS
cat /etc/resolv.conf
```

`/etc/resolv.conf` 由 NetworkManager 產生，手動修改會被覆蓋。要改 DNS 請用：

```bash
nmcli con mod eth0 ipv4.dns "192.0.2.53 192.0.2.54"
nmcli con up eth0
```

## 五、修改主機名稱

```bash
hostnamectl status
sudo hostnamectl set-hostname app-01.example.com
```

立即生效，不需要重開機，重新登入後 prompt 就會顯示新的名稱。記得一併更新 DNS 紀錄，以及監控或 CMDB 中的主機名稱。
