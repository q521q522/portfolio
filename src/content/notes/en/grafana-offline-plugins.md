---
title: "Installing Grafana Plugins Offline: Unsigned Plugins and x509 Errors"
description: Install Grafana plugins from zip files offline, allow a private unsigned plugin, and handle x509 errors properly when a data source calls an HTTPS API.
date: 2026-12-29
series: monitoring
order: 2
tags: [Grafana, Plugin, Offline, Certificate]
---

With internet access, `grafana cli plugins install <plugin-id>` is all it takes. Offline, download the zip outside first.

## 1. Download the zip

Get the version you want from the plugin page on the Grafana website. **Plugins with a backend (most data sources) need the right platform**, such as `linux_amd64`; the wrong one fails to load.

## 2. Install

### Option A: grafana cli with a zip

```bash
cd /opt/grafana
./bin/grafana cli --homepath /opt/grafana \
  --pluginsDir /var/lib/grafana/plugins \
  --pluginUrl /tmp/yesoreyeram-infinity-datasource-<version>.linux_amd64.zip \
  plugins install yesoreyeram-infinity-datasource
```

- `--pluginUrl`: where the zip is; a local path works.
- The last argument is the **plugin ID**, not the file name.

For a package (RPM) install the command is the same, with `--homepath /usr/share/grafana`.

### Option B: unzip it

```bash
sudo unzip /tmp/<plugin>.zip -d /var/lib/grafana/plugins/
```

### Either way

```bash
sudo chown -R grafana:grafana /var/lib/grafana/plugins
sudo systemctl restart grafana
```

Keep the plugin folder in line with `[paths] plugins` in the configuration (ideally in `custom.ini`; see [Upgrading standalone Grafana offline](/portfolio/en/notes/grafana-offline-upgrade/)), so plugins are not swapped out with the program folder during an upgrade.

## 3. Private or unsigned plugins

Plugins you built yourself, or got from a vendor without a Grafana signature, do not load by default; the log says `plugin is unsigned`. List the allowed plugin IDs explicitly:

```ini
[plugins]
allow_loading_unsigned_plugins = vendor-example-datasource
```

- Use the **plugin ID** without a version; separate several with commas.
- List only what you need, never a wildcard.

## 4. x509: certificate signed by unknown authority

A data source (for example Infinity calling an internal HTTPS API) fails its test with:

```text
x509: certificate signed by unknown authority
```

Grafana does not trust the API's certificate. From best to worst:

1. **Give the data source the CA certificate**: in its TLS settings, tick **With CA Cert** and paste the internal CA that signed the API certificate.
2. **Add the internal CA to the system trust store**: the Grafana backend uses the system roots.

   ```bash
   sudo cp internal-ca.crt /etc/pki/ca-trust/source/anchors/
   sudo update-ca-trust && sudo systemctl restart grafana
   ```

3. **Skip TLS Verify**: only as a temporary measure in test. In production it means not checking who you are talking to.

## Check

Open **Administration → Plugins and data → Plugins**, search for the plugin, and check its version and status. If it fails to load, look for `plugin` messages in `journalctl -u grafana` or `data/log/grafana.log`.
