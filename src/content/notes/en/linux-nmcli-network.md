---
title: "RHEL Networking with nmcli: Changing IPs, a Second NIC, Routes and Hostnames"
description: Everyday commands for changing an IP and gateway without a reboot, adding a second NIC without a gateway, editing static routes, checking DNS and renaming the host.
date: 2026-12-28
series: linux
order: 1
tags: [RHEL, Linux, nmcli, NetworkManager, Networking]
---

From RHEL 8 on, NetworkManager owns the network configuration, and editing `ifcfg` files directly may not take effect. Use `nmcli`, or the text UI `nmtui`, for every change. All IPs below are examples.

## Look first

```bash
ip a                 # interfaces and addresses
ip route             # routing table (older: route -n)
nmcli con show       # connection profiles and their devices
nmcli dev show eth0  # details for one device
```

`nmcli` changes **connections** (profiles), and a connection's name is not always the device name. Check with `nmcli con show`.

## 1. Change the IP and gateway (no reboot)

If the VM is moving to another subnet, first **uncheck Connected** on its NIC in vCenter and switch it to the new port group. Then change the OS settings:

```bash
nmcli con mod eth0 ipv4.addresses 192.0.2.20/24
nmcli con mod eth0 ipv4.gateway 192.0.2.254
nmcli con mod eth0 ipv4.method manual

# Apply
nmcli con up eth0
```

**Check Connected** again in vCenter, then verify:

```bash
ip a show eth0
ip route
ping -c 3 192.0.2.254
```

> If you change the IP over SSH, the session drops as soon as `nmcli con up` runs. Use the VM console instead.

## 2. Add a second NIC (for example a backup network)

A second NIC usually only reaches one specific subnet (backup, storage or management). **Do not give it a gateway**, or it will fight the primary NIC for the default route.

A new NIC defaults to DHCP, so switch it to manual:

```bash
nmcli con show   # find the new connection, e.g. "Wired connection 1"

nmcli con mod "Wired connection 1" con-name eth1 \
  ipv4.addresses 198.51.100.20/24 ipv4.method manual ipv4.never-default yes
nmcli con up eth1
```

`ipv4.never-default yes` guarantees this NIC never becomes the default route.

## 3. Add or change static routes

To reach other subnets through the second NIC, add static routes:

```bash
# Add (+ appends instead of replacing existing routes)
nmcli con mod eth1 +ipv4.routes "203.0.113.0/24 198.51.100.254"

# Remove
nmcli con mod eth1 -ipv4.routes "203.0.113.0/24 198.51.100.254"

nmcli con up eth1
ip route
```

If you prefer a UI, use `nmtui` → **Edit a connection** → pick the NIC → **Routing → Edit**. Save, then run `nmcli con up` as above.

## 4. Check DNS

```bash
nmcli dev show | grep DNS
cat /etc/resolv.conf
```

NetworkManager generates `/etc/resolv.conf`, so manual edits get overwritten. Change DNS like this instead:

```bash
nmcli con mod eth0 ipv4.dns "192.0.2.53 192.0.2.54"
nmcli con up eth0
```

## 5. Rename the host

```bash
hostnamectl status
sudo hostnamectl set-hostname app-01.example.com
```

This takes effect immediately with no reboot; the prompt shows the new name at the next login. Update DNS records and the hostname in monitoring and the CMDB too.
