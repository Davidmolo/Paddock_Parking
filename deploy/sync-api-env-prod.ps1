# Merge API runtime vars from local apps/api/.env onto production (gitignored — never committed).
# Usage:
#   $env:PADDOCK_PMS_HOST = "3.146.118.154"
#   $env:PADDOCK_PMS_USER = "ubuntu"
#   $env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
#   .\deploy\sync-api-env-prod.ps1

param(
  [string]$ServerHost = $(if ($env:PADDOCK_PMS_HOST) { $env:PADDOCK_PMS_HOST } else { "3.146.118.154" }),
  [string]$User = $(if ($env:PADDOCK_PMS_USER) { $env:PADDOCK_PMS_USER } else { "ubuntu" }),
  [string]$Key = $env:PADDOCK_PMS_SSH_KEY_FILE,
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path,
  [string]$ProdRedirect = "https://pms.phoenixstorageyards.com/api/quickbooks/callback"
)

$prefixes = @(
  "DB_URI",
  "JWT_SECRET",
  "CORS_ORIGIN",
  "APP_URL",
  "STAFF_WEB_URL",
  "SMTP_",
  "MAIL_FROM",
  "OPS_DIGEST_EMAIL",
  "QUICKBOOKS_",
  "S3_",
  "AWS_",
  "UPLOADS_DIR"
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
  if ($raw -match "^\s*#") { continue }
  if ($raw -notmatch "^([^=]+)=(.*)$") { continue }
  $name = $matches[1].Trim()
  $val = $matches[2].Trim().Trim('"')
  $keep = $false
  foreach ($p in $prefixes) {
    if ($name -eq $p -or $name.StartsWith($p)) { $keep = $true; break }
  }
  if (-not $keep) { continue }
  if ($name -eq "QUICKBOOKS_REDIRECT_URI") { $val = $ProdRedirect }
  if ($name -eq "UPLOADS_DIR") { $val = "/var/www/paddock-pms/storage/uploads" }
  if ($name -eq "DB_URI" -and -not $val) {
    Write-Error "DB_URI is empty in local .env — required for live Mongo."
    exit 1
  }
  if ($name -eq "JWT_SECRET" -and -not $val) {
    Write-Error "JWT_SECRET is empty in local .env."
    exit 1
  }
  $lines.Add("${name}=${val}")
}

if (-not ($lines | Where-Object { $_ -like "DB_URI=*" })) {
  Write-Error "DB_URI missing in local .env"
  exit 1
}
if (-not ($lines | Where-Object { $_ -like "JWT_SECRET=*" })) {
  Write-Error "JWT_SECRET missing in local .env"
  exit 1
}

$frag = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllLines($frag, $lines)
$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }
$target = "${User}@${ServerHost}"

Write-Host "Uploading API env fragment (Mongo, JWT, S3, mail, QuickBooks)..."
scp @sshArgs $frag "${target}:/tmp/paddock-api.env"

$remote = @'
set -e
ENV_FILE=/var/www/paddock-pms/apps/api/.env
mkdir -p "$(dirname "$ENV_FILE")"
touch "$ENV_FILE"
cp "$ENV_FILE" "${ENV_FILE}.bak.$(date +%Y%m%d%H%M%S)"
new="${ENV_FILE}.new"
grep -v "^DB_URI=" "$ENV_FILE" | grep -v "^JWT_SECRET=" | grep -v "^CORS_ORIGIN=" | grep -v "^APP_URL=" | grep -v "^STAFF_WEB_URL=" | grep -v "^SMTP_" | grep -v "^MAIL_FROM=" | grep -v "^OPS_DIGEST_EMAIL=" | grep -v "^QUICKBOOKS_" | grep -v "^S3_" | grep -v "^AWS_" | grep -v "^UPLOADS_DIR=" | grep -v "^PORT=" | grep -v "^NODE_ENV=" > "$new" || true
cat /tmp/paddock-api.env >> "$new"
{
  echo "PORT=4040"
  echo "NODE_ENV=production"
} >> "$new"
mv "$new" "$ENV_FILE"
chmod 600 "$ENV_FILE"
rm -f /tmp/paddock-api.env
pm2 reload paddock-pms-api --update-env
sleep 4
curl -fsS http://127.0.0.1:4040/health
'@
ssh @sshArgs $target $remote
Remove-Item $frag -Force
Write-Host "Production API env synced (storage_pms + JWT)."