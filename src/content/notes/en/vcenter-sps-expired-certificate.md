---
title: "Expired vCenter Certificates Breaking Services: Regenerating Them with vCert"
description: When an internal vCenter certificate such as SPS expires and services fail, regenerate it with Broadcom's vCert script, then fix the ESXi hosts that disconnect afterwards.
date: 2026-12-28
series: vsphere
order: 5
tags: [vCenter, Certificate, vCert, Troubleshooting]
---

vCenter's services use many certificates of their own (Machine SSL, Solution Users, SPS and others). When one expires, some services can no longer start. For example, an expired **SPS (Storage Profile Service)** certificate breaks storage-policy features and can even stop you logging in to the vSphere Client.

## Find which certificate expired

```bash
# Service status: look for services that are not running
service-control --status --all

# Certificates and expiry dates in each VECS store
for s in $(/usr/lib/vmware-vmafd/bin/vecs-cli store list); do
  echo "== $s"
  /usr/lib/vmware-vmafd/bin/vecs-cli entry list --store "$s" --text | grep -E "Alias|Not After"
done
```

## Use the vCert script

**vCert** is an interactive Broadcom script that checks and regenerates vCenter certificates. Search for *vCert - Scripted vCenter expired certificate replacement* to find the KB; the download is at the bottom of the page.

### 1. Upload it to vCenter

vCenter's default shell is the appliance shell, so SCP / SFTP clients cannot connect. Either switch root's shell to bash, or in WinSCP go to **Advanced → SFTP** and set the SFTP server to:

```text
shell /usr/libexec/sftp-server
```

### 2. Run it

```bash
chmod +x vCert.py
./vCert.py
```

Choose **Manage certificates**, then follow the prompts to regenerate the certificate (SPS, for example). The services restart afterwards, which takes about **10–15 minutes**.

```bash
# Watch the services come back
watch service-control --status --all

# Restart everything manually if needed
service-control --stop --all && service-control --start --all
```

## All ESXi hosts disconnect afterwards

After the certificates change, trust between vCenter and the hosts can break, and every host shows as **Not responding / Disconnected**.

The fix: in the vSphere Client, **Disconnect** each host and then **Connect** it again. Re-enter the host credentials when prompted and accept the new thumbprint. The host returns to normal.

## Prevention

- Check certificate expiry regularly, either in **Administration → Certificates → Certificate Management** or by scheduling the commands above
- Alert on expiry dates 30–60 days in advance
