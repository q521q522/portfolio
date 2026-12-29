---
title: 限制 SSH 來源與金鑰登入：firewalld、iptables，到 Windows OpenSSH
description: 用 firewalld 的 zone 或 rich rule 只允許管理網段連 SSH，iptables 的基本操作，以及從 Linux 用金鑰登入 Linux 與 Windows OpenSSH（含 administrators_authorized_keys 的坑）。
date: 2026-12-29
series: linux
order: 10
tags: [Linux, firewalld, SSH, Windows, Security]
---

SSH 是主機最重要的管理入口，基本功有兩個：**限制誰可以連**，以及**用金鑰取代密碼**。

## 一、firewalld 基本操作

```bash
sudo firewall-cmd --get-active-zones
sudo firewall-cmd --zone=public --list-all
sudo firewall-cmd --permanent --zone=public --add-port=443/tcp
sudo firewall-cmd --reload
```

- 不加 `--permanent`：立即生效，但重新載入或重開機後就消失，適合測試。
- 加 `--permanent`：寫進設定檔，要 `--reload` 才會生效。

## 二、只允許管理網段連 SSH

### 做法 A：建立專用 zone（推薦）

```bash
sudo firewall-cmd --permanent --new-zone=admin
sudo firewall-cmd --permanent --zone=admin --add-source=192.0.2.0/28
sudo firewall-cmd --permanent --zone=admin --add-service=ssh
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
```

來源 IP 符合 `admin` zone 的連線，套用 `admin` 的規則（允許 SSH）；其他人落在 `public`，已經沒有 SSH。規則清楚，之後要加管理 IP 也只要多一行 `--add-source`。

### 做法 B：rich rule

```bash
sudo firewall-cmd --permanent --zone=public \
  --add-rich-rule='rule family="ipv4" source address="192.0.2.10" service name="ssh" accept'
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
sudo firewall-cmd --zone=public --list-rich-rules
```

> **順序很重要**：先加允許規則、確認從管理 IP 連得上，**最後**才移除原本的 ssh 服務。最好保留一個已經登入的視窗，或確認有 VM console 可以用，避免把自己鎖在外面。

規則也可以直接寫在 `/etc/firewalld/zones/public.xml`：

```xml
<rule family="ipv4">
  <source address="192.0.2.10"/>
  <service name="ssh"/>
  <accept/>
</rule>
```

## 三、iptables（較舊的主機）

```bash
sudo iptables -L INPUT -n --line-numbers                         # 列出規則與行號
sudo iptables -I INPUT 1 -p tcp --dport 22 -s 192.0.2.10 -j ACCEPT   # 插到第一行
sudo iptables -A INPUT -p tcp --dport 22 -j REJECT                # 加到最後
sudo iptables -D INPUT 3                                          # 刪除第 3 行
sudo iptables-save | sudo tee /etc/sysconfig/iptables             # 保存
```

iptables 依序比對，**第一條符合的規則就決定結果**，所以允許規則要放在拒絕規則前面。

> 以前常用的 `/etc/hosts.allow`、`/etc/hosts.deny`（TCP Wrappers）在 RHEL 8 以後**已經不支援**，設定了也不會有效果。

## 四、金鑰登入：Linux 到 Linux

```bash
ssh-keygen -t ed25519 -C "ops@workstation"
ssh-copy-id ops@192.0.2.20
ssh ops@192.0.2.20
```

登不進去時，先檢查遠端的權限：

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

並確認 `/etc/ssh/sshd_config` 的 `PubkeyAuthentication yes`。全部改用金鑰後，可以再設定 `PasswordAuthentication no`。

指定使用某一把金鑰：`ssh -i ~/.ssh/other_key ops@192.0.2.20`。

## 五、金鑰登入：Linux 到 Windows OpenSSH

Windows 10／Server 2019 以後內建 OpenSSH Server：

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
```

離線環境要準備 Windows 的「選用功能」安裝來源。

公鑰要放哪裡，**取決於帳號是不是系統管理員**，這是最常卡住的地方：

| 帳號 | 公鑰檔案 |
|---|---|
| 一般使用者 | `%USERPROFILE%\.ssh\authorized_keys` |
| Administrators 群組成員 | `C:\ProgramData\ssh\administrators_authorized_keys` |

管理員帳號就算把公鑰放在自己的 `.ssh` 底下也**不會生效**。放進 `administrators_authorized_keys` 後，還要把檔案權限限縮到只有 Administrators 與 SYSTEM：

```powershell
icacls.exe "C:\ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Restart-Service sshd
```

然後從 Linux 測試：`ssh <user>@192.0.2.30`。
