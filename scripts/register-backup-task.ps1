<#
.SYNOPSIS
  Registers (or refreshes) the daily Windows task that backs up the Firestore database.

.DESCRIPTION
  Runs `bun scripts/firestore-backup.mjs backup --keep <Keep>` every day at -Time,
  under the current user, from the repository root. Re-running the script simply
  replaces the existing task, so it is safe to run after changing the time or the
  retention count.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/register-backup-task.ps1

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/register-backup-task.ps1 -Time 23:30 -Keep 60
#>
param(
  [string]$TaskName = 'HesbaPOS-FirestoreBackup',
  [string]$Time = '22:00',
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
if (-not (Test-Path $backupScript)) {
  throw "Backup script not found at $backupScript"
}

$action = New-ScheduledTaskAction `
  -Execute $bun `
  -Argument "`"$backupScript`" backup --keep $Keep" `
  -WorkingDirectory $ProjectRoot
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1)
$description = "Daily Firestore backup for Hesb POS (keeps the newest $Keep snapshots in backups\)."

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description $description `
  -Force | Out-Null

$info = Get-ScheduledTaskInfo -TaskName $TaskName
Write-Host "Task '$TaskName' registered."
Write-Host "  runs   : daily at $Time (start when available if the PC was off)"
Write-Host "  command: $bun `"$backupScript`" backup --keep $Keep"
Write-Host "  folder : $ProjectRoot\backups"
Write-Host "  next   : $($info.NextRunTime)"
Write-Host "Remove it at any time with: Unregister-ScheduledTask -TaskName '$TaskName' -Confirm:`$false"
