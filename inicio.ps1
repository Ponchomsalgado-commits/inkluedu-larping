# InkluEdu - prende todo (backend + web + movil). Ejecutar desde la raiz:  .\inicio.ps1 [-Movil chrome|emulador|telefono|ninguno]
# Si PowerShell lo bloquea:  powershell -ExecutionPolicy Bypass -File .\inicio.ps1
param(
  [ValidateSet('chrome', 'emulador', 'telefono', 'ninguno')]
  [string]$Movil = 'chrome',
  # -Rapido: web compilada (build de produccion) y Flutter en --release. Mucho menos RAM y sin lag; sin recarga en caliente.
  [switch]$Rapido
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$archivoPid = Join-Path $PSScriptRoot '.inklu-procesos.json'

function Puerto-Abierto([int]$p) {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $ok = $c.ConnectAsync('127.0.0.1', $p).Wait(800)
    $c.Close()
    return $ok
  } catch { return $false }
}

$script:n = 0
function Paso($t) {
  $script:n++
  Write-Host ''
  Write-Host ("  [{0}/4] {1}" -f $script:n, $t.ToUpper()) -ForegroundColor Cyan
  Write-Host ('  ' + ('-' * 56)) -ForegroundColor DarkGray
}
function Fila($etq, $valor, $nota = '') {
  Write-Host ('  {0,-16}' -f $etq) -NoNewline -ForegroundColor Gray
  Write-Host $valor -NoNewline -ForegroundColor White
  if ($nota) { Write-Host "   $nota" -NoNewline -ForegroundColor DarkGray }
  Write-Host ''
}
function Leer-Env($k, $def) {
  $m = Select-String -Path "$PSScriptRoot\.env" -Pattern "^$k=(\d+)" -ErrorAction SilentlyContinue
  if ($m) { $m.Matches.Groups[1].Value } else { $def }
}

# 1) Docker Desktop
Paso 'Docker Desktop'
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $exe = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  if (-not (Test-Path $exe)) { throw 'No encuentro Docker Desktop. Abrelo a mano y vuelve a ejecutar .\inicio.ps1' }
  Write-Host 'Abriendo Docker Desktop (puede tardar un minuto)...'
  Start-Process $exe
  $listo = $false
  1..40 | ForEach-Object {
    if (-not $listo) {
      Start-Sleep 3
      docker info *> $null
      if ($LASTEXITCODE -eq 0) { $listo = $true }
    }
  }
  if (-not $listo) { throw 'Docker no arranco en 2 minutos. Abrelo a mano y vuelve a ejecutar.' }
}
Write-Host 'Docker listo.'

# 2) Backend + Postgres + S3 (idempotente)
Paso 'Backend, base de datos y almacenamiento'
& "$PSScriptRoot\setup.ps1"

$procesos = @()

# 3) Web (profesor)
Paso 'Web (profesor)'
if (-not (Test-Path "$PSScriptRoot\web\node_modules")) {
  Push-Location "$PSScriptRoot\web"; npm install; Pop-Location
}
if (Puerto-Abierto 5174) {
  Write-Host 'La web ya responde en 5174; se reutiliza (no se lanza otra).'
} else {
  $web = Start-Process powershell -PassThru -WorkingDirectory "$PSScriptRoot\web" `
    -ArgumentList '-NoExit', '-Command', "`$Host.UI.RawUI.WindowTitle='InkluEdu web'; $(if ($Rapido) { 'npm run rapido' } else { 'npm run dev' })"
  $procesos += $web.Id
  Write-Host "Web lanzada en otra ventana (PID $($web.Id))."
}

# 4) Movil (alumno)
Paso "Movil ($Movil)"
if ($Movil -ne 'ninguno') {
  switch ($Movil) {
    'chrome'   { $api = 'http://localhost:3100'; $dispositivo = '-d chrome --web-port 5175' }
    'emulador' { $api = 'http://10.0.2.2:3100'; $dispositivo = '' }
    'telefono' {
      $ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
        Select-Object -First 1).IPv4Address.IPAddress
      if (-not $ip) { throw 'No pude detectar la IP del PC. Usa: flutter run --dart-define=API_URL=http://TU_IP:3100' }
      $api = "http://${ip}:3100"; $dispositivo = ''
      Write-Host "Telefono: usa la IP $ip. Si no conecta, abre el puerto 3100 en el Firewall de Windows (ver SETUP.md)." -ForegroundColor Yellow
    }
  }
  $cmd = "`$Host.UI.RawUI.WindowTitle='InkluEdu movil'; flutter run $dispositivo $(if ($Rapido) { '--release' }) --dart-define=API_URL=$api"
  $mov = Start-Process powershell -PassThru -WorkingDirectory "$PSScriptRoot\mobile" -ArgumentList '-NoExit', '-Command', $cmd
  $procesos += $mov.Id
  Write-Host "Movil lanzado en otra ventana (PID $($mov.Id)) con API_URL=$api"
} else {
  Write-Host 'Movil omitido.'
}

# 5) Registro de lo lanzado (para que emergencia.ps1 solo cierre esto)
@{ pids = $procesos; movil = $Movil; inicio = (Get-Date).ToString('s') } | ConvertTo-Json | Set-Content $archivoPid -Encoding utf8

$pApi = Leer-Env 'API_PORT' 3100
$pS3  = Leer-Env 'S3_PORT' 8333
$base = "http://localhost:$pApi"

Write-Host ''
Write-Host '  ==================== INKLUEDU LISTO ====================' -ForegroundColor Green

Write-Host "`n  SERVICIOS" -ForegroundColor Cyan
Fila 'Web profesor' 'http://localhost:5174'
Fila 'API' "$base/api/v1"
Fila 'Movil' $(if ($Movil -eq 'chrome') { 'http://localhost:5175' } elseif ($Movil -eq 'ninguno') { 'omitido' } else { $Movil }) $(if ($Movil -eq 'chrome') { '(alumno, en Chrome)' } elseif ($Movil -ne 'ninguno') { '(alumno, en el dispositivo)' })
Fila 'Modo' $(if ($Rapido) { 'rapido (produccion)' } else { 'desarrollo (recarga en caliente)' })
Fila 'Almacenamiento' "http://localhost:$pS3" '(S3)'

Write-Host "`n  URLS PARA PROBAR" -ForegroundColor Cyan
Fila 'Health' "$base/api/v1/health" 'estado de API, BD y S3'
Fila 'Swagger' "$base/api/docs" 'probar endpoints'
Fila 'Login (POST)' "$base/api/v1/auth/login" 'email + password'

Write-Host "`n  USUARIOS DE PRUEBA  (clave: Demo12345)" -ForegroundColor Cyan
Fila 'Profesor' 'profe@demo.test' 'salon DEMA42'
Fila 'Alumno 1' 'alumno1@demo.test'
Fila 'Alumno 2' 'alumno2@demo.test'

Write-Host "`n  COMANDOS" -ForegroundColor Cyan
Fila 'Apagar' '.\emergencia.ps1'
Fila 'Reiniciar' '.\emergencia.ps1 -Reiniciar'
Fila 'Logs API' 'docker compose logs -f api'
Write-Host ''
