---
title: 用 rsyslog 把檔案日誌集中轉送：imfile、依主機分目錄與 logrotate
description: 應用程式只會寫文字檔時，用 rsyslog 的 imfile 讀檔並轉送到集中主機，依來源主機分目錄存放，並設定 logrotate 避免空間被吃光。
date: 2026-12-29
series: monitoring
order: 4
tags: [rsyslog, Syslog, Logging, logrotate, Linux]
---

不是每個應用程式都會送 syslog，很多只會把日誌寫成文字檔。這時不一定要另外裝 agent，RHEL 內建的 **rsyslog** 就能「讀檔 → 轉送 → 集中存放」。

```text
[Client] /var/log/myapp/*.log ──imfile──▶ rsyslog ──TCP 514──▶ [Server] /var/log/remote/<主機>/app.log
```

集中之後，可以再交給 Filebeat、Logstash 等工具送進搜尋平台。

## 一、Server 端（接收）

### 1. 開啟接收

建立 `/etc/rsyslog.d/10-receiver.conf`：

```text
module(load="imtcp")
input(type="imtcp" port="514")

# 也要收 UDP 的話
module(load="imudp")
input(type="imudp" port="514")
```

**建議用 TCP**：UDP 不保證送達，網路一忙就會掉資料，而且不會有任何錯誤訊息。

### 2. 依來源主機分目錄存放

同一個檔案中：

```text
template(name="PerHostApp" type="string"
         string="/var/log/remote/%HOSTNAME%/app.log")

if $programname == 'app_log' then {
  action(type="omfile" dynaFile="PerHostApp")
  stop
}
```

- `%HOSTNAME%` 會換成送出日誌的主機名稱，每台主機自動有自己的目錄。
- `stop` 讓這些訊息不要再寫進本機的 `/var/log/messages`。

### 3. 防火牆與重啟

```bash
sudo rsyslogd -N1                       # 先檢查設定語法
sudo firewall-cmd --permanent --add-port=514/tcp --add-port=514/udp
sudo firewall-cmd --reload
sudo systemctl restart rsyslog
```

## 二、Client 端（送出）

建立 `/etc/rsyslog.d/20-app-forward.conf`：

```text
module(load="imfile")

input(type="imfile"
      File="/var/log/myapp/*.log"
      Tag="app_log:"
      Facility="local5")

local5.* action(type="omfwd" target="logs.example.com" port="514" protocol="tcp"
                queue.type="LinkedList" queue.filename="fwd_app"
                action.resumeRetryCount="-1")
```

- `Tag` 要和 Server 端判斷的 `$programname` 對得上（冒號前面那段）。
- `queue.*` 讓 Server 暫時連不上時，訊息先存在本機佇列，恢復後再送，不會遺失。
- 檔案要讓 rsyslog 讀得到：目錄要有執行權限，檔案至少 644。
- **不要監控 `/tmp`**：系統會定期清理，部分服務還有自己的私有 `/tmp`。

```bash
sudo rsyslogd -N1 && sudo systemctl restart rsyslog
```

## 三、測試

```bash
# Client
echo "hello rsyslog $(date)" | sudo tee -a /var/log/myapp/test.log
# Server
sudo tail -f /var/log/remote/*/app.log
```

沒有收到時依序檢查：Client 的 `journalctl -u rsyslog` 有沒有錯誤 → Server 有沒有在聽（`ss -lntp | grep 514`）→ 中間的防火牆。

## 四、logrotate：別讓 Server 空間爆掉

集中主機會收到所有人的日誌，一定要設定輪替。建立 `/etc/logrotate.d/remote-app`：

```text
/var/log/remote/*/app.log {
    daily
    rotate 7
    compress
    missingok
    notifempty
    sharedscripts
    postrotate
        /usr/bin/systemctl kill -s HUP rsyslog.service >/dev/null 2>&1 || true
    endscript
}
```

```bash
sudo logrotate -d /etc/logrotate.d/remote-app   # 試跑，不會真的動檔案
```

`postrotate` 送 HUP 讓 rsyslog 重新開檔，否則它會繼續寫進已經被改名的舊檔。
