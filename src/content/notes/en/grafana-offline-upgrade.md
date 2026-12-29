---
title: "Upgrading Standalone Grafana Offline: custom.ini Turns It into a File Swap"
description: "The upgrade flow for standalone Grafana: back up the program and database, swap the files, keep ldap.toml, and why you should never edit defaults.ini. Plus running on port 443."
date: 2026-12-29
series: monitoring
order: 1
tags: [Grafana, Upgrade, Offline, LDAP]
---

For Grafana installed from the standalone tar.gz, an upgrade means "drop in a new set of files". What actually breaks is **configuration**.

## The short version: do not edit defaults.ini

Many people (me included, once) edit `conf/defaults.ini` directly. Copy the old `defaults.ini` over a new release and the service may **fail to start**, because new versions add or change settings. Do not copy it, and you have to move every change across by hand.

Grafana reads `defaults.ini` first, then overrides it with **`conf/custom.ini`**. So:

- `defaults.ini`: always the one from the new release, never edited.
- `custom.ini`: only the settings that **differ** from the defaults, kept untouched across upgrades.

A typical `custom.ini`:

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

If you edited `defaults.ini` in the past, diff it to see what changed and move those lines into `custom.ini`:

```bash
diff <(grep -v '^;' /opt/grafana_bk/conf/defaults.ini) \
     <(grep -v '^;' /tmp/package/grafana-v<version>/conf/defaults.ini)
```

## Upgrade steps

This assumes Grafana lives in `/opt/grafana` with data in `/var/lib/grafana`.

### 1. Download and upload

On the Grafana download page, pick the OSS **Standalone Linux Binaries (64 Bit)** and copy them to a staging folder:

```bash
mkdir -p /tmp/package && cd /tmp/package
tar -xzf grafana-<version>.linux-amd64.tar.gz
```

### 2. Back up the program and database

```bash
sudo systemctl stop grafana
sudo cp -a /opt/grafana /opt/grafana_bk_$(date +%F)
sudo cp -a /var/lib/grafana/grafana.db /var/lib/grafana/grafana.db.bak_$(date +%F)
```

`grafana.db` holds dashboards, users and data sources, so **always back it up**. A new version migrates the schema on first start, and the migrated database cannot go straight back to the old version.

### 3. Swap the files, keep your settings

```bash
sudo rsync -a --delete \
  --exclude 'conf/custom.ini' --exclude 'conf/ldap.toml' \
  /tmp/package/grafana-v<version>/ /opt/grafana/
```

Excluded files are neither overwritten nor removed by `--delete`.

### 4. Start and check

```bash
sudo systemctl start grafana
journalctl -u grafana -e        # configuration or migration errors
curl -s http://localhost:3000/api/health
```

Sign in and check the version, LDAP login, your main dashboards and plugins.

## Rollback

```bash
sudo systemctl stop grafana
sudo rm -rf /opt/grafana && sudo mv /opt/grafana_bk_<date> /opt/grafana
sudo cp -a /var/lib/grafana/grafana.db.bak_<date> /var/lib/grafana/grafana.db
sudo systemctl start grafana
```

## Extra: serving Grafana on port 443

In `custom.ini`:

```ini
[server]
protocol = https
http_port = 443
cert_file = /opt/grafana/certs/grafana.crt
cert_key = /opt/grafana/certs/grafana.key
```

When Grafana does not run as root, it cannot bind ports below 1024 without help, for example `AmbientCapabilities=CAP_NET_BIND_SERVICE` in the systemd unit. A more common setup puts Nginx in front; see [Nginx in front of Grafana on a sub-path](/portfolio/en/notes/nginx-reverse-proxy-grafana/).
