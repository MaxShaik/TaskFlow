$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Run-Npm { & npm.cmd @args; if ($LASTEXITCODE -ne 0) { throw "npm command failed: $args" } }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22 LTS first (https://nodejs.org/).' }
if (-not (Test-Path .env)) {
  Write-Host 'Create an empty PostgreSQL database named taskflow in pgAdmin first.'
  $dbUser = Read-Host 'PostgreSQL username (Enter = postgres)'; if (-not $dbUser) { $dbUser = 'postgres' }
  $dbPort = Read-Host 'PostgreSQL port (Enter = 5432)'; if (-not $dbPort) { $dbPort = '5432' }
  $secure = Read-Host 'PostgreSQL password' -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $pw = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  $escaped = [Uri]::EscapeDataString($pw); $usr = [Uri]::EscapeDataString($dbUser)
  $secret = & node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
  $demo = & node -e "console.log(require('node:crypto').randomBytes(12).toString('hex'))"
  $content = "DATABASE_URL=`"postgresql://${usr}:${escaped}@localhost:${dbPort}/taskflow?schema=public`"`nJWT_SECRET=`"$secret`"`nPORT=3000`nHOST=127.0.0.1`nDEMO_PASSWORD=`"$demo`"`n"
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'),$content,(New-Object System.Text.UTF8Encoding($false)))
  Remove-Variable pw,escaped,secret,content
}
Run-Npm install
Run-Npm run db:generate
Run-Npm run db:deploy
Run-Npm test
$answer = Read-Host 'Add demo data? (Y/n)'; if ($answer -notin @('n','N')) { Run-Npm run db:seed; Write-Host 'Demo login: max@taskflow.test. Password: DEMO_PASSWORD in local .env.' }
Write-Host 'Setup complete. Run START.cmd.'
