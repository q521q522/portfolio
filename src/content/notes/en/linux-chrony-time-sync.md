---
title: "Linux Time Sync: Configuring chrony, Checking It and Setting the Time by Hand"
description: A time-source hierarchy for virtualised environments, configuring NTP with chrony, checking sync status, and setting the time and time zone manually.
date: 2026-12-28
series: linux
order: 2
tags: [Linux, RHEL, chrony, NTP, Time]
---

Clock drift causes problems that look unrelated: Kerberos / AD authentication failures, certificates treated as "not yet valid", logs that do not line up, and cluster nodes misjudging each other.

## Time-source hierarchy

In a virtualised environment, **every layer should have a clear time source**:

| Layer | Time source |
|---|---|
| ESXi hosts | Internal NTP servers |
| Windows VMs | Domain members sync from AD (the PDC emulator) |
| Linux VMs | `chronyd` syncs from the NTP servers |

**Do not enable** VMware Tools' "synchronize time with host" together with NTP inside the OS. The two fight each other.

## Configure chrony

```bash
systemctl status chronyd
vim /etc/chrony.conf
```

Set the NTP servers in `/etc/chrony.conf`:

```text
server ntp1.example.com iburst
server ntp2.example.com iburst
```

`iburst` sends a quick burst of requests at startup, so the first sync happens faster.

```bash
systemctl enable --now chronyd
systemctl restart chronyd
```

## Check sync status

```bash
timedatectl            # System clock synchronized: yes
chronyc sources -v     # sources; ^* marks the one in use
chronyc tracking       # offset from the source
```

## Set the time by hand

To set the time manually (in a test environment, say), turn NTP off first, or it will be corrected straight back:

```bash
sudo timedatectl set-ntp no
sudo timedatectl set-timezone Asia/Taipei
sudo timedatectl set-time "2026-01-01 09:00:00"

# Back to automatic sync
sudo timedatectl set-ntp yes
```

## Hardware clock

```bash
hwclock --show       # read the hardware clock
hwclock --systohc    # write system time to the hardware clock
```

## When the offset is large

By default chrony **slews** the clock gradually. If the offset is large, step it immediately:

```bash
chronyc makestep
```

Or set `makestep 1.0 3` in `chrony.conf`: during the first 3 updates after startup, step the clock whenever the offset exceeds 1 second.
