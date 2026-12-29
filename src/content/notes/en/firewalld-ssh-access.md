---
title: "Restricting SSH and Key-Based Login: firewalld, iptables and Windows OpenSSH"
description: "Allow SSH only from admin networks with a firewalld zone or rich rule, cover iptables basics, and log in with keys from Linux to Linux and to Windows OpenSSH, including the administrators_authorized_keys trap."
date: 2026-12-29
series: linux
order: 10
tags: [Linux, firewalld, SSH, Windows, Security]
---

SSH is a host's main way in, and two habits matter most: **limit who can connect**, and **use keys instead of passwords**.

## firewalld basics

```bash
sudo firewall-cmd --get-active-zones
sudo firewall-cmd --zone=public --list-all
sudo firewall-cmd --permanent --zone=public --add-port=443/tcp
sudo firewall-cmd --reload
```

- Without `--permanent`: applies now, gone after a reload or reboot. Good for testing.
- With `--permanent`: written to the configuration, applied after `--reload`.

## Allow SSH only from admin networks

### Option A: a dedicated zone (recommended)

```bash
sudo firewall-cmd --permanent --new-zone=admin
sudo firewall-cmd --permanent --zone=admin --add-source=192.0.2.0/28
sudo firewall-cmd --permanent --zone=admin --add-service=ssh
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
```

Connections from sources in the `admin` zone get its rules (SSH allowed); everyone else lands in `public`, which no longer offers SSH. The rules read clearly, and adding an admin address later is one more `--add-source`.

### Option B: a rich rule

```bash
sudo firewall-cmd --permanent --zone=public \
  --add-rich-rule='rule family="ipv4" source address="192.0.2.10" service name="ssh" accept'
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
sudo firewall-cmd --zone=public --list-rich-rules
```

> **Order matters**: add the allow rule, confirm you can connect from the admin address, and only **then** remove the ssh service. Keep a session open, or make sure a VM console is available, so you cannot lock yourself out.

The same rule can go straight into `/etc/firewalld/zones/public.xml`:

```xml
<rule family="ipv4">
  <source address="192.0.2.10"/>
  <service name="ssh"/>
  <accept/>
</rule>
```

## iptables (older hosts)

```bash
sudo iptables -L INPUT -n --line-numbers                         # rules with line numbers
sudo iptables -I INPUT 1 -p tcp --dport 22 -s 192.0.2.10 -j ACCEPT   # insert at line 1
sudo iptables -A INPUT -p tcp --dport 22 -j REJECT                # append at the end
sudo iptables -D INPUT 3                                          # delete line 3
sudo iptables-save | sudo tee /etc/sysconfig/iptables             # persist
```

iptables matches in order and **the first matching rule decides**, so allow rules go before reject rules.

> The old `/etc/hosts.allow` and `/etc/hosts.deny` (TCP Wrappers) are **no longer supported from RHEL 8**; entries there do nothing.

## Key login: Linux to Linux

```bash
ssh-keygen -t ed25519 -C "ops@workstation"
ssh-copy-id ops@192.0.2.20
ssh ops@192.0.2.20
```

If it still asks for a password, check permissions on the remote side:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

Also confirm `PubkeyAuthentication yes` in `/etc/ssh/sshd_config`. Once everyone uses keys, set `PasswordAuthentication no`.

To use a particular key: `ssh -i ~/.ssh/other_key ops@192.0.2.20`.

## Key login: Linux to Windows OpenSSH

Windows 10 and Server 2019 onwards include an OpenSSH server:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
```

Offline, you need a source for Windows optional features.

Where the public key goes **depends on whether the account is an administrator**. This is where most people get stuck:

| Account | Public key file |
|---|---|
| Standard user | `%USERPROFILE%\.ssh\authorized_keys` |
| Member of Administrators | `C:\ProgramData\ssh\administrators_authorized_keys` |

For an administrator, a key in their own `.ssh` folder **is ignored**. After putting it in `administrators_authorized_keys`, restrict the file to Administrators and SYSTEM:

```powershell
icacls.exe "C:\ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Restart-Service sshd
```

Then test from Linux: `ssh <user>@192.0.2.30`.
