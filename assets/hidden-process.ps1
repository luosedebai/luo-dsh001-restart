# Starts a process outside the desktop application's job object without showing a console.
#
# History: the original version used Win32_Process.Create (WMI). On this machine a process
# created that way cannot execute .ps1 files: PowerShell exits with code 5 and
# 'Access is denied' before the script runs, so both the tray icon and the restart helper
# died silently right after the launcher logged 'tray created outside the app job, pid N'.
# A plain child process is not an option either: the app's job object blocks the
# notification icon, and a restart helper there would be killed by its own taskkill.
#
# This version hands the command to Task Scheduler, which runs it outside the job object
# and in the user's interactive session:
#   1. a tiny VBScript in %TEMP% starts the real command fully hidden and exits at once,
#      so the helper is orphaned outside the application's process tree;
#   2. a one-shot scheduled task runs that VBScript and is deleted right after it starts.
# wscript.exe has no console window, so nothing flashes.

function New-HiddenProcess {
  param([Parameter(Mandatory = $true)][string]$CommandLine)

  $ErrorActionPreference = 'SilentlyContinue'
  $dir = $env:TEMP
  if (-not $dir) { $dir = [System.IO.Path]::GetTempPath() }

  # Drop launcher scripts older than a day so they do not pile up.
  Get-ChildItem -LiteralPath $dir -Filter 'dsh-hidden-*.vbs' -File -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
    Remove-Item -Force -ErrorAction SilentlyContinue

  $tag = [guid]::NewGuid().ToString('N')
  $vbs = Join-Path $dir ('dsh-hidden-' + $tag + '.vbs')
  # VBScript string literal: double quotes are escaped by doubling, backslashes stay literal.
  $escaped = $CommandLine.Replace('"', '""')
  $script = 'CreateObject("WScript.Shell").Run "' + $escaped + '", 0, False'

  try {
    [System.IO.File]::WriteAllText($vbs, $script, [System.Text.Encoding]::Default)
  } catch {
    return [pscustomobject]@{ ReturnValue = 1; ProcessId = 0 }
  }

  $task = 'dsh-hidden-' + $tag.Substring(0, 8)
  $tr = 'wscript.exe "' + $vbs + '"'
  $created = $false
  & schtasks.exe /Create /TN $task /SC ONCE /ST 00:00 /TR $tr /F | Out-Null
  if ($LASTEXITCODE -eq 0) { $created = $true }

  if (-not $created) {
    Remove-Item -LiteralPath $vbs -Force -ErrorAction SilentlyContinue
    return [pscustomobject]@{ ReturnValue = 1; ProcessId = 0 }
  }

  & schtasks.exe /Run /TN $task | Out-Null
  Start-Sleep -Milliseconds 1200
  & schtasks.exe /Delete /TN $task /F | Out-Null

  return [pscustomobject]@{ ReturnValue = 0; ProcessId = 0 }
}