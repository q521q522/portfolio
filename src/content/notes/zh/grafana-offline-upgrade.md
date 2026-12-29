---
title: Grafana 離線升級（Standalone 版）：用 custom.ini 讓升級只剩換檔案
description: Standalone 版 Grafana 的升級流程：備份程式與資料庫、替換檔案、保留 ldap.toml，以及為什麼不要直接修改 defaults.ini。另附改用 443 埠的做法。
date: 2026-12-29
series: monitoring
order: 1
tags: [Grafana, Upgrade, Offline, LDAP]
---

用 Standalone（tar.gz）版本安裝的 Grafana，升級就是「換一包新檔案」。真正會出問題的，是**設定檔**。

## 先講結論：不要改 defaults.ini

很多人（包括以前的我）習慣直接修改 `conf/defaults.ini`。升級時如果直接用舊的 `defaults.ini` 蓋掉新版，常會因為新版本新增或調整了設定項，導致**服務起不來**；不蓋又得把改過的地方一行一行搬過去。

Grafana 會先讀 `defaults.ini`，再用 **`conf/custom.ini`** 覆蓋。所以：

- `defaults.ini`：永遠用新版本附的，不手動修改。
- `custom.ini`：只寫**和預設不同**的設定，升級時原封不動保留。

一份典型的 `custom.ini`：

```ini
[paths]
plugins = /var/lib/grafana/plugins

[server]
domain = ops.example.com
root_url = %(protocol)s://%(domain)s/grafana/
serve_from_sub_path = true

[security]
allow_embedding = true

[auth.ldap]
enabled = true
config_file = /opt/grafana/conf/ldap.toml
```

如果以前改過 `defaults.ini`，可以用 diff 找出改了哪些，搬進 `custom.ini`：

```bash
diff <(grep -v '^;' /opt/grafana_bk/conf/defaults.ini) \
     <(grep -v '^;' /tmp/package/grafana-v<version>/conf/defaults.ini)
```

## 升級步驟

以下假設安裝在 `/opt/grafana`，資料放在 `/var/lib/grafana`。

### 1. 下載與上傳

到 Grafana 官網的下載頁，選 OSS 版本的 **Standalone Linux Binaries（64 Bit）**，傳到主機的暫存目錄：

```bash
mkdir -p /tmp/package && cd /tmp/package
tar -xzf grafana-<version>.linux-amd64.tar.gz
```

### 2. 備份程式與資料庫

```bash
sudo systemctl stop grafana
sudo cp -a /opt/grafana /opt/grafana_bk_$(date +%F)
sudo cp -a /var/lib/grafana/grafana.db /var/lib/grafana/grafana.db.bak_$(date +%F)
```

`grafana.db` 存放儀表板、使用者與資料來源設定，**一定要備份**：新版第一次啟動時會自動遷移資料庫結構，遷移後就無法直接給舊版使用。

### 3. 替換檔案，保留自訂設定

```bash
sudo rsync -a --delete \
  --exclude 'conf/custom.ini' --exclude 'conf/ldap.toml' \
  /tmp/package/grafana-v<version>/ /opt/grafana/
```

`--exclude` 的檔案不會被覆蓋，也不會被 `--delete` 刪掉。

### 4. 啟動與確認

```bash
sudo systemctl start grafana
journalctl -u grafana -e        # 看有沒有設定或遷移錯誤
curl -s http://localhost:3000/api/health
```

登入後確認版本號、LDAP 登入、常用儀表板與 Plugin 都正常。

## 回退

```bash
sudo systemctl stop grafana
sudo rm -rf /opt/grafana && sudo mv /opt/grafana_bk_<date> /opt/grafana
sudo cp -a /var/lib/grafana/grafana.db.bak_<date> /var/lib/grafana/grafana.db
sudo systemctl start grafana
```

## 補充：讓 Grafana 直接用 443 埠

在 `custom.ini` 設定：

```ini
[server]
protocol = https
http_port = 443
cert_file = /opt/grafana/certs/grafana.crt
cert_key = /opt/grafana/certs/grafana.key
```

Grafana 不是用 root 執行時，沒有權限綁定 1024 以下的埠，要另外給權限，例如在 systemd unit 加上 `AmbientCapabilities=CAP_NET_BIND_SERVICE`。更常見的做法是前面放一台 Nginx，見〈[Nginx 反向代理 Grafana 子路徑](/portfolio/notes/nginx-reverse-proxy-grafana/)〉。
