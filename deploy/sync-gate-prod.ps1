# Sync David templates nginx snippet on live paddock-phoenix vhost.
# Usage: .\deploy\sync-gate-prod.ps1

param(
  [string]$ServerHost = $(if ($env:PADDOCK_PMS_HOST) { $env:PADDOCK_PMS_HOST } else { "3.146.118.154" }),
  [string]$User = $(if ($env:PADDOCK_PMS_USER) { $env:PADDOCK_PMS_USER } else { "ubuntu" }),
  [string]$Key = $(if ($env:PADDOCK_PMS_SSH_KEY_FILE) { $env:PADDOCK_PMS_SSH_KEY_FILE } else { "C:\Users\123\Desktop\server-access\github-deploy-fuel-staging" })
)

$sshArgs = @("-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=30")
if ($Key) { $sshArgs = @("-i", $Key) + $sshArgs }

ssh @sshArgs "${User}@${ServerHost}" "sed -i 's/\r$//' /var/www/paddock-pms/deploy/apply-edge-config-on-server.sh 2>/dev/null; bash /var/www/paddock-pms/deploy/apply-edge-config-on-server.sh /var/www/paddock-pms"
Write-Host "David templates nginx synced on $ServerHost"