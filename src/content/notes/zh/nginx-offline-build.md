---
title: Nginx 離線編譯安裝、升級與 systemd 服務，以及 500 錯誤的排查
description: 在離線主機從原始碼編譯 Nginx、註冊成 systemd 服務，用相同參數升級版本，並排查 permission denied 造成的 500 Internal Server Error。
date: 2026-12-29
series: linux
order: 6
tags: [Nginx, Linux, Offline, systemd]
---

套件庫的 Nginx 版本太舊、或需要特定模組時，從原始碼編譯是最直接的方法。離線環境的重點是：**先把編譯需要的套件準備好**。

## 1. 準備依賴

```bash
sudo dnf install -y gcc make pcre2-devel zlib-devel openssl-devel
```

沒有內部套件庫時，可以在外面用 `dnf download --resolve` 下載 rpm 再帶進來，見〈[Linux 維運常用指令小抄](/portfolio/notes/linux-cheatsheet/)〉。

## 2. 編譯與安裝

到 nginx.org 下載原始碼，傳到主機：

```bash
tar xzf nginx-<version>.tar.gz && cd nginx-<version>
./configure --prefix=/usr/local/nginx \
  --with-http_ssl_module \
  --with-http_v2_module \
  --with-http_stub_status_module
make && sudo make install
/usr/local/nginx/sbin/nginx -V
```

`configure` 出錯時，訊息通常會直接寫缺哪個函式庫，例如 `the HTTP rewrite module requires the PCRE library`，補裝對應的 `-devel` 套件再重跑。

建立執行用的帳號，並在 `nginx.conf` 第一行指定：

```bash
sudo useradd -r -s /sbin/nologin nginx
# /usr/local/nginx/conf/nginx.conf
user nginx;
```

## 3. 註冊成 systemd 服務

`/etc/systemd/system/nginx.service`：

```ini
[Unit]
Description=nginx web server
After=network-online.target
Wants=network-online.target

[Service]
Type=forking
PIDFile=/usr/local/nginx/logs/nginx.pid
ExecStartPre=/usr/local/nginx/sbin/nginx -t
ExecStart=/usr/local/nginx/sbin/nginx
ExecReload=/usr/local/nginx/sbin/nginx -s reload
ExecStop=/usr/local/nginx/sbin/nginx -s quit
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nginx
curl -I http://localhost/
sudo firewall-cmd --permanent --add-service=http --add-service=https && sudo firewall-cmd --reload
```

`ExecStartPre` 先檢查設定檔，語法錯誤時服務根本不會啟動，比啟動到一半才失敗好查。

## 4. 升級版本

**用和舊版相同的 configure 參數編譯新版**，參數從 `nginx -V` 的 `configure arguments` 複製：

```bash
/usr/local/nginx/sbin/nginx -V 2>&1 | grep 'configure arguments'
sudo cp -a /usr/local/nginx /usr/local/nginx.bak-$(date +%F)

tar xzf nginx-<new-version>.tar.gz && cd nginx-<new-version>
./configure <和舊版相同的參數>
make && sudo make install
sudo /usr/local/nginx/sbin/nginx -t && sudo systemctl restart nginx
/usr/local/nginx/sbin/nginx -v
```

`make install` 會換掉執行檔，**不會覆蓋已存在的 `nginx.conf`**（新的預設檔會另存為 `nginx.conf.default`），不過還是先備份比較安心。

## 5. 排查：500 Internal Server Error

畫面只看到 `500 Internal Server Error`，原因都寫在 error log：

```bash
sudo tail -n 50 /usr/local/nginx/logs/error.log
```

常見的一種：

```text
open() "/usr/local/nginx/client_body_temp/0000000001" failed (13: Permission denied)
```

Nginx 的 worker 用 `nginx` 帳號執行，但 `*_temp` 目錄是用 root 編譯安裝時建立的。**只把 temp 目錄的擁有者改對就好**，不需要把整個安裝目錄開放成 775：

```bash
sudo chown -R nginx:nginx /usr/local/nginx/*_temp
sudo systemctl restart nginx
```

反向代理大檔案或大回應時，也會用到 `proxy_temp`，同樣適用。
