# InkluEdu - preparación del entorno local (idempotente). Ejecutar desde la raíz:  .\setup.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Nuevo-Secreto { -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ }) }

# 1) .env con secretos aleatorios (solo si no existe)
if (-not (Test-Path .env)) {
  $e = Get-Content .env.example -Raw
  $e = $e -replace '(?m)^JWT_SECRET=.*$', "JWT_SECRET=$(Nuevo-Secreto)"
  $e = $e -replace '(?m)^JWT_REFRESH_SECRET=.*$', "JWT_REFRESH_SECRET=$(Nuevo-Secreto)"
  $pw = Nuevo-Secreto
  $e = $e -replace 'cambia-esta-clave', $pw
  Set-Content .env $e -Encoding utf8
  Write-Host 'Creado .env con secretos aleatorios.'
} else { Write-Host '.env ya existe, se conserva.' }

# 2) Backend + Postgres + SeaweedFS
docker compose up -d --build
$puerto = (Select-String -Path .env -Pattern '^API_PORT=(\d+)').Matches.Groups[1].Value
if (-not $puerto) { $puerto = 3100 }
Write-Host "Esperando a la API en el puerto $puerto ..."
$ok = $false
1..60 | ForEach-Object {
  if (-not $ok) {
    try { $r = Invoke-RestMethod "http://localhost:$puerto/api/v1/health" -TimeoutSec 3; if ($r.status -eq 'ok') { $ok = $true } } catch { Start-Sleep 3 }
  }
}
if (-not $ok) { throw 'La API no respondió. Revisa: docker compose logs api' }

# 3) Datos de demostración (sintéticos, idempotente)
docker compose exec -T api npm run seed

# 4) Dependencias de la web
Push-Location web; npm install; Pop-Location

Write-Host "`nListo. API: http://localhost:$puerto/api/v1/health"
Write-Host 'Web:  cd web; npm run dev   -> http://localhost:5174'
Write-Host 'Lee SETUP.md para probar web y móvil.'
