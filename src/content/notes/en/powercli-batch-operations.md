---
title: "Batch VM Management with PowerCLI: CSV Builds, Snapshots and Scheduled Deletion"
description: Using PowerCLI to build VMs from a CSV, snapshot VMs in bulk with automatic scheduled deletion, clean up old snapshots, and export host and port-group lists.
date: 2026-12-28
series: vsphere
order: 8
tags: [PowerCLI, PowerShell, vCenter, Automation, Snapshot]
---

Once a change touches ten or more VMs, clicking through the vSphere Client is slow and error-prone. PowerCLI turns these operations into scripts that take a CSV as input and behave the same way every time.

## Setup

```powershell
Install-Module VMware.PowerCLI -Scope CurrentUser
Set-PowerCLIConfiguration -Scope User -ParticipateInCEIP $false -Confirm:$false

# Prompt for credentials; never hard-code them
Connect-VIServer -Server vcenter.example.com -Credential (Get-Credential)
```

## 1. Build VMs from a CSV

Each CSV row describes one VM:

```text
vmName,template,vmHost,datastore,numCPU,memoryGB,extraDisksGB,ip,mask,gateway,portGroup,note
app-01,tpl-rhel,esxi-01.example.com,ds-01,4,8,50;100,192.0.2.11,255.255.255.0,192.0.2.254,pg-app,demo
```

Use an **OS Customization Spec** to set the hostname and IP. Clone a **NonPersistent** copy of the spec, set the IP for each VM and use it. The original spec is never touched:

```powershell
$base = Get-OSCustomizationSpec -Name 'linux-base'

foreach ($row in Import-Csv .\vm_list.csv) {
    if (Get-VM -Name $row.vmName -ErrorAction SilentlyContinue) {
        Write-Warning "$($row.vmName) already exists, skipped"; continue
    }

    $spec = $base | New-OSCustomizationSpec -Name "tmp-$($row.vmName)" -Type NonPersistent
    $spec | Get-OSCustomizationNicMapping |
        Set-OSCustomizationNicMapping -IpMode UseStaticIP -IpAddress $row.ip `
            -SubnetMask $row.mask -DefaultGateway $row.gateway | Out-Null

    $vm = New-VM -Name $row.vmName -Template $row.template -VMHost $row.vmHost `
                 -Datastore $row.datastore -OSCustomizationSpec $spec
    $vm | Set-VM -NumCpu $row.numCPU -MemoryGB $row.memoryGB -Notes $row.note -Confirm:$false

    foreach ($gb in ($row.extraDisksGB -split ';' | Where-Object { $_ })) {
        $vm | New-HardDisk -CapacityGB $gb -StorageFormat Thin | Out-Null
    }
    $vm | Get-NetworkAdapter |
        Set-NetworkAdapter -NetworkName $row.portGroup -StartConnected:$true -Confirm:$false
    $vm | Start-VM | Out-Null
}
```

Key points:

- **Check whether the VM already exists**, so the script can be re-run safely.
- Check the template name against an allowed list, so the wrong template is never used.
- The Windows spec can also carry DNS servers and domain-join settings.

## 2. Bulk snapshots with scheduled deletion

Taking a snapshot before a change is standard practice. **Forgetting to delete it** is just as common: the snapshot grows, slows the VM down and fills the datastore.

The fix is to **create a vCenter scheduled task at the same time as the snapshot**, so it is removed automatically when it expires. This uses the vSphere API's `ScheduledTaskManager`:

```powershell
function New-SnapshotWithExpiry {
    param($VMName, $SnapName, $Description, [datetime]$DeleteAt)

    $vm = Get-VM -Name $VMName
    New-Snapshot -VM $vm -Name $SnapName -Description $Description | Out-Null

    $spec = New-Object VMware.Vim.ScheduledTaskSpec
    $spec.Name        = "$VMName - remove snapshots"
    $spec.Description = "Remove snapshots of $VMName at $DeleteAt"
    $spec.Enabled     = $true
    $spec.Scheduler   = New-Object VMware.Vim.OnceTaskScheduler
    $spec.Scheduler.RunAt = $DeleteAt.ToUniversalTime()
    $spec.Action      = New-Object VMware.Vim.MethodAction
    $spec.Action.Name = 'RemoveAllSnapshots_Task'

    $mgr = Get-View ScheduledTaskManager
    $mgr.CreateScheduledTask($vm.ExtensionData.MoRef, $spec) | Out-Null
}

Import-Csv .\snapshot_list.csv | ForEach-Object {
    New-SnapshotWithExpiry -VMName $_.vmName -SnapName $_.snapName `
        -Description $_.description -DeleteAt ([datetime]$_.deleteAt)
}
```

- The task appears under vCenter's **Scheduled Tasks**, runs on time, and can send an email notification.
- Add `-Memory` to `New-Snapshot` to keep memory state. For VMs with a lot of memory, leave it out: the snapshot is faster and disrupts the service less.

## 3. Clean up snapshots older than N days

As a regular safety net, find every snapshot older than the retention period:

```powershell
$days = 7
$old  = Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-$days) }

# List them first
$old | Select-Object VM, Name, Created, @{n='SizeGB';e={[math]::Round($_.SizeGB,1)}}

# Then delete
$old | Remove-Snapshot -Confirm:$false
```

## 4. Export a host inventory

For hardware reviews or upgrade planning, export each ESXi host's vendor, model, version and VMkernel IPs:

```powershell
Get-VMHost | Select-Object Parent, Name, Version, Build,
    @{n='Vendor';e={$_.ExtensionData.Hardware.SystemInfo.Vendor}},
    @{n='Model'; e={$_.ExtensionData.Hardware.SystemInfo.Model}},
    @{n='VMkIP'; e={(Get-VMHostNetworkAdapter -VMHost $_ -VMKernel).IP -join ';'}} |
  Sort-Object Parent, Name |
  Export-Csv ".\hosts-$(Get-Date -f yyyyMMdd).csv" -NoTypeInformation -Encoding UTF8
```

## 5. List port groups and VLANs

```powershell
# Standard Switch
Get-VirtualPortGroup -Standard | Select-Object Name, VLanId, VirtualSwitchName

# Distributed Switch
Get-VDPortgroup | Select-Object Name, VDSwitch,
    @{n='VlanId';e={$_.VlanConfiguration.VlanId}}, NumPorts
```

## Summary

- A CSV as input means changes can be reviewed beforehand and runs are easy to record.
- Make scripts **safe to re-run**: skip what already exists, list before you delete.
- Keep credentials out of scripts: use `Get-Credential` or `New-VICredentialStoreItem`.
