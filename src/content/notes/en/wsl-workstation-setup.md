---
title: "A Linux Workspace on WSL: Offline RHEL or Ubuntu, Proxies, and an Ignored ansible.cfg"
description: Set up WSL 2 on a Windows-only workstation, import RHEL or Ubuntu offline, configure the proxy, and fix Ansible ignoring ansible.cfg when you run it under /mnt/c.
date: 2026-12-29
series: automation
order: 7
tags: [WSL, Windows, RHEL, Ubuntu, Ansible]
---

When the workstation is Windows-only but you need Linux tools and Ansible, WSL 2 is a handy answer. This note covers installation, offline imports, proxies, and a common trap: **Ansible not reading your ansible.cfg**.

## 1. Enable WSL 2

In an elevated PowerShell:

```powershell
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart
# After a reboot
wsl --set-default-version 2
```

With internet access, `wsl --install` does it all. Offline, download the WSL installer package and run it by hand.

## 2. Import a distribution offline

WSL can import a rootfs archive directly, with no Microsoft Store involved:

```powershell
# RHEL: download the WSL image from the Red Hat Customer Portal (needs a subscription account)
wsl --import rhel9 D:\WSL\rhel9 D:\packages\rhel-9-x86_64-wsl2.tar.gz

# Ubuntu: download the official WSL rootfs
wsl --import ubuntu D:\WSL\ubuntu D:\packages\ubuntu-wsl-rootfs.tar.gz
```

An imported distribution logs in as **root**. Create a normal account inside it and set it as the default in `/etc/wsl.conf`:

```ini
[user]
default = ops
```

## 3. Everyday commands

```powershell
wsl -l -v                 # installed distributions and WSL versions
wsl -d rhel9              # open a distribution
wsl --shutdown            # stop everything (needed after editing wsl.conf)
wsl --unregister rhel9    # remove a distribution, deleting its data
```

To browse WSL files from File Explorer, type `\\wsl$` into the address bar.

## 4. Proxy

```bash
# ~/.bashrc
export http_proxy="http://proxy.example.com:3128"
export https_proxy="http://proxy.example.com:3128"
export no_proxy="localhost,127.0.0.1,.example.com"
```

Package managers need their own setting:

```bash
# Ubuntu: /etc/apt/apt.conf.d/95proxy
Acquire::http::Proxy "http://proxy.example.com:3128";
Acquire::https::Proxy "http://proxy.example.com:3128";
# RHEL: the [main] section of /etc/dnf/dnf.conf
proxy=http://proxy.example.com:3128
```

For the differences between the files, see [Proxy settings on Linux](/portfolio/en/notes/linux-proxy-settings/).

## 5. ansible.cfg ignored under /mnt/c

Keep the project in a Windows folder (such as `/mnt/c/Users/<user>/Documents/ansible`) and you will see:

```text
[WARNING]: Ansible is being run in a world writable directory
(/mnt/c/Users/<user>/Documents/ansible), ignoring it as an ansible.cfg source.
```

**Why**: by default WSL mounts Windows drives without Linux permissions, so every file looks like 777. For safety, Ansible **ignores an ansible.cfg in a world-writable directory**, so its inventory, roles_path and other settings never apply.

Fixes, in order of preference:

1. **Keep the project on the Linux file system** (such as `~/ansible`). Permissions behave, and it is much faster than `/mnt/c`.
2. **Give /mnt/c Linux permissions**. Add this to `/etc/wsl.conf`:

   ```ini
   [automount]
   options = "metadata,umask=022,fmask=011"
   ```

   Run `wsl --shutdown`, open the distribution again and fix the folder: `chmod 755 ~/…/ansible`. To test first, remount temporarily: `sudo umount /mnt/c && sudo mount -t drvfs C: /mnt/c -o metadata`.
3. **Point to the file explicitly**: `export ANSIBLE_CONFIG=/path/to/ansible.cfg`.

> Folders in the root of drive C are protected by Windows and their permissions cannot be changed; use a folder under your user profile.
