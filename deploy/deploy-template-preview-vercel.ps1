# Deploy apps/web to Vercel (templates only — does not touch EC2 or paddock-gate).
# Prereq: npx vercel login once.
# Usage from repo root: .\deploy\deploy-template-preview-vercel.ps1

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location (Join-Path $Root "apps\web")
npx vercel --prod @args
Write-Host ""
Write-Host "Send David: https://<your-vercel-host>/book/templates"
Write-Host "See docs/david-website-template-preview.md"