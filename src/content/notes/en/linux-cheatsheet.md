---
title: "Linux Operations Cheat Sheet: System, Packages, Java, Disks, Account Security and VM Templates"
description: "The commands I look up most, in one place: system and users, package queries and offline downloads, switching Java, disk use and NFS mounts, login lockout, file hashes, and cleaning a Linux VM before turning it into a template."
date: 2026-12-29
series: linux
order: 11
tags: [Linux, RHEL, dnf, Cheatsheet, VM Template]
---

A quick reference for myself, mostly for RHEL 8 and 9.

## System and users

```bash
cat /etc/os-release                  # OS version
hostnamectl                          # host name, kernel
sudo hostnamectl set-hostname app01.example.com

getent passwd | cut -d: -f1          # all accounts
sudo useradd -m ops && sudo passwd ops
sudo usermod -aG wheel ops           # wheel group, for sudo
sudo userdel -r olduser              # remove the account and home folder
sudo usermod -l newname oldname      # rename an account
sudo usermod -m -d <new-home> newname   # move its home folder
sudo groupmod -n newname oldname     # rename a group
```

Always change sudo rights with `visudo`. It checks the syntax first, so a typo cannot lock everyone out of sudo.

## Packages

```bash
rpm -qa | grep <name>                # installed packages
rpm -qi <package>                    # package details
rpm -ql <package>                    # files a package installed
rpm -qf /usr/bin/<command>           # which package owns a file
dnf list <package> --showduplicates  # every version in the repositories
dnf repoquery --repoid=<repo-id> <name>   # query one repository
dnf update --exclude=kernel*         # update everything but the kernel
```

When dependencies conflict:

| Option | Effect |
|---|---|
| `--allowerasing` | Allow removing conflicting packages |
| `--nobest` | Fall back to an installable version when the newest fails |
| `dnf module reset <module>` | Reset a module stream to clear module conflicts |

### Download packages and dependencies for offline use

On a connected host with the same version:

```bash
dnf download <package> --resolve --destdir ./rpms
```

Install on the offline host:

```bash
sudo dnf install ./rpms/*.rpm
```

## Switching Java

```bash
dnf search openjdk
sudo dnf install java-17-openjdk
sudo alternatives --config java      # pick the default
java -version

readlink -f "$(which java)"          # the real binary
java -XshowSettings:properties -version 2>&1 | grep java.home
ls /usr/lib/jvm/
```

If you need `JAVA_HOME`, write the path above into `/etc/profile.d/java.sh`. After switching Java, certificates you imported earlier need attention again; see [PKIX path building failed](/portfolio/en/notes/java-pkix-truststore/).

## Disks

```bash
df -hT                                       # usage per file system
du -xh --max-depth=1 /opt | sort -rh | head -20   # largest subfolders
du -sh /opt/* | sort -rh                     # folders and files
```

To grow a disk, see [Extending a disk with LVM](/portfolio/en/notes/linux-lvm-extend-disk/).

### Mounting NFS

```bash
sudo mkdir -p /data
sudo mount -t nfs 192.0.2.40:/export/data /data
# /etc/fstab
192.0.2.40:/export/data  /data  nfs  defaults,_netdev,nofail  0 0
sudo mount -a && df -h /data
```

`_netdev` waits for the network before mounting; `nofail` lets the host boot even when the NFS server is down.

## Account security

From RHEL 8, login lockout uses **pam_faillock** (the old `pam_tally2` is gone):

```bash
sudo authselect enable-feature with-faillock
# /etc/security/faillock.conf
deny = 5
unlock_time = 300
faillock --user ops                  # failed attempts
sudo faillock --user ops --reset     # unlock
```

Password complexity lives in `/etc/security/pwquality.conf`:

```ini
minlen = 12
dcredit = -1
ucredit = -1
lcredit = -1
```

## File hashes

After downloading an installer, compare it with the published hash:

```bash
sha256sum nginx-<version>.tar.gz
```

```powershell
Get-FileHash -Algorithm SHA256 .\installer.exe | Format-List
```

## Wildcard DNS for testing

When a lab needs a real-looking domain (for certificates or a reverse proxy) and you do not want to touch DNS, services like `nip.io` resolve `192.0.2.10.nip.io` straight to `192.0.2.10`. The host needs public DNS for this; in production, use your own DNS.

## Cleaning a Linux VM before making a template

This stops clones from sharing the same identity. Run it on the template VM before its final shutdown:

```bash
sudo subscription-manager unregister && sudo subscription-manager clean   # if registered
sudo dnf clean all

sudo systemctl stop rsyslog auditd
sudo logrotate -f /etc/logrotate.conf
sudo rm -f /var/log/*-???????? /var/log/*.gz
sudo truncate -s 0 /var/log/audit/audit.log /var/log/wtmp /var/log/lastlog

sudo truncate -s 0 /etc/machine-id                 # regenerated at boot
sudo rm -f /var/lib/dbus/machine-id
sudo rm -f /etc/ssh/ssh_host_*                     # host keys regenerated at boot
sudo rm -rf /tmp/* /var/tmp/*
sudo rm -rf /root/.ssh /root/anaconda-ks.cfg
history -c && sudo poweroff
```

- **Always clear the machine-id and SSH host keys**; otherwise every VM shares the same DHCP identity, log host identity and SSH fingerprint.
- Leave networking to the vCenter customization specification at clone time, and keep no fixed IP on the template.
- For a VM that was cloned without customization, at least change the host name and give the connection a new UUID:

```bash
sudo hostnamectl set-hostname app02.example.com
sudo nmcli connection modify ens192 connection.uuid "$(uuidgen)"   # some versions refuse; delete and recreate the connection instead
```
