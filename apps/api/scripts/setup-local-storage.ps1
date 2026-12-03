# Create SSD upload root and copy legacy apps/api/uploads if needed.
$ErrorActionPreference = "Stop"
$apiRoot = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $apiRoot ".env"
$uploadsDir = "D:\azfs\paddock-storage\uploads"

if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    $t = $line.Trim()
    if (-not $t -or $t.StartsWith("#")) { continue }
    if ($t -match '^UPLOADS_DIR=(.+)$') {
      $uploadsDir = $Matches[1].Trim()
      break
    }
  }
}

$legacy = Join-Path $apiRoot "uploads"
New-Item -ItemType Directory -Force -Path $uploadsDir | Out-Null

$destCarl = Join-Path $uploadsDir "carl"
$hasFiles = Test-Path $destCarl

if (-not $hasFiles -and (Test-Path $legacy)) {
  Write-Host "Copying $legacy -> $uploadsDir (one-time)..."
  robocopy $legacy $uploadsDir /E /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null
  if ($LASTEXITCODE -ge 8) {
    throw "robocopy failed with exit $LASTEXITCODE"
  }
} else {
  Write-Host "Upload root ready: $uploadsDir"
}

Write-Host "UPLOADS_DIR should be: $uploadsDir"