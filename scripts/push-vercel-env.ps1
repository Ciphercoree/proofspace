# Copies the server settings from .env.local into the linked Vercel project's
# Production environment. Values are never printed.
#
# Before running: `npx vercel login`, then `npx vercel link` in this folder
# (pick the existing "proofspace" project).
param(
  [Parameter(Mandatory = $true)][string]$SiteUrl,
  [string]$Environment = "production"
)

$ErrorActionPreference = "Stop"
$root = Join-Path $PSScriptRoot ".."
$envFile = Join-Path $root ".env.local"
if (-not (Test-Path (Join-Path $root ".vercel\project.json"))) { throw "Not linked yet. Run 'npx vercel link' in the project folder first." }
if (-not (Test-Path $envFile)) { throw ".env.local not found." }

$values = @{}
Get-Content $envFile | ForEach-Object {
  if ($_ -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$') { $values[$Matches[1]] = $Matches[2].Trim().Trim('"') }
}

# The live address replaces the localhost one, and the daily job gets its own secret.
$values["NEXT_PUBLIC_SITE_URL"] = $SiteUrl.TrimEnd("/")
if (-not $values["CRON_SECRET"]) {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
  $values["CRON_SECRET"] = [Convert]::ToBase64String($bytes).TrimEnd("=").Replace("+", "-").Replace("/", "_")
}

$names = @(
  "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY", "CRON_SECRET",
  "ANTHROPIC_API_KEY", "AI_PROVIDER", "AI_MODEL",
  "RESEND_API_KEY", "EMAIL_FROM",
  "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_PRO_MONTHLY", "STRIPE_PRICE_PRO_YEARLY",
  "STRIPE_PRICE_STUDIO_MONTHLY", "STRIPE_PRICE_STUDIO_YEARLY"
)

Push-Location $root
try {
  foreach ($name in $names) {
    $value = $values[$name]
    if (-not $value) { continue }
    # The value goes in through stdin, never on the command line. npx.cmd (not the
    # npx.ps1 wrapper) is used because only it passes piped input on to Vercel.
    $kind = if ($name -like "NEXT_PUBLIC_*") { "--no-sensitive" } else { "--sensitive" }
    foreach ($attempt in 1..2) {
      $null = ($value | npx.cmd --yes vercel env add $name --environment $Environment --force $kind --yes 2>&1)
      if ($LASTEXITCODE -eq 0) { break }
    }
    if ($LASTEXITCODE -ne 0) { throw "Couldn't set $name. Nothing was printed; check 'npx vercel env ls'." }
    Write-Host "Set $name"
  }
} finally { Pop-Location }
Write-Host "Done. Redeploy for the new settings to take effect."
