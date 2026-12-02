# Copy QUICKBOOKS_* from local apps/api/.env onto production (never committed).
# Usage:
#   $env:PADDOCK_PMS_HOST = "3.146.118.154"
#   $env:PADDOCK_PMS_USER = "ubuntu"
#   $env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
#   .\deploy\sync-quickbooks-env-prod.ps1

param(
  [string]$ServerHost = $env:PADDOCK_PMS_HOST,
  [string]$User = $env:PADDOCK_PMS_USER,
  [string]$Key = $env:PADDOCK_PMS_SSH_KEY_FILE,
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path,
  [string]$ProdRedirect = "https://pms.phoenixstorageyards.com/api/quickbooks/callback"
)

if (-not $ServerHost -or -not $User) {
  Write-Error "Set PADDOCK_PMS_HOST and PADDOCK_PMS_USER."
  exit 1
}

$localEnv = Join-Path $RepoRoot "apps\api\.env"
if (-not (Test-Path $localEnv)) {
  Write-Error "Missing $localEnv"
  exit 1
}

$lines = New-Object System.Collections.Generic.List[string]
foreach ($raw in Get-Content $localEnv) {
  if ($raw -match "^\s*#" -or $raw -notmatch "^QUICKBOOKS_") { continue }
  if ($raw -match "^([^=]+)=(.*)$") {
    $name = $matches[1].Trim()
    $val = $matches[2].Trim().Trim('"')
    if ($name -eq "QUICKBOOKS_REDIRECT_URI") { $val = $ProdRedirect }
    $lines.Add("${name}=${val}")
  }
}
if (-not ($lines | Where-Object { $_ -like "QUICKBOOKS_CLIENT_ID=*" })) {
  Write-Error "Local QUICKBOOKS_CLIENT_ID is missing."
  exit 1
}
if (-not ($lines | Where-Object { $_ -like "QUICKBOOKS_CLIENT_SECRET=*" })) {
  Write-Error "Local QUICKBOOKS_CLIENT_SECRET is missing."
  exit 1
}
if (-not ($lines | Where-Object { $_ -like "QUICKBOOKS_SYNC_*" })) {
  $lines.Add("QUICKBOOKS_SYNC_ENABLED=true")
  $lines.Add("QUICKBOOKS_SYNC_CRON=0 */6 * * *")
}

$frag = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllLines($frag, $lines)
$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }
$target = "${User}@${ServerHost}"

Write-Host "Uploading QuickBooks env fragment..."
scp @sshArgs $frag "${target}:/tmp/paddock-qb.env"

$remote = @'
set -e
ENV_FILE=/var/www/paddock-pms/apps/api/.env
cp "$ENV_FILE" "${ENV_FILE}.bak.qb"
grep -v "^QUICKBOOKS_" "$ENV_FILE" > "${ENV_FILE}.new"
cat /tmp/paddock-qb.env >> "${ENV_FILE}.new"
mv "${ENV_FILE}.new" "$ENV_FILE"
chmod 600 "$ENV_FILE"
rm -f /tmp/paddock-qb.env
pm2 reload paddock-pms-api --update-env
sleep 2
curl -fsS http://127.0.0.1:4040/quickbooks/status | grep -o '"ready":[^,]*'
'@
ssh @sshArgs $target $remote
Remove-Item $frag -Force
Write-Host "Done."