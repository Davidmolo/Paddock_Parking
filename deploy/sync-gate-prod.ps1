# Copy paddock-gate index + nginx return URL to production (one-time or after gate changes).
# Usage:
#   $env:PADDOCK_PMS_HOST = "3.146.118.154"
#   $env:PADDOCK_PMS_USER = "ubuntu"
#   $env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
#   .\deploy\sync-gate-prod.ps1

param(
  [string]$ServerHost = $(if ($env:PADDOCK_PMS_HOST) { $env:PADDOCK_PMS_HOST } else { "3.146.118.154" }),
  [string]$User = $(if ($env:PADDOCK_PMS_USER) { $env:PADDOCK_PMS_USER } else { "ubuntu" }),
  [string]$Key = $env:PADDOCK_PMS_SSH_KEY_FILE,
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
)

if (-not $ServerHost -or -not $User) {
  Write-Error "Set PADDOCK_PMS_HOST and PADDOCK_PMS_USER."
  exit 1
}

$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }

$gateHtml = Join-Path $RepoRoot "deploy\paddock-gate\index.html"
if (-not (Test-Path $gateHtml)) {
  Write-Error "Missing $gateHtml"
  exit 1
}

$remote = @"
set -euo pipefail
APP=/var/www/paddock-pms
sudo mkdir -p /var/www/paddock-gate
sudo cp `"`$APP/deploy/paddock-gate/index.html`" /var/www/paddock-gate/index.html
NGINX_SITE=/etc/nginx/sites-available/paddock-pms
if [[ -f `"`$APP/deploy/nginx.paddock-pms.conf`" ]]; then
  sudo cp `"`$APP/deploy/nginx.paddock-pms.conf`" `"`$NGINX_SITE`"
  sudo nginx -t
  sudo systemctl reload nginx
fi
echo gate-sync-ok
"@

scp @sshArgs $gateHtml "${User}@${ServerHost}:/tmp/paddock-gate-index.html"
ssh @sshArgs "${User}@${ServerHost}" $remote
Write-Host "Gate page and nginx updated on $ServerHost"