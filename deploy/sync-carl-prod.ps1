# Copy Carl import (runtime-state + uploads) to production EC2.
# Usage:
#   $env:PADDOCK_PMS_HOST = "3.146.118.154"
#   $env:PADDOCK_PMS_USER = "ubuntu"
#   .\deploy\sync-carl-prod.ps1
# Requires SSH key loaded (same as GitHub Actions) or `-i path\to\key`.

param(
  [string]$ServerHost = $env:PADDOCK_PMS_HOST,
  [string]$User = $env:PADDOCK_PMS_USER,
  [string]$Key = $env:PADDOCK_PMS_SSH_KEY_FILE,
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
)

if (-not $ServerHost -or -not $User) {
  Write-Error "Set PADDOCK_PMS_HOST and PADDOCK_PMS_USER (e.g. ubuntu@3.146.118.154)."
  exit 1
}

$state = Join-Path $RepoRoot "apps\api\data\runtime-state.json"
$apiEnv = Join-Path $RepoRoot "apps\api\.env"
$uploadsRoot = Join-Path $RepoRoot "apps\api\uploads"
if (Test-Path $apiEnv) {
  foreach ($line in Get-Content $apiEnv) {
    if ($line -match '^\s*UPLOADS_DIR=(.+)$') {
      $uploadsRoot = $Matches[1].Trim()
      break
    }
  }
}
$uploads = Join-Path $uploadsRoot "carl"
if (-not (Test-Path $state)) {
  Write-Error "Missing $state — run Carl import locally first."
  exit 1
}
if (-not (Test-Path $uploads)) {
  Write-Error "Missing $uploads — run Carl import / wiring first."
  exit 1
}

$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }
$target = "${User}@${ServerHost}"
$remoteBase = "/var/www/paddock-pms/apps/api"

Write-Host "Stopping API on server..."
ssh @sshArgs $target "pm2 stop paddock-pms-api || true"

Write-Host "Uploading runtime-state.json..."
scp @sshArgs $state "${target}:${remoteBase}/data/runtime-state.json"

Write-Host "Uploading uploads/carl (recursive)..."
ssh @sshArgs $target "mkdir -p ${remoteBase}/uploads/carl"
scp @sshArgs -r $uploads "${target}:${remoteBase}/uploads/"

Write-Host "Starting API..."
ssh @sshArgs $target "pm2 start paddock-pms-api; pm2 save; curl -fsS http://127.0.0.1:4040/health"

Write-Host "Done. Verify: https://pms.phoenixstorageyards.com/customers (search Pulsar)."