---
title: "Installing Ansible and Collections Offline: pip, galaxy download and the Upgrade Path"
description: Download Ansible and its collections on a connected host, install them on an offline one, and check which path Ansible actually reads before upgrading a collection.
date: 2026-12-29
series: automation
order: 1
tags: [Ansible, Collection, Python, pip, Offline]
---

The hard part of installing Ansible offline is not the commands, it is the **dependencies**. Ansible itself is a Python package, and each collection (such as `community.vmware`) needs its own Python libraries. The approach is simple: **download everything on a connected host with the same environment, carry it across, and install from local files only.**

## 1. Prepare a download host

- The OS and **Python version must match the offline host**, for example RHEL 9 with Python 3.12 on both. Wheels downloaded by pip are tied to the Python version and platform.
- If the host reaches the internet through a proxy, set it first (see [Proxy settings on Linux](/portfolio/en/notes/linux-proxy-settings/)):

```bash
export https_proxy=http://proxy.example.com:3128
export http_proxy=http://proxy.example.com:3128
```

If pip is missing:

```bash
sudo dnf install -y python3.12
python3.12 -m ensurepip --default-pip
```

## 2. Install Ansible offline

On the download host, fetch Ansible and every dependency into one folder:

```bash
mkdir ansible-wheels && cd ansible-wheels
python3.12 -m pip download ansible
```

> If the corporate proxy inspects TLS, pip will report certificate errors. Point pip at the internal CA with `pip download ansible --cert /path/to/internal-ca.crt` rather than switching verification off with `--trusted-host`.

Copy the folder to the offline host and tell pip not to go online:

```bash
python3.12 -m pip install --no-index --find-links . ansible
ansible --version
```

| Option | Meaning |
|---|---|
| `--no-index` | Do not contact PyPI |
| `--find-links .` | Look for packages in this folder |

## 3. Install collections offline

`ansible-galaxy collection download` fetches a collection **together with the collections it depends on**, and writes a `requirements.yml`:

```bash
# Latest
ansible-galaxy collection download community.vmware -p ./collections
# A specific version
ansible-galaxy collection download community.vmware:<version> -p ./collections
ls ./collections
# community-vmware-<version>.tar.gz  requirements.yml  ...
```

On the offline host, run this inside that folder:

```bash
cd collections
ansible-galaxy collection install -r requirements.yml
```

**Do not forget the collection's own Python dependencies.** `community.vmware` needs `pyvmomi`, for example. Fetch it with `pip download pyvmomi` as in step 2, or the first playbook run fails with `Failed to import the required Python library`.

## 4. Upgrading a collection: check which copy Ansible reads

The classic trap: **the new version is installed, but the old one still runs.** The same collection can live in several paths:

```bash
ansible-galaxy collection list community.vmware
# /root/.ansible/collections/ansible_collections
#   community.vmware  <old version>
# /usr/local/lib/python3.12/site-packages/ansible_collections
#   community.vmware  <bundled version>
```

- The `ansible` package from pip **ships with** a set of collections under `site-packages/ansible_collections`.
- Ansible searches `COLLECTIONS_PATHS` in order, and **the first match wins**.

```bash
ansible-config dump | grep COLLECTIONS_PATHS
```

Install the new version into the path that **comes first**, using `-f` to overwrite:

```bash
ansible-galaxy collection install community-vmware-<version>.tar.gz -f \
  -p ~/.ansible/collections
```

Run `ansible-galaxy collection list community.vmware` again and check that the first entry is the new version.

## Summary

- Download and target hosts need the same Python version.
- Ansible: `pip download` and `pip install --no-index`. Collections: `galaxy collection download` and `install -r requirements.yml`.
- Bring the collections' Python dependencies too.
- Before upgrading, see how many copies `collection list` shows and which one comes first.
