---
title: Offline Harbor Install and Trivy Vulnerability Scanning
description: Notes on installing Harbor from the offline bundle in an air-gapped environment, and which external URLs Trivy needs to update its vulnerability database.
date: 2026-12-28
series: harbor
order: 1
tags: [Harbor, Trivy, Docker, Registry]
---

An air-gapped environment can't pull from Docker Hub, so it needs a private registry. Harbor ships an offline installer you can carry in.

## Before you start

- A Linux host with Docker and Docker Compose.
- The **offline installer** from Harbor's GitHub Releases, copied in and extracted.
- Decide Harbor's **hostname** — IP or FQDN. It affects certificates and pull addresses (see the warning below).

## Steps and gotchas

1. **docker-compose path**: the installer looks for docker-compose. On older setups make sure it's in `/usr/bin` or link it there.
2. **Edit `harbor.yml`**:
   - Set `hostname` to the host's IP or FQDN, e.g. `192.0.2.50`.
   - For a test without certificates, comment out the `https` block and run on HTTP.
3. **Install**:

   ```bash
   sudo ./install.sh                # without Trivy
   sudo ./install.sh --with-trivy   # with Trivy scanning
   ```

4. **Test login** — without HTTPS, specify IP and port:

   ```bash
   docker login 192.0.2.50:80
   ```

5. **Allow HTTP on clients**: add Harbor to `insecure-registries` in `/etc/docker/daemon.json`, then restart Docker:

   ```json
   {
     "insecure-registries": ["192.0.2.50:80"]
   }
   ```

   ```bash
   sudo systemctl restart docker
   ```

> **HTTP is for testing only.** Use HTTPS in production, with both IP and FQDN in the certificate SAN. A certificate with only the FQDN can make pulls fail — see *Debug Log: Rebuilding a Tanzu Environment*.

## Trivy needs outbound access for its database

Trivy downloads its vulnerability database from GitHub, so scans fail in an air-gapped environment. Ask the firewall team to allow:

| URL | Purpose |
|---|---|
| `https://github.com/` | Releases and DB source |
| `https://api.github.com/` | Latest-version lookup |
| `https://uploads.github.com/` | Release assets |
| `https://avatars.githubusercontent.com/` | GitHub assets |
| `https://ghcr.io/` | Vulnerability DB (OCI image) |
| `https://pkg-containers.githubusercontent.com/` | Actual download location behind ghcr.io |

Once open, test from the Harbor host — if it lists releases, you're through:

```bash
curl https://api.github.com/repos/aquasecurity/trivy-db/releases
```

Reference: Stack Overflow, *Trivy scan always fails: failed to download vulnerability DB*.

> If the firewall can't be opened, download the database on a connected host and bring it in on a schedule.
