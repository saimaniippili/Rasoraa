$ErrorActionPreference = 'Continue'
$projectRoot = $PSScriptRoot.TrimEnd('\')
$stopped = [System.Collections.Generic.HashSet[int]]::new()

# Stop only Node processes whose command line points into this Rasoraa checkout.
$projectProcesses = Get-CimInstance Win32_Process -Filter "name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($projectRoot, [System.StringComparison]::OrdinalIgnoreCase) -ge 0 }

foreach ($process in $projectProcesses) {
  if ($stopped.Add([int]$process.ProcessId)) {
    Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped project process $($process.ProcessId)."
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

if ($dockerExe) {
  Push-Location (Join-Path $projectRoot 'backend')
  try {
    & $dockerExe compose down
    if ($LASTEXITCODE -eq 0) {
      Write-Host 'Stopped the PostgreSQL container. Database data is preserved in its Docker volume.' -ForegroundColor Green
    } else {
      Write-Host 'Could not stop PostgreSQL. Check that Docker Desktop is running.' -ForegroundColor Yellow
    }
  } finally {
    Pop-Location
  }
} else {
  Write-Host 'Docker CLI was not found; skipped stopping PostgreSQL.' -ForegroundColor Yellow
}

if ($stopped.Count -eq 0) {
  Write-Host 'No Rasoraa Node processes were running.'
}

Write-Host 'If the frontend/backend PowerShell windows remain open, you can close them now.'
