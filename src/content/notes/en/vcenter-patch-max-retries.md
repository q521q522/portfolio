---
title: "vCenter Update Fails: Maximum Number of Retries to Resume the Patching"
description: When a vCenter update keeps failing on retry, clear the update staging and state files so applmgmt can start the update again.
date: 2026-12-28
series: vsphere
order: 4
tags: [vCenter, VCSA, Upgrade, Troubleshooting]
---

## Symptom

A vCenter update started from the VAMI (`https://<vcenter>:5480`) is interrupted, and every retry then fails with:

```text
Installation failed - Install in progress - You have reached maximum number of retries
to resume the patching. Please restore the vCenter using the backup.
```

The message says to restore from backup. But if the update has not really started changing the system, clearing its staging state is usually enough to try again. The procedure comes from a Broadcom KB; search for the error text above.

## Fix

**Take a snapshot or file-based backup of vCenter first**, then SSH to the VCSA:

```bash
# 1. Stop the appliance management service
service-control --stop applmgmt

# 2. Remove downloaded and staged update files
rm -rf /storage/core/software-update/updates/*
rm -rf /storage/core/software-update/stage/*

# 3. Remove the patching progress database
rm -rf /storage/db/patching.db

# 4. Move the update state files aside (kept so they can be restored)
mv /storage/core/software-packages/staged-configuration.json /storage/core/
mv /etc/applmgmt/appliance/software_update_state.conf /storage/core/

# 5. Start the service
service-control --start applmgmt
```

Then retry the update from the VAMI.

## Notes

- `staged-configuration.json` may not exist. If it is missing, skip that step.
- These steps only reset the update state. If the update was already half applied (some RPMs replaced) and the retry still fails, restore from backup as the message says.
- Check free space on `/storage` and the other partitions (`df -h`) before updating. Running out of space is a common cause of interrupted updates.
