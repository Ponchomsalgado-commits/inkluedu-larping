# InkluEdu - apaga (o reinicia) lo que lanzo inicio.ps1. Solo toca procesos registrados por inicio.ps1.
#   .\emergencia.ps1               apaga web/movil y baja los contenedores
#   .\emergencia.ps1 -Reiniciar    apaga y vuelve a prender (mismo destino de movil)
#   .\emergencia.ps1 -Limpio       ademas BORRA los datos de la base y reconstruye (pide confirmacion)
#   .\emergencia.ps1 -CerrarDocker tambien cierra Docker Desktop
param(
  [switch]$Reiniciar,
  [switch]$Limpio,
  [switch]$CerrarDocker
)
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot
$archivoPid = Join-Path $PSScriptRoot '.inklu-procesos.json'
$movil = 'chrome'

if ($Limpio) {
  Write-Host 'ATENCION: -Limpio borra la base de datos y los archivos subidos del entorno local.' -ForegroundColor Yellow
  $r = Read-Host 'Escribe BORRAR para continuar'
  if ($r -ne 'BORRAR') { Write-Host 'Cancelado, no se toco nada.'; exit 1 }
}

# 1) Procesos registrados (web / movil) y sus hijos
if (Test-Path $archivoPid) {
  $reg = Get-Content $archivoPid -Raw | ConvertFrom-Json
  if ($reg.movil) { $movil = $reg.movil }
  foreach ($id in @($reg.pids)) {
    if ($id -and (Get-Process -Id $id -ErrorAction SilentlyContinue)) {
      taskkill /PID $id /T /F *> $null
      Write-Host "Cerrado proceso $id y sus hijos."
    }
  }
  Remove-Item $archivoPid -Force
} else {
  Write-Host 'No hay registro de procesos (.inklu-procesos.json): si la web o el movil estan abiertos, cierralos con Ctrl+C en su ventana.'
}

# 2) Contenedores
docker info *> $null
if ($LASTEXITCODE -eq 0) {
  if ($Limpio) {
    docker compose down -v
    docker compose build --no-cache api
  } else {
    docker compose down
  }
} else {
  Write-Host 'Docker no esta en marcha: no hay contenedores que bajar.'
}

if ($CerrarDocker) {
  Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue | Stop-Process -Force
  Write-Host 'Docker Desktop cerrado.'
}

# 3) Reinicio
if ($Reiniciar -or $Limpio) {
  if ($CerrarDocker) { Write-Host 'Se reabre Docker Desktop...' }
  & "$PSScriptRoot\inicio.ps1" -Movil $movil
} else {
  Write-Host 'Todo apagado. Para prender:  .\inicio.ps1'
}
