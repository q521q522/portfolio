---
title: "RHEL Minor Upgrades: To the Latest Release, or Pinned to a Specific One"
description: Upgrading RHEL to the latest minor release with yum/dnf, or only to a chosen minor release and kernel, and handling the usual module conflicts.
date: 2026-12-28
series: linux
order: 4
tags: [RHEL, Linux, dnf, yum, Upgrade]
---

A RHEL minor upgrade (8.x → 8.y, for example) needs no reinstall; the package manager does it. This covers two cases: **upgrading to the latest release**, and **upgrading only to a specific release**, which is common when an application supports only certain versions.

## Before you start

- Snapshot the VM
- Make sure the host can reach its repos (Satellite, an internal mirror, or the Red Hat CDN)
- Look up the kernel that matches the target release in *Red Hat Enterprise Linux Release Dates* on the Red Hat Customer Portal

```bash
cat /etc/os-release
uname -r
```

## Case 1: upgrade to the latest release

```bash
dnf clean all
dnf update -y
reboot
```

If you hit module dependency errors (some Perl modules are typical), reset the modules involved:

```bash
dnf module reset perl-IO-Socket-SSL -y
dnf module reset perl-libwww-perl -y
```

If conflicts remain, these options skip or replace the conflicting packages. Check the result afterwards:

```bash
dnf update --allowerasing --skip-broken --nobest -y
```

| Option | Effect |
|---|---|
| `--allowerasing` | Allow removing conflicting packages to resolve dependencies |
| `--skip-broken` | Skip packages whose dependencies cannot be resolved |
| `--nobest` | Fall back to an older installable version when the newest cannot be installed |

## Case 2: upgrade to a specific release

Using `<target>` (for example 8.y):

```bash
dnf clean all

# 1. List available redhat-release versions
dnf --showduplicates list redhat-release

# 2. Move the release package to the target first
dnf install redhat-release-<target> -y

# 3. Install the kernel packages that match the target release
KVER=<target-kernel-version>   # e.g. 4.18.0-xxx.el8
dnf install kernel-$KVER kernel-core-$KVER kernel-modules-$KVER -y
dnf update kernel-tools-$KVER kernel-tools-libs-$KVER kernel-headers-$KVER kernel-devel-$KVER -y

reboot
```

A more robust approach is to **pin the release**, so later `dnf update` runs only pull updates for that minor release:

```bash
subscription-manager release --set=<target>
dnf clean all
dnf update -y
```

This needs the host to be registered with RHSM or Satellite. With an internal mirror, the repo itself must serve only the target release.

## After the upgrade

```bash
cat /etc/os-release      # OS release
uname -mrs               # running kernel
rpm -q kernel            # installed kernels
grubby --default-kernel  # default boot kernel
```
