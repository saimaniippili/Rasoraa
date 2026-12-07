$ErrorActionPreference = 'Stop'

$projectRoot = $PSScriptRoot
$backendDir = Join-Path $projectRoot 'backend'
$frontendModules = Join-Path $projectRoot 'node_modules'
$backendEnv = Join-Path $backendDir '.env'

function Invoke-Npm {
  param([string]$WorkingDirectory, [string[]]$NpmArguments)
  Push-Location $WorkingDirectory
  try {
    & npm.cmd @NpmArguments
    if ($LASTEXITCODE -ne 0) {
      throw "Command failed: npm.cmd $($NpmArguments -join ' ')"
    }
  } finally {
    Pop-Location
  }
}

$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
if ($dockerCommand) {
  $dockerExe = $dockerCommand.Source
} else {
  $dockerCandidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe'),
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe')
  )
  $dockerExe = $dockerCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

if (-not $dockerExe) {
  throw 'Docker CLI was not found. Start or install Docker Desktop, then run this script again.'
}

& $dockerExe info *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'Docker Desktop is installed but not running. Start Docker Desktop, wait until it is ready, then run this script again.'
}

if (-not (Test-Path (Join-Path $backendDir 'node_modules'))) {
  Write-Host 'Installing backend packages...'
  Invoke-Npm -WorkingDirectory $backendDir -NpmArguments @('install')
}

if (-not (Test-Path $frontendModules)) {
  Write-Host 'Installing frontend packages...'
  Invoke-Npm -WorkingDirectory $projectRoot -NpmArguments @('install')
}

if (-not (Test-Path $backendEnv)) {
  Copy-Item (Join-Path $backendDir '.env.example') $backendEnv
  Write-Host 'Created backend/.env from the local development example.'
}

Write-Host 'Starting PostgreSQL...'
Push-Location $backendDir
try {
  & $dockerExe compose up -d
  if ($LASTEXITCODE -ne 0) { throw 'Could not start the PostgreSQL container.' }

  $databaseReady = $false
  for ($attempt = 0; $attempt -lt 30; $attempt += 1) {
    & $dockerExe compose exec -T postgres pg_isready -U rasoraa -d rasoraa *> $null
    if ($LASTEXITCODE -eq 0) { $databaseReady = $true; break }
    Start-Sleep -Seconds 2
  }
  if (-not $databaseReady) { throw 'PostgreSQL did not become ready. Check Docker Desktop and try again.' }
} finally {
  Pop-Location
}

Write-Host 'Applying database migrations...'
Invoke-Npm -WorkingDirectory $backendDir -NpmArguments @('run', 'db:migrate', '--', '--name', 'init')

Push-Location $backendDir
try {
  $menuCount = ('SELECT COUNT(*) FROM "MenuItem";' | & $dockerExe compose exec -T postgres psql -U rasoraa -d rasoraa -tA) -join ''
  $menuCheckExitCode = $LASTEXITCODE
} finally {
  Pop-Location
}
if ($menuCheckExitCode -ne 0) { throw 'Could not check the menu data in PostgreSQL.' }
if ([int]($menuCount.Trim()) -eq 0) {
  Write-Host 'Adding the initial menu and table records...'
  Invoke-Npm -WorkingDirectory $backendDir -NpmArguments @('run', 'db:seed')
}

$apiAlreadyRunning = Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction SilentlyContinue
if (-not $apiAlreadyRunning) {
  Start-Process -FilePath 'powershell.exe' -WorkingDirectory $backendDir -ArgumentList @('-NoExit', '-Command', 'npm.cmd run start:dev')
} else {
  Write-Host 'API already running on port 3001.'
}

$frontendAlreadyRunning = Get-NetTCPConnection -State Listen -LocalPort 5173 -ErrorAction SilentlyContinue
if (-not $frontendAlreadyRunning) {
  Start-Process -FilePath 'powershell.exe' -WorkingDirectory $projectRoot -ArgumentList @('-NoExit', '-Command', 'npm.cmd run dev')
} else {
  Write-Host 'Frontend already running on port 5173.'
}

Start-Sleep -Seconds 3
Start-Process 'http://localhost:5173'

Write-Host ''
Write-Host 'RASORAA is starting.' -ForegroundColor Green
Write-Host 'Website: http://localhost:5173'
Write-Host 'API:     http://localhost:3001/api/health'
Write-Host 'To stop the project later, run .\stop-project.ps1 from the project root.'
