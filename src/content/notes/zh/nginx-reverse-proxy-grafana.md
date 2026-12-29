---
title: Nginx 反向代理 Grafana 子路徑：root_url、serve_from_sub_path 與 proxy_pass 斜線
description: 用一個 HTTPS 入口把 /grafana/ 轉給 Grafana、/api/ 轉給後端 API。重點是 Grafana 設定與 proxy_pass 的斜線要搭配一致，否則會出現重新導向迴圈或靜態檔 404。
date: 2026-12-29
series: linux
order: 7
tags: [Nginx, Grafana, Reverse Proxy, HTTPS]
---

把多個服務收在同一個 HTTPS 入口後面，使用者只要記一個網址，憑證也只要管一份：

```text
https://ops.example.com/grafana/  → Grafana（127.0.0.1:3000）
https://ops.example.com/api/      → 後端 API（192.0.2.30:5000）
```

## 1. 先確認 Nginx 有 SSL 模組

```bash
/usr/local/nginx/sbin/nginx -V 2>&1 | grep -o with-http_ssl_module
```

沒有輸出就要重新編譯，見〈[Nginx 離線編譯安裝](/portfolio/notes/nginx-offline-build/)〉。

## 2. Nginx 設定

```nginx
server {
    listen 80;
    server_name ops.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name ops.example.com;
    ssl_certificate     /etc/nginx/ssl/ops.crt;
    ssl_certificate_key /etc/nginx/ssl/ops.key;

    # Grafana：保留 /grafana/ 前綴，交給 Grafana 自己處理
    location /grafana/ {
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_pass http://127.0.0.1:3000;
    }

    # Grafana Live 使用 WebSocket
    location /grafana/api/live/ {
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_pass http://127.0.0.1:3000;
    }

    # API：去掉 /api/ 前綴再轉送
    location /api/ {
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_ssl_trusted_certificate /etc/nginx/ssl/internal-ca.crt;
        proxy_ssl_verify on;
        proxy_pass https://192.0.2.30:5000/;
    }

    location / {
        return 404;
    }
}
```

## 3. proxy_pass 的斜線

這是最容易搞混的地方：

| 寫法 | 請求 `/api/users` 轉送成 |
|---|---|
| `proxy_pass https://192.0.2.30:5000;`（沒有路徑） | `/api/users`，原封不動 |
| `proxy_pass https://192.0.2.30:5000/;`（有 `/`） | `/users`，`location` 的前綴被換掉 |

所以 `/api/` 用有斜線的寫法去掉前綴，不需要再寫 `rewrite`；Grafana 則用沒有路徑的寫法，把前綴留給 Grafana。

## 4. Grafana 設定要搭配

在 `custom.ini`（見〈[Grafana 離線升級](/portfolio/notes/grafana-offline-upgrade/)〉）：

```ini
[server]
domain = ops.example.com
root_url = %(protocol)s://%(domain)s/grafana/
serve_from_sub_path = true
```

兩種一致的組合，**選一種就好**：

| Grafana | Nginx |
|---|---|
| `serve_from_sub_path = true` | `proxy_pass http://127.0.0.1:3000;`（保留前綴） |
| `serve_from_sub_path = false` | `proxy_pass http://127.0.0.1:3000/;`（去掉前綴） |

兩邊不一致的典型症狀：

- 一直被導回登入頁、或出現重新導向迴圈。
- 畫面顯示 *Grafana has failed to load its application files*，因為 JS、CSS 的路徑錯了。

## 5. 套用與驗證

```bash
sudo /usr/local/nginx/sbin/nginx -t
sudo systemctl reload nginx
curl -kI https://ops.example.com/grafana/login     # 200
curl -kI https://ops.example.com/api/health       # 看後端回應
```

另外確認防火牆：Nginx 主機開 443，Grafana 的 3000 埠只需要讓本機連，不必對外開放。
