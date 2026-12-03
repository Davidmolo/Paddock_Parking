# Build carl-data.tgz (runtime-state.json + uploads/carl) for GitHub Actions EC2 sync.
# Usage: .\deploy\pack-carl-data.ps1
# Then:  gh release upload carl-data deploy-artifacts/carl-data.tgz --repo Davidmolo/Paddock_Parking --clobber

param(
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
$outDir = Join-Path $RepoRoot "deploy-artifacts"
$outFile = Join-Path $outDir "carl-data.tgz"

foreach ($p in @($state, $uploads)) {
  if (-not (Test-Path $p)) {
    Write-Error "Missing $p"
    exit 1
  }
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
if (Test-Path $outFile) { Remove-Item $outFile -Force }

$staging = Join-Path $env:TEMP "paddock-carl-pack"
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $staging "data") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $staging "uploads") | Out-Null

Copy-Item $state (Join-Path $staging "data\runtime-state.json")
Copy-Item $uploads (Join-Path $staging "uploads\carl") -Recurse

Write-Host "Creating $outFile ..."
if (Get-Command tar -ErrorAction SilentlyContinue) {
  Push-Location $staging
  tar -czf $outFile data uploads
  Pop-Location
} else {
  Write-Error "tar not found (Windows 10+ required)."
  exit 1
}

$mb = [math]::Round((Get-Item $outFile).Length / 1MB, 1)
Write-Host "Wrote $outFile ($mb MB). Upload with:"
Write-Host '  gh release create carl-data --repo Davidmolo/Paddock_Parking --title "Carl data bundle" deploy-artifacts/carl-data.tgz'
Write-Host "  — or —"
Write-Host '  gh release upload carl-data deploy-artifacts/carl-data.tgz --repo Davidmolo/Paddock_Parking --clobber'
Write-Host "Then run GitHub Actions: Sync Carl data to EC2"

Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue