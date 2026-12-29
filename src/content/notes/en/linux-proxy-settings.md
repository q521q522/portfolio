---
title: "Proxy Settings on Linux: Which File, How to Write no_proxy, and Tools That Need Their Own"
description: The difference between export, ~/.bashrc, /etc/profile.d and /etc/environment, how to cover address ranges when no_proxy lacks CIDR, and proxy settings for dnf, apt, git, pip, systemd services and sudo.
date: 2026-12-29
series: linux
order: 8
tags: [Linux, Proxy, Shell, dnf, Offline]
---

In an offline environment, the way out is usually a proxy. The setting is two lines, yet it often "does nothing". Usually it is in the wrong place, or the tool never reads environment variables at all.

## 1. The basics

```bash
export http_proxy="http://proxy.example.com:3128"
export https_proxy="http://proxy.example.com:3128"
export no_proxy="localhost,127.0.0.1,.example.com"
```

- Some programs only read upper case (`HTTP_PROXY`), so set both to be safe.
- `https_proxy` usually starts with `http://` too. It means "reach the proxy over HTTP"; it is not a typo.

## 2. Where to put it

| Location | Scope | Takes effect |
|---|---|---|
| A plain `export` | This shell | Now, gone when it closes |
| `~/.bashrc` | This user's interactive shells | In a new shell |
| `/etc/profile.d/proxy.sh` | Every user's login shell | At next login |
| `/etc/environment` | Every login session, not just shells | At next login |

- For everyone, add `/etc/profile.d/proxy.sh` rather than editing `/etc/profile`.
- `/etc/environment` takes only `KEY=value`: **no variable expansion** and no `export`.
- **None of these need a reboot**; logging in again is enough.

To clear the settings:

```bash
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY
```

## 3. When no_proxy has no CIDR support

`no_proxy` lists host names, domains and IPs. Some tools accept `192.0.2.0/24`, but **many do not**.

- **Prefer a domain suffix**: `.example.com` covers every subdomain and is easy to maintain.
- If you really must exclude an address range, let bash expand the list:

```bash
# 198.51.100.1 to 198.51.100.254
export no_proxy="${no_proxy},$(echo 198.51.100.{1..254} | tr ' ' ',')"
# a /21 (eight /24s)
export no_proxy="${no_proxy},$(echo 198.51.{96..103}.{1..254} | tr ' ' ',')"
```

The list gets long, so keep it for temporary use.

## 4. Tools that ignore the environment

| Tool | Setting |
|---|---|
| dnf / yum | `proxy=http://proxy.example.com:3128` in the `[main]` section of `/etc/dnf/dnf.conf` |
| apt | `/etc/apt/apt.conf.d/95proxy`: `Acquire::http::Proxy "http://proxy.example.com:3128";` |
| git | `git config --global http.proxy http://proxy.example.com:3128` |
| pip | `pip config set global.proxy http://proxy.example.com:3128` |
| systemd services | They never read your shell settings; add `Environment=` with `systemctl edit <service>` |

The Docker daemon is a classic systemd case; see [Docker in an offline environment](/portfolio/en/notes/docker-behind-proxy-private-ca/).

### sudo drops environment variables

```bash
sudo -E dnf install <package>      # keep the current environment
```

Or add `Defaults env_keep += "http_proxy https_proxy no_proxy"` with `visudo`.

## 5. Verify

```bash
env | grep -i proxy
curl -sI https://www.example.com/             # through the proxy
curl -sI --noproxy '*' https://192.0.2.10/    # not through the proxy
curl -x http://proxy.example.com:3128 -sI https://www.example.com/   # an explicit proxy
```
