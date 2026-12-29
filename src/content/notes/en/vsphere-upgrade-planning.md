---
title: "Before Upgrading vCenter and ESXi: Compatibility, Order and Firmware"
description: "Three things to check before a vSphere upgrade: component order, software and hardware compatibility, and server firmware."
date: 2026-12-28
series: vsphere
order: 1
tags: [vSphere, vCenter, ESXi, Upgrade]
---

Most vSphere upgrade problems come from **skipping the compatibility checks**, not from the upgrade itself. This is the checklist to run first.

## 1. Upgrade order

vSphere components have a fixed order: **the manager first, then what it manages**.

1. Confirm that integrated products (backup, NSX, etc.) support the target version
2. vCenter Server
3. ESXi hosts
4. VMware Tools and VM compatibility (virtual hardware)
5. Items that need a format or version bump, such as vSAN disk format and VDS version, come last

vCenter can manage older ESXi hosts, but not the other way round. So vCenter always goes first, and the target ESXi version must not be newer than vCenter.

## 2. Software compatibility: Interoperability Matrix

In Broadcom's **Product Interoperability Matrix**, select vCenter Server and VMware ESXi to see which version combinations are supported.

- The target combination must show as supported
- Check the integrated products (backup software, monitoring agents) too

## 3. Hardware compatibility: Compatibility Guide

Next, check that the server hardware supports the target ESXi version:

1. In vCenter, note each host's vendor, model and CPU series (**Summary → Hardware**)
2. In the **Broadcom Compatibility Guide**, choose Systems / Servers and enter the vendor, model, CPU series and target release
3. If the model is listed, the host supports that version

Also note the guide's **recommended firmware and driver versions**. You need them in the next step.

## 4. Update server firmware first

A new ESXi release on old BIOS, RAID or NIC firmware can cause driver or performance problems, so bring firmware to the vendor's recommended level first.

Most server vendors provide an out-of-band management controller (iDRAC, iLO, XClarity and so on) that can mount a firmware image:

1. Download the firmware update bundle for the model (ISO or bootable image)
2. Connect to the management controller and open the virtual console
3. Mount the image as a virtual CD/DVD with **Virtual Media**
4. In the vendor's lifecycle / firmware-update tool, update from the local drive and apply

Put the host in **maintenance mode** first and migrate its VMs away.

## 5. Installation media

- Download the target ESXi ISO from the Broadcom Support Portal, or the vendor's custom ISO, which includes the vendor's drivers
- Import it into vCenter **Lifecycle Manager**, create an image or baseline, and remediate the cluster host by host

## Checklist

| Item | How to check |
|---|---|
| Order | vCenter → ESXi → Tools / VM hardware |
| Software | Interoperability Matrix |
| Hardware | Compatibility Guide, including recommended firmware |
| Firmware | Update via the out-of-band controller first |
| Backup | vCenter file-based backup and a snapshot |
