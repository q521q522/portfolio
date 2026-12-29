---
title: "Building Nginx Offline: Install, Upgrade, a systemd Unit, and Debugging a 500"
description: Compile Nginx from source on an offline host, register it with systemd, upgrade with the same build options, and trace a 500 Internal Server Error caused by permission denied.
date: 2026-12-29
series: linux
order: 6
tags: [Nginx, Linux, Offline, systemd]
---

When the repository's Nginx is too old or lacks a module, building from source is the direct route. Offline, the key is **having the build dependencies ready**.

## 1. Dependencies

```bash
sudo dnf install -y gcc make pcre2-devel zlib-devel openssl-devel
```

Without an internal repository, download the rpms outside with `dnf download --resolve` and bring them in; see the [Linux operations cheat sheet](/portfolio/en/notes/linux-cheatsheet/).

## 2. Build and install

Download the source from nginx.org and copy it to the host:

```bash
tar xzf nginx-<version>.tar.gz && cd nginx-<version>
./configure --prefix=/usr/local/nginx \
  --with-http_ssl_module \
  --with-http_v2_module \
  --with-http_stub_status_module
make && sudo make install
/usr/local/nginx/sbin/nginx -V
```

When `configure` fails, the message usually names the missing library, such as `the HTTP rewrite module requires the PCRE library`. Install the matching `-devel` package and run it again.

Create a service account and name it on the first line of `nginx.conf`:

```bash
sudo useradd -r -s /sbin/nologin nginx
# /usr/local/nginx/conf/nginx.conf
user nginx;
```

## 3. A systemd unit

`/etc/systemd/system/nginx.service`:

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

`ExecStartPre` checks the configuration first, so a syntax error stops the start cleanly instead of failing halfway.

## 4. Upgrading

**Build the new version with the same configure options as the old one**, copied from `configure arguments` in `nginx -V`:

```bash
/usr/local/nginx/sbin/nginx -V 2>&1 | grep 'configure arguments'
sudo cp -a /usr/local/nginx /usr/local/nginx.bak-$(date +%F)

tar xzf nginx-<new-version>.tar.gz && cd nginx-<new-version>
./configure <same options as before>
make && sudo make install
sudo /usr/local/nginx/sbin/nginx -t && sudo systemctl restart nginx
/usr/local/nginx/sbin/nginx -v
```

`make install` replaces the binary but **does not overwrite an existing `nginx.conf`** (the new default is saved as `nginx.conf.default`). A backup first is still the safe habit.

## 5. Debugging a 500 Internal Server Error

The page only says `500 Internal Server Error`; the reason is in the error log:

```bash
sudo tail -n 50 /usr/local/nginx/logs/error.log
```

A common one:

```text
open() "/usr/local/nginx/client_body_temp/0000000001" failed (13: Permission denied)
```

The workers run as `nginx`, but the `*_temp` folders were created by root during `make install`. **Fix the ownership of the temp folders only**; there is no need to open the whole prefix to 775:

```bash
sudo chown -R nginx:nginx /usr/local/nginx/*_temp
sudo systemctl restart nginx
```

The same applies to `proxy_temp`, which comes into play when proxying large requests or responses.
