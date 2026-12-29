---
title: 用 Podman 部署 n8n：直接 HTTPS 與反向代理兩種做法，並交給 systemd 管理
description: 在離線環境用 Podman 跑 n8n：關閉對外連線的功能、直接提供 HTTPS 或放在 Nginx 子路徑後面、信任內部 CA，最後用 Quadlet 讓 systemd 管理容器。
date: 2026-12-29
series: container
order: 3
tags: [n8n, Podman, Quadlet, Nginx, Automation]
---

n8n 是開源的流程自動化工具，用拖拉的方式串接 API、Webhook 與排程。這篇用 Podman 部署，分成兩種常見的架構：

| 做法 | 適合情境 |
|---|---|
| n8n 直接提供 HTTPS | 只有 n8n 一個服務 |
| 放在 Nginx 子路徑後面（`/n8n/`） | 已經有統一入口，例如同時有 Grafana |

## 共用設定：離線環境關掉對外功能

```bash
-e N8N_DIAGNOSTICS_ENABLED=false            # 不送使用統計
-e N8N_VERSION_NOTIFICATIONS_ENABLED=false  # 不檢查新版本
-e N8N_TEMPLATES_ENABLED=false              # 不載入線上範本
-e N8N_COMMUNITY_PACKAGES_ENABLED=false     # 不允許安裝社群套件
```

這些功能都需要連外，在離線環境只會造成逾時與錯誤訊息。

### 信任內部 CA

n8n 要呼叫內部 HTTPS API 時，常見的寫法是 `NODE_TLS_REJECT_UNAUTHORIZED=0`，但那會**關閉所有憑證檢查**。改成讓 Node.js 額外信任內部 CA：

```bash
-v /etc/pki/n8n/internal-ca.crt:/certs/internal-ca.crt:ro,Z \
-e NODE_EXTRA_CA_CERTS=/certs/internal-ca.crt
```

### 資料目錄

用 `N8N_USER_FOLDER=/data` 把 n8n 的資料（流程、帳號、加密金鑰）集中放在 `/data/.n8n`，再掛上 volume。`:U` 是 Podman 的選項，會把 volume 的擁有者改成容器內的執行帳號，避免權限不足而無法寫入。

## 做法一：n8n 直接提供 HTTPS

```bash
podman volume create n8n_data
podman run -d --name n8n -p 5678:5678 \
  -v n8n_data:/data:U \
  -e N8N_USER_FOLDER=/data \
  -v /etc/pki/n8n:/certs:ro,Z \
  -e N8N_PROTOCOL=https \
  -e N8N_SSL_CERT=/certs/server.crt \
  -e N8N_SSL_KEY=/certs/server.key \
  -e NODE_EXTRA_CA_CERTS=/certs/internal-ca.crt \
  -e N8N_DIAGNOSTICS_ENABLED=false \
  -e N8N_VERSION_NOTIFICATIONS_ENABLED=false \
  -e N8N_TEMPLATES_ENABLED=false \
  -e N8N_COMMUNITY_PACKAGES_ENABLED=false \
  docker.io/n8nio/n8n:<version>
```

開啟 `https://n8n.example.com:5678/`。

## 做法二：放在 Nginx 的 /n8n/ 後面

n8n 本身用 HTTP，只綁在本機，由 Nginx 負責 HTTPS：

```bash
podman run -d --name n8n -p 127.0.0.1:5678:5678 \
  -v n8n_data:/data:U \
  -e N8N_USER_FOLDER=/data \
  -e N8N_PATH=/n8n/ \
  -e N8N_PROXY_HOPS=1 \
  -e WEBHOOK_URL=https://ops.example.com/n8n/ \
  -e N8N_EDITOR_BASE_URL=https://ops.example.com/n8n/ \
  ...（同上的離線設定） \
  docker.io/n8nio/n8n:<version>
```

- `WEBHOOK_URL`：n8n 產生 Webhook 網址時用的外部位址，沒設的話會產生 `http://localhost:5678/...` 這種外面連不到的網址。
- `N8N_PROXY_HOPS=1`：告訴 n8n 前面有一層代理，正確讀取使用者的 IP 與協定。
- 對外是 HTTPS，所以**不需要** `N8N_SECURE_COOKIE=false`；那只有在直接用 HTTP 連線時才需要。

Nginx 設定（n8n 編輯器使用 WebSocket）：

```nginx
location /n8n/ {
    proxy_pass http://127.0.0.1:5678/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

`proxy_pass` 結尾的 `/` 會把 `/n8n/` 前綴去掉再轉給 n8n，斜線的規則見〈[Nginx 反向代理 Grafana 子路徑](/portfolio/notes/nginx-reverse-proxy-grafana/)〉。不同版本對子路徑的處理可能不同，部署後用瀏覽器的開發者工具確認 JS、CSS 都有正確載入。

## 交給 systemd：Quadlet

`podman run -d` 啟動的容器，重開機後不會自己起來。用 Quadlet 寫成設定檔，讓 systemd 管理：

`/etc/containers/systemd/n8n.container`：

```ini
[Unit]
Description=n8n workflow automation

[Container]
Image=docker.io/n8nio/n8n:<version>
ContainerName=n8n
PublishPort=127.0.0.1:5678:5678
Volume=n8n_data:/data:U
Environment=N8N_USER_FOLDER=/data
Environment=N8N_PATH=/n8n/
Environment=N8N_PROXY_HOPS=1
Environment=WEBHOOK_URL=https://ops.example.com/n8n/
Environment=N8N_DIAGNOSTICS_ENABLED=false
Environment=N8N_VERSION_NOTIFICATIONS_ENABLED=false
Environment=N8N_TEMPLATES_ENABLED=false
Environment=N8N_COMMUNITY_PACKAGES_ENABLED=false

[Service]
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start n8n
systemctl status n8n
journalctl -u n8n -f
```

Quadlet 會自動產生 `n8n.service`，`[Install]` 區段讓它開機自動啟動。

## 離線取得映像

```bash
# 可連外的主機
podman pull docker.io/n8nio/n8n:<version>
podman save -o n8n.tar docker.io/n8nio/n8n:<version>
# 離線主機
podman load -i n8n.tar
```

有 Harbor 的話，推到私有倉庫統一管理會更好。

## 備份

資料（流程、帳號、加密金鑰）都在 `n8n_data` volume 裡：

```bash
podman volume export n8n_data -o n8n_data-$(date +%F).tar
```

**加密金鑰遺失，所有儲存的連線憑證都會無法解開**，請和資料一起備份。
