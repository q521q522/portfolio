---
title: Linux 維運常用指令小抄：系統、套件、Java、磁碟、帳號安全與 VM 範本
description: 平常最常查的指令整理在一起：系統與使用者、套件查詢與離線下載、Java 版本切換、磁碟用量與 NFS 掛載、登入失敗鎖定、檔案雜湊，以及製作 Linux VM 範本前的清理步驟。
date: 2026-12-29
series: linux
order: 11
tags: [Linux, RHEL, dnf, Cheatsheet, VM Template]
---

這篇是給自己的速查表，指令以 RHEL 8／9 為主。

## 系統與使用者

```bash
cat /etc/os-release                  # OS 版本
hostnamectl                          # 主機名稱、核心版本
sudo hostnamectl set-hostname app01.example.com

getent passwd | cut -d: -f1          # 所有帳號
sudo useradd -m ops && sudo passwd ops
sudo usermod -aG wheel ops           # 加入 wheel 群組，取得 sudo 權限
sudo userdel -r olduser              # 刪除帳號與家目錄
sudo usermod -l newname oldname      # 改帳號名稱
sudo usermod -m -d <new-home> newname   # 搬移家目錄
sudo groupmod -n newname oldname     # 改群組名稱
```

修改 sudo 權限一律用 `visudo`，它會先檢查語法，避免改壞後誰都不能 sudo。

## 套件

```bash
rpm -qa | grep <name>                # 已安裝的套件
rpm -qi <package>                    # 套件資訊
rpm -ql <package>                    # 套件裝了哪些檔案
rpm -qf /usr/bin/<command>           # 這個檔案屬於哪個套件
dnf list <package> --showduplicates  # 套件庫中所有可用版本
dnf repoquery --repoid=<repo-id> <name>   # 只查某個套件庫
dnf update --exclude=kernel*         # 更新但不動核心
```

安裝遇到相依衝突時：

| 參數 | 作用 |
|---|---|
| `--allowerasing` | 允許移除衝突的套件來完成安裝 |
| `--nobest` | 最新版裝不了時，改用可以裝的版本 |
| `dnf module reset <module>` | 重設模組串流，處理 module 衝突 |

### 離線下載套件與依賴

在可連外、版本相同的主機：

```bash
dnf download <package> --resolve --destdir ./rpms
```

帶到離線主機安裝：

```bash
sudo dnf install ./rpms/*.rpm
```

## Java 版本切換

```bash
dnf search openjdk
sudo dnf install java-17-openjdk
sudo alternatives --config java      # 選擇預設版本
java -version

readlink -f "$(which java)"          # 實際的執行檔位置
java -XshowSettings:properties -version 2>&1 | grep java.home
ls /usr/lib/jvm/
```

需要 `JAVA_HOME` 時，用上面找到的路徑寫進 `/etc/profile.d/java.sh`。換 Java 版本後，記得之前匯入的憑證要重新處理，見〈[PKIX path building failed](/portfolio/notes/java-pkix-truststore/)〉。

## 磁碟

```bash
df -hT                                       # 各檔案系統用量
du -xh --max-depth=1 /opt | sort -rh | head -20   # 找出最大的子目錄
du -sh /opt/* | sort -rh                     # 目錄與檔案都列
```

擴充磁碟見〈[LVM 擴充磁碟](/portfolio/notes/linux-lvm-extend-disk/)〉。

### 掛載 NFS

```bash
sudo mkdir -p /data
sudo mount -t nfs 192.0.2.40:/export/data /data
# /etc/fstab
192.0.2.40:/export/data  /data  nfs  defaults,_netdev,nofail  0 0
sudo mount -a && df -h /data
```

`_netdev` 讓系統等網路起來後才掛載；`nofail` 讓 NFS 伺服器掛掉時，主機還是能正常開機。

## 帳號安全

RHEL 8 以後，登入失敗鎖定改用 **pam_faillock**（以前的 `pam_tally2` 已移除）：

```bash
sudo authselect enable-feature with-faillock
# /etc/security/faillock.conf
deny = 5
unlock_time = 300
faillock --user ops                  # 查看失敗次數
sudo faillock --user ops --reset     # 解鎖
```

密碼複雜度寫在 `/etc/security/pwquality.conf`：

```ini
minlen = 12
dcredit = -1
ucredit = -1
lcredit = -1
```

## 檔案雜湊

下載安裝檔後，和官方公布的雜湊值比對：

```bash
sha256sum nginx-<version>.tar.gz
```

```powershell
Get-FileHash -Algorithm SHA256 .\installer.exe | Format-List
```

## 測試用的萬用 DNS

實驗環境需要「有網域名稱」才能測試（例如憑證、反向代理），又不想改 DNS 時，`nip.io` 這類服務會把 `192.0.2.10.nip.io` 直接解析成 `192.0.2.10`。前提是主機查得到外部 DNS，正式環境請用自己的 DNS。

## 製作 Linux VM 範本前的清理

讓從範本複製出來的 VM 不會共用同一組識別資訊。在範本 VM 上，最後一次關機前執行：

```bash
sudo subscription-manager unregister && sudo subscription-manager clean   # 有註冊時
sudo dnf clean all

sudo systemctl stop rsyslog auditd
sudo logrotate -f /etc/logrotate.conf
sudo rm -f /var/log/*-???????? /var/log/*.gz
sudo truncate -s 0 /var/log/audit/audit.log /var/log/wtmp /var/log/lastlog

sudo truncate -s 0 /etc/machine-id                 # 開機時重新產生
sudo rm -f /var/lib/dbus/machine-id
sudo rm -f /etc/ssh/ssh_host_*                     # 開機時重新產生 host key
sudo rm -rf /tmp/* /var/tmp/*
sudo rm -rf /root/.ssh /root/anaconda-ks.cfg
history -c && sudo poweroff
```

- **machine-id 與 SSH host key 一定要清**：不清的話，所有 VM 的 DHCP 識別、日誌主機識別與 SSH 指紋都會一樣。
- 網路設定交給 vCenter 的自訂規格（Customization Specification）在複製時重新設定，範本上不要留固定 IP。
- 已經複製出來、卻沒經過自訂的 VM，至少要改主機名稱，並重新產生網路連線的 UUID：

```bash
sudo hostnamectl set-hostname app02.example.com
sudo nmcli connection modify ens192 connection.uuid "$(uuidgen)"   # 部分版本不允許直接改，可刪除後重建連線
```
