---
title: "Nginx in Front of Grafana on a Sub-Path: root_url, serve_from_sub_path and the proxy_pass Slash"
description: One HTTPS entry sends /grafana/ to Grafana and /api/ to a backend API. Grafana's settings and the slash in proxy_pass must agree, or you get redirect loops or 404s on static files.
date: 2026-12-29
series: linux
order: 7
tags: [Nginx, Grafana, Reverse Proxy, HTTPS]
---

Putting several services behind one HTTPS entry means one address for users and one certificate to manage:

```text
https://ops.example.com/grafana/  → Grafana (127.0.0.1:3000)
https://ops.example.com/api/      → backend API (192.0.2.30:5000)
```

## 1. Check that Nginx has the SSL module

```bash
/usr/local/nginx/sbin/nginx -V 2>&1 | grep -o with-http_ssl_module
```

No output means a rebuild; see [Building Nginx offline](/portfolio/en/notes/nginx-offline-build/).

## 2. Nginx configuration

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

    # Grafana: keep the /grafana/ prefix and let Grafana handle it
    location /grafana/ {
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_pass http://127.0.0.1:3000;
    }

    # Grafana Live uses WebSocket
    location /grafana/api/live/ {
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_pass http://127.0.0.1:3000;
    }

    # API: strip the /api/ prefix before forwarding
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

## 3. The slash in proxy_pass

This is where people get confused:

| Directive | A request for `/api/users` becomes |
|---|---|
| `proxy_pass https://192.0.2.30:5000;` (no path) | `/api/users`, unchanged |
| `proxy_pass https://192.0.2.30:5000/;` (with `/`) | `/users`, the `location` prefix replaced |

So `/api/` uses the slash form to drop the prefix, with no `rewrite` needed, and Grafana uses the no-path form so the prefix reaches Grafana.

## 4. Matching Grafana settings

In `custom.ini` (see [Upgrading standalone Grafana offline](/portfolio/en/notes/grafana-offline-upgrade/)):

```ini
[server]
domain = ops.example.com
root_url = %(protocol)s://%(domain)s/grafana/
serve_from_sub_path = true
```

There are two consistent pairs; **pick one**:

| Grafana | Nginx |
|---|---|
| `serve_from_sub_path = true` | `proxy_pass http://127.0.0.1:3000;` (keep the prefix) |
| `serve_from_sub_path = false` | `proxy_pass http://127.0.0.1:3000/;` (strip the prefix) |

Typical symptoms when the two disagree:

- Endless redirects back to the login page.
- *Grafana has failed to load its application files*, because the JS and CSS paths are wrong.

## 5. Apply and verify

```bash
sudo /usr/local/nginx/sbin/nginx -t
sudo systemctl reload nginx
curl -kI https://ops.example.com/grafana/login     # 200
curl -kI https://ops.example.com/api/health       # backend response
```

Also check the firewall: open 443 on the Nginx host; Grafana's port 3000 only needs local access.
