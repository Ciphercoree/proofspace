# Fetches this project's Supabase API keys with the Supabase CLI and writes them
# into .env.local. The keys are never printed. Run `npx supabase login` first.
param([string]$ProjectRef = "udneuvfadwgaqreigywr")

$ErrorActionPreference = "Stop"
$envFile = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path $envFile)) { throw ".env.local not found. Copy .env.example to .env.local first." }

$json = npx --yes supabase projects api-keys --project-ref $ProjectRef --reveal --output json 2>$null
if ($LASTEXITCODE -ne 0 -or -not $json) { throw "Couldn't read the keys. Run 'npx supabase login' and try again." }
$keys = $json | ConvertFrom-Json

# Prefer the new publishable/secret keys; fall back to the legacy anon/service_role keys.
$publishable = ($keys | Where-Object { $_.type -eq "publishable" } | Select-Object -First 1).api_key
if (-not $publishable) { $publishable = ($keys | Where-Object { $_.name -eq "anon" } | Select-Object -First 1).api_key }
$secret = ($keys | Where-Object { $_.type -eq "secret" } | Select-Object -First 1).api_key
if (-not $secret) { $secret = ($keys | Where-Object { $_.name -eq "service_role" } | Select-Object -First 1).api_key }
if (-not $publishable -or -not $secret) { throw "The CLI didn't return both keys. Nothing was changed." }
# A masked key (shown with symbols instead of characters) can't be used: refuse it.
foreach ($k in @($publishable, $secret)) {
  if ($k -notmatch '^[A-Za-z0-9._-]+$') { throw "The CLI returned a masked key. Nothing was changed." }
}

$lines = Get-Content $envFile | ForEach-Object {
  if ($_ -match '^NEXT_PUBLIC_SUPABASE_URL=') { "NEXT_PUBLIC_SUPABASE_URL=https://$ProjectRef.supabase.co" }
  elseif ($_ -match '^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=') { "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$publishable" }
  elseif ($_ -match '^SUPABASE_SERVICE_ROLE_KEY=') { "SUPABASE_SERVICE_ROLE_KEY=$secret" }
  else { $_ }
}
Set-Content -Path $envFile -Value $lines -Encoding utf8NoBOM
Write-Host "Saved the publishable and secret keys to .env.local (not shown)."
