---
title: "ESXi Host Encryption Mode Fails After Upgrade or Reboot (Native Key Provider)"
description: A host using the Native Key Provider loses its host key after an upgrade or reboot; reconfigure it by calling configureCryptoKey through the vCenter MOB.
date: 2026-12-28
series: vsphere
order: 6
tags: [ESXi, vCenter, Encryption, Native Key Provider, Troubleshooting]
---

## Symptom

vCenter uses a **Native Key Provider (NKP)**, and after an upgrade or reboot a host reports:

```text
Failed to enable ESXi Host Encryption Mode after upgrading/rebooting with Native Key Provider
```

The host cannot enter encryption mode, and encrypted VMs (or VMs with a vTPM) will not power on.

## Cause

The host lost its host key during the reboot. You can see the state under the host's **Configure → Security** (or the key-management pages). This is a known issue with a Broadcom KB; search for the error text above.

## Fix: reconfigure the host key through the MOB

1. **Find the host's MoRef ID.** Select the host in the vSphere Client: `HostSystem:host-xxxxx` in the URL is the ID. Or use PowerCLI:

   ```powershell
   (Get-VMHost <esxi-host>).ExtensionData.MoRef.Value
   ```

2. **Open the MOB and call the method.** Log in with a vCenter SSO administrator account:

   ```text
   https://<vcenter-fqdn>/mob/?moid=host-<id>&method=configureCryptoKey
   ```

3. Fill in the parameters as the KB describes (leaving the key empty lets vCenter generate one from the default key provider), then click **Invoke Method**.

4. In the vSphere Client, check that the host's encryption mode is back to **Enabled**, then power on the encrypted VMs.

## Notes

- The MOB (Managed Object Browser) may be disabled by default. If you enable it, disable it again when you are done.
- Make sure the Native Key Provider **backup** has been exported and stored safely beforehand. Losing the NKP backup means losing the keys to every encrypted VM.
