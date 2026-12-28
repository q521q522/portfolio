---
title: 用 PowerCLI 批次管理 VM：CSV 建機、快照與排程刪除
description: 用 PowerCLI 以 CSV 批次建立 VM、批次建立快照並排程自動刪除、清理過期快照，以及匯出主機與 Port Group 清單。
date: 2026-12-28
series: vsphere
order: 8
tags: [PowerCLI, PowerShell, vCenter, Automation, Snapshot]
---

一次要處理十台以上的 VM 時，在 vSphere Client 逐台點選不但慢，也容易出錯。PowerCLI 可以把這些操作寫成腳本，用 CSV 當輸入，每次執行的結果都一樣。

## 準備

```powershell
Install-Module VMware.PowerCLI -Scope CurrentUser
Set-PowerCLIConfiguration -Scope User -ParticipateInCEIP $false -Confirm:$false

# 帳密用 Get-Credential 輸入，不要寫死在腳本裡
Connect-VIServer -Server vcenter.example.com -Credential (Get-Credential)
```

## 一、用 CSV 批次建立 VM

CSV 每一列代表一台 VM：

```text
vmName,template,vmHost,datastore,numCPU,memoryGB,extraDisksGB,ip,mask,gateway,portGroup,note
app-01,tpl-rhel,esxi-01.example.com,ds-01,4,8,50;100,192.0.2.11,255.255.255.0,192.0.2.254,pg-app,demo
```

建立時搭配 **OS Customization Spec** 設定主機名稱與 IP。做法是先複製一份**非永久性（NonPersistent）**的 spec，每台 VM 改完 IP 就用，不會動到原本的 spec：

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

幾個要點：

- **先檢查 VM 是否已存在**，讓腳本可以重複執行。
- 範本名稱可以先比對允許清單，避免用錯範本。
- Windows 的 spec 還可以帶入 DNS 與加入網域的設定。

## 二、批次建立快照，並排程自動刪除

變更作業前通常要先做快照，但快照**忘記刪**是很常見的問題：快照越長越大，最後拖慢效能、塞滿 datastore。

解法是在建立快照時，**同時在 vCenter 建立一個排程工作**，到期自動刪除。這裡用的是 vSphere API 的 `ScheduledTaskManager`：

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

- 排程工作會顯示在 vCenter 的 **Scheduled Tasks**，到時間自動執行，也可以設定 Email 通知。
- 需要保留記憶體狀態時，`New-Snapshot` 加上 `-Memory`。資料量大的 VM 建議不要保留，速度較快，也比較不影響服務。

## 三、清理超過 N 天的快照

當作定期的安全網，找出所有超過保留天數的快照：

```powershell
$days = 7
$old  = Get-VM | Get-Snapshot | Where-Object { $_.Created -lt (Get-Date).AddDays(-$days) }

# 先列出來確認
$old | Select-Object VM, Name, Created, @{n='SizeGB';e={[math]::Round($_.SizeGB,1)}}

# 確認後再刪除
$old | Remove-Snapshot -Confirm:$false
```

## 四、匯出主機清單

盤點硬體或規劃升級時，可以匯出每台 ESXi 的廠牌、型號、版本與 VMkernel IP：

```powershell
Get-VMHost | Select-Object Parent, Name, Version, Build,
    @{n='Vendor';e={$_.ExtensionData.Hardware.SystemInfo.Vendor}},
    @{n='Model'; e={$_.ExtensionData.Hardware.SystemInfo.Model}},
    @{n='VMkIP'; e={(Get-VMHostNetworkAdapter -VMHost $_ -VMKernel).IP -join ';'}} |
  Sort-Object Parent, Name |
  Export-Csv ".\hosts-$(Get-Date -f yyyyMMdd).csv" -NoTypeInformation -Encoding UTF8
```

## 五、列出 Port Group 與 VLAN

```powershell
# Standard Switch
Get-VirtualPortGroup -Standard | Select-Object Name, VLanId, VirtualSwitchName

# Distributed Switch
Get-VDPortgroup | Select-Object Name, VDSwitch,
    @{n='VlanId';e={$_.VlanConfiguration.VlanId}}, NumPorts
```

## 小結

- CSV 當輸入：變更內容可以事先審核，執行紀錄也容易留存。
- 腳本要能**重複執行**：已存在就跳過、先列出再刪除。
- 帳密不要寫在腳本裡：用 `Get-Credential`，或搭配 `New-VICredentialStoreItem`。
