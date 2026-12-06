param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

$status = git status --porcelain
if (-not $status) {
  Write-Host "Nothing to commit; working tree is already synced."
  exit 0
}

if (-not $Message) {
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  $Message = "Sync updates ($timestamp)"
}

git add -A
git commit -m $Message
git push origin main
Write-Host "Synced cleanly to GitHub (origin/main)."
