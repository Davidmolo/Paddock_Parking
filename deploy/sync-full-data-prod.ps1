# Push Carl runtime + document uploads to production and reload Mongo entity collections.
# Usage:
#   $env:PADDOCK_PMS_HOST = "3.146.118.154"
#   $env:PADDOCK_PMS_USER = "ubuntu"
#   $env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
#   .\deploy\sync-full-data-prod.ps1

param(
  [string]$ServerHost = $(if ($env:PADDOCK_PMS_HOST) { $env:PADDOCK_PMS_HOST } else { "3.146.118.154" }),
  [string]$User = $(if ($env:PADDOCK_PMS_USER) { $env:PADDOCK_PMS_USER } else { "ubuntu" }),
  [string]$Key = $env:PADDOCK_PMS_SSH_KEY_FILE,
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
)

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
  Write-Error "Missing $state — run Carl import (see docs/carl-data-migration.md)."
  exit 1
}
if (-not (Test-Path $uploads)) {
  Write-Error "Missing $uploads — run Carl import / wiring first."
  exit 1
}

Write-Host "Local Carl snapshot:"
node -e "const fs=require('fs'); const j=JSON.parse(fs.readFileSync(process.argv[1],'utf8')); const c=j.customers.filter(x=>String(x.id).startsWith('carl-c-')); console.log({carlCustomers:c.length,lots:j.lots.length,invoices:j.invoices.length});" $state

Push-Location (Join-Path $RepoRoot "apps\api")
pnpm run db:migrate-entities
pnpm run db:verify-carl
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }
$target = "${User}@${ServerHost}"
$remoteBase = "/var/www/paddock-pms/apps/api"

Write-Host "Uploading runtime-state.json to server (backup + migrate on host)..."
ssh @sshArgs $target "pm2 stop paddock-pms-api || true"
scp @sshArgs $state "${target}:${remoteBase}/data/runtime-state.json"

Write-Host "Uploading uploads/carl (this may take a while)..."
ssh @sshArgs $target "mkdir -p ${remoteBase}/uploads/carl"
scp @sshArgs -r $uploads "${target}:${remoteBase}/uploads/"

Write-Host "Migrate entity collections on server (same DB + local file)..."
ssh @sshArgs $target "cd ${remoteBase} && pnpm run db:migrate-entities && pnpm run db:verify-carl"
ssh @sshArgs $target "pm2 start paddock-pms-api --update-env; pm2 save"
ssh @sshArgs $target "curl -fsS http://127.0.0.1:4040/health"

Write-Host "Done. In staff PMS, search customers for Pulsar and open a Carl document."