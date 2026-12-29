---
title: 在 WSL 建立 Linux 工作環境：離線匯入 RHEL／Ubuntu、Proxy 與 ansible.cfg 被忽略
description: 在只能用 Windows 的工作機上裝 WSL 2，離線匯入 RHEL 或 Ubuntu，設定 proxy，並解決在 /mnt/c 底下執行 Ansible 時 ansible.cfg 被忽略的問題。
date: 2026-12-29
series: automation
order: 7
tags: [WSL, Windows, RHEL, Ubuntu, Ansible]
---

工作機只能用 Windows、又需要 Linux 指令與 Ansible 時，WSL 2 是很方便的選擇。這篇整理安裝、離線匯入發行版、proxy，以及一個很常見的坑：**Ansible 不讀你的 ansible.cfg**。

## 1. 啟用 WSL 2

用系統管理員開 PowerShell：

```powershell
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart
# 重新開機後
wsl --set-default-version 2
```

可以連外的話，`wsl --install` 一行就能完成。離線環境則需要手動下載 WSL 的安裝套件，再執行安裝。

## 2. 離線匯入發行版

WSL 可以直接匯入一個 rootfs 壓縮檔，不需要 Microsoft Store：

```powershell
# RHEL：從 Red Hat Customer Portal 下載 WSL 用的映像（需要訂閱帳號）
wsl --import rhel9 D:\WSL\rhel9 D:\packages\rhel-9-x86_64-wsl2.tar.gz

# Ubuntu：下載官方提供的 WSL rootfs
wsl --import ubuntu D:\WSL\ubuntu D:\packages\ubuntu-wsl-rootfs.tar.gz
```

匯入的發行版預設用 **root** 登入。在發行版內建立一般帳號，並在 `/etc/wsl.conf` 指定預設帳號：

```ini
[user]
default = ops
```

## 3. 常用管理指令

```powershell
wsl -l -v                 # 列出已安裝的發行版與 WSL 版本
wsl -d rhel9              # 進入指定發行版
wsl --shutdown            # 停止全部（改完 wsl.conf 後要做）
wsl --unregister rhel9    # 移除發行版，裡面的資料會一起刪除
```

從檔案總管存取 WSL 的檔案：在網址列輸入 `\\wsl$`。

## 4. 設定 proxy

```bash
# ~/.bashrc
export http_proxy="http://proxy.example.com:3128"
export https_proxy="http://proxy.example.com:3128"
export no_proxy="localhost,127.0.0.1,.example.com"
```

套件管理工具另外設定：

```bash
# Ubuntu：/etc/apt/apt.conf.d/95proxy
Acquire::http::Proxy "http://proxy.example.com:3128";
Acquire::https::Proxy "http://proxy.example.com:3128";
# RHEL：/etc/dnf/dnf.conf 的 [main] 區段
proxy=http://proxy.example.com:3128
```

各設定檔的差異見〈[Linux 的 Proxy 設定](/portfolio/notes/linux-proxy-settings/)〉。

## 5. 在 /mnt/c 執行 Ansible，ansible.cfg 被忽略

把專案放在 Windows 的目錄（例如 `/mnt/c/Users/<user>/Documents/ansible`），執行時會看到：

```text
[WARNING]: Ansible is being run in a world writable directory
(/mnt/c/Users/<user>/Documents/ansible), ignoring it as an ansible.cfg source.
```

**原因**：WSL 預設掛載 Windows 磁碟時不保留 Linux 權限，所有檔案看起來都是 777。Ansible 為了安全，**不讀放在人人可寫目錄裡的 ansible.cfg**，所以裡面的 inventory、roles_path 等設定都沒生效。

解法依推薦順序：

1. **把專案放在 Linux 檔案系統裡**（例如 `~/ansible`），權限正常，讀寫速度也比 `/mnt/c` 快很多。
2. **讓 /mnt/c 支援 Linux 權限**。在 `/etc/wsl.conf` 加上：

   ```ini
   [automount]
   options = "metadata,umask=022,fmask=011"
   ```

   執行 `wsl --shutdown` 後重新進入，再把目錄權限改好：`chmod 755 ~/…/ansible`。想先測試，也可以暫時重新掛載：`sudo umount /mnt/c && sudo mount -t drvfs C: /mnt/c -o metadata`。
3. **用環境變數明確指定**：`export ANSIBLE_CONFIG=/path/to/ansible.cfg`。

> 注意：放在 C 槽根目錄的資料夾受 Windows 保護，權限改不了，請放在使用者目錄底下。
