<#
.SYNOPSIS
  Registers the daily Windows tasks that back up Firestore and check that backup.

.DESCRIPTION
  Two tasks are installed under the current user, from the repository root:
    1. <TaskName>        - runs `bun scripts/firestore-backup.mjs backup --keep <Keep>` at -Time;
    2. <TaskName>-Health - runs `bun scripts/check-backup-health.mjs` at -HealthTime, which exits
       non-zero (and emails the owner when AgentMail is configured) if the newest snapshot is
       missing, empty, unencrypted or stale.

  Re-running the script replaces both tasks, so it is safe after changing times or retention.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/register-backup-task.ps1

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/register-backup-task.ps1 -Time 23:30 -Keep 60
#>
param(
  [string]$TaskName = 'HesbaPOS-FirestoreBackup',
  [string]$Time = '22:00',
  [string]$HealthTime = '22:30',
  [int]$Keep = 30,
  [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'

$bun = (Get-Command bun -ErrorAction SilentlyContinue).Source
if (-not $bun) { $bun = $env:FREEBUFF_BUN }
if (-not $bun -or -not (Test-Path $bun)) {
  throw 'bun was not found. Install Bun or set FREEBUFF_BUN to its full path, then run this script again.'
}

$backupScript = Join-Path $ProjectRoot 'scripts\firestore-backup.mjs'
$healthScript = Join-Path $ProjectRoot 'scripts\check-backup-health.mjs'
foreach ($script in @($backupScript, $healthScript)) {
  if (-not (Test-Path $script)) { throw "Script not found at $script" }
}

$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1)

function Register-HesbaTask {
  param(
    [string]$Name,
    [string]$ScriptPath,
    [string]$Arguments,
    [datetime]$At,
    [string]$Description
  )

  $command = ('"{0}" {1}' -f $ScriptPath, $Arguments).Trim()
  $action = New-ScheduledTaskAction -Execute $bun -Argument $command -WorkingDirectory $ProjectRoot
  $trigger = New-ScheduledTaskTrigger -Daily -At $At

  Register-ScheduledTask -TaskName $Name -Action $action -Trigger $trigger -Settings $settings -Description $Description -Force | Out-Null

  $info = Get-ScheduledTaskInfo -TaskName $Name
  Write-Host ("Task '{0}' registered. Next run: {1}" -f $Name, $info.NextRunTime)
}

Register-HesbaTask -Name $TaskName -ScriptPath $backupScript -Arguments "backup --keep $Keep" -At $Time `
  -Description ("Daily Firestore backup for Hesb POS (keeps the newest {0} encrypted snapshots in backups\)." -f $Keep)

Register-HesbaTask -Name "$TaskName-Health" -ScriptPath $healthScript -Arguments '' -At $HealthTime `
  -Description 'Checks the newest Hesb POS backup: freshness, integrity, encryption. Emails the owner on failure.'

Write-Host ''
Write-Host ("  folder : {0}\backups" -f $ProjectRoot)
Write-Host ("  key    : {0}\.hesba\backup.key (set HESBA_BACKUP_KEY_FILE to move it)" -f $env:USERPROFILE)
Write-Host 'Remove both tasks with:'
Write-Host ('  Unregister-ScheduledTask -TaskName ''{0}'' -Confirm:$false' -f $TaskName)
Write-Host ('  Unregister-ScheduledTask -TaskName ''{0}-Health'' -Confirm:$false' -f $TaskName)
