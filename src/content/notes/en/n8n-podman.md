---
title: "Running n8n with Podman: Direct HTTPS or Behind a Reverse Proxy, Managed by systemd"
description: "Run n8n with Podman offline: switch off features that call out, serve HTTPS directly or sit behind an Nginx sub-path, trust the internal CA, and let systemd manage the container through Quadlet."
date: 2026-12-29
series: container
order: 3
tags: [n8n, Podman, Quadlet, Nginx, Automation]
---

n8n is an open-source workflow automation tool that wires up APIs, webhooks and schedules with drag and drop. This note deploys it with Podman in two common layouts:

| Layout | When it fits |
|---|---|
| n8n serves HTTPS itself | n8n is the only service |
| Behind an Nginx sub-path (`/n8n/`) | There is already a shared entry, for example alongside Grafana |

## Shared settings: switch off what calls out

```bash
-e N8N_DIAGNOSTICS_ENABLED=false            # no usage statistics
-e N8N_VERSION_NOTIFICATIONS_ENABLED=false  # no version checks
-e N8N_TEMPLATES_ENABLED=false              # no online templates
-e N8N_COMMUNITY_PACKAGES_ENABLED=false     # no community packages
```

All of these need internet access; offline they only produce timeouts and errors.

### Trust the internal CA

When n8n calls internal HTTPS APIs, people often set `NODE_TLS_REJECT_UNAUTHORIZED=0`, but that **turns off every certificate check**. Have Node.js trust the internal CA instead:

```bash
-v /etc/pki/n8n/internal-ca.crt:/certs/internal-ca.crt:ro,Z \
-e NODE_EXTRA_CA_CERTS=/certs/internal-ca.crt
```

### Data folder

`N8N_USER_FOLDER=/data` keeps n8n's data (workflows, accounts, the encryption key) under `/data/.n8n`, with a volume mounted there. `:U` is a Podman option that hands the volume to the user the container runs as, so n8n can write to it.

## Layout 1: n8n serves HTTPS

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

Open `https://n8n.example.com:5678/`.

## Layout 2: behind Nginx at /n8n/

n8n speaks plain HTTP on localhost only, and Nginx handles HTTPS:

```bash
podman run -d --name n8n -p 127.0.0.1:5678:5678 \
  -v n8n_data:/data:U \
  -e N8N_USER_FOLDER=/data \
  -e N8N_PATH=/n8n/ \
  -e N8N_PROXY_HOPS=1 \
  -e WEBHOOK_URL=https://ops.example.com/n8n/ \
  -e N8N_EDITOR_BASE_URL=https://ops.example.com/n8n/ \
  ... (the offline settings above) \
  docker.io/n8nio/n8n:<version>
```

- `WEBHOOK_URL`: the external address n8n uses when it builds webhook URLs. Without it you get `http://localhost:5678/...`, which nothing outside can reach.
- `N8N_PROXY_HOPS=1`: tells n8n there is one proxy in front, so it reads the client IP and protocol correctly.
- Users connect over HTTPS, so `N8N_SECURE_COOKIE=false` is **not needed**; that is only for direct plain-HTTP access.

Nginx (the n8n editor uses WebSocket):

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

The trailing `/` in `proxy_pass` strips the `/n8n/` prefix before forwarding; the slash rules are in [Nginx in front of Grafana on a sub-path](/portfolio/en/notes/nginx-reverse-proxy-grafana/). Versions differ in how they handle sub-paths, so after deploying, use the browser developer tools to confirm the JS and CSS load.

## Hand it to systemd: Quadlet

A container started with `podman run -d` does not come back after a reboot. Describe it with Quadlet and systemd manages it:

`/etc/containers/systemd/n8n.container`:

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

Quadlet generates `n8n.service`, and the `[Install]` section starts it at boot.

## Getting the image offline

```bash
# Connected host
podman pull docker.io/n8nio/n8n:<version>
podman save -o n8n.tar docker.io/n8nio/n8n:<version>
# Offline host
podman load -i n8n.tar
```

If you run Harbor, pushing the image to the private registry is even better.

## Backup

Workflows, accounts and the encryption key all live in the `n8n_data` volume:

```bash
podman volume export n8n_data -o n8n_data-$(date +%F).tar
```

**Lose the encryption key and every stored credential becomes unreadable**, so back it up with the data.
