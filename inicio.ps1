# InkluEdu - un solo script para todo. Desde la raiz, sin escribir ".\":
#   npm start              prende backend + web + movil (Chrome)
#   npm stop               apaga todo
#   npm run limpio         apaga, BORRA la base de datos y vuelve a prender
# Opciones directas:  .\inicio.ps1 [-Movil chrome|emulador|telefono|ninguno] [-Rapido] [-Apagar] [-Limpio] [-CerrarDocker]
param(
  [ValidateSet('chrome', 'emulador', 'telefono', 'ninguno')]
  [string]$Movil = 'chrome',
  [switch]$Rapido,        # web compilada y Flutter --release: menos RAM, sin recarga en caliente
  [switch]$Apagar,        # apaga web/movil y baja los contenedores
  [switch]$Limpio,        # apaga, borra datos (pide confirmacion) y vuelve a prender
  [switch]$CerrarDocker   # con -Apagar: cierra tambien Docker Desktop
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$archivoPid = Join-Path $PSScriptRoot '.inklu-procesos.json'

function Puerto-Abierto([int]$p) {
  # Prueba IPv4 (127.0.0.1) e IPv6 (::1): vite escucha solo en ::1 y probando solo IPv4 parecia apagado.
  foreach ($dir in '127.0.0.1', '::1') {
    try {
      $ip = [System.Net.IPAddress]::Parse($dir)
      $c = New-Object System.Net.Sockets.TcpClient($ip.AddressFamily)
      $ok = $c.ConnectAsync($ip, $p).Wait(800)
      $c.Close()
      if ($ok) { return $true }
    } catch { }
  }
  return $false
}
function Docker-Activo { docker info *> $null; return ($LASTEXITCODE -eq 0) }
function Leer-Env($k, $def) {
  $m = Select-String -Path "$PSScriptRoot\.env" -Pattern "^$k=(\d+)" -ErrorAction SilentlyContinue
  if ($m) { $m.Matches.Groups[1].Value } else { $def }
}
function Nuevo-Secreto { -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ }) }
$script:n = 0
function Paso($t) {
  $script:n++
  Write-Host ("`n  [{0}/4] {1}" -f $script:n, $t.ToUpper()) -ForegroundColor Cyan
  Write-Host ('  ' + ('-' * 56)) -ForegroundColor DarkGray
}
function Fila($etq, $valor, $nota = '') {
  Write-Host ('  {0,-16}' -f $etq) -NoNewline -ForegroundColor Gray
  Write-Host $valor -NoNewline -ForegroundColor White
  if ($nota) { Write-Host "   $nota" -NoNewline -ForegroundColor DarkGray }
  Write-Host ''
}

# ---------- APAGAR ----------
if ($Apagar -or $Limpio) {
  if ($Limpio) {
    Write-Host 'ATENCION: -Limpio borra la base de datos y los archivos subidos del entorno local.' -ForegroundColor Yellow
    if ((Read-Host 'Escribe BORRAR para continuar') -ne 'BORRAR') { Write-Host 'Cancelado, no se toco nada.'; exit 1 }
  }
  if (Test-Path $archivoPid) {
    $reg = Get-Content $archivoPid -Raw | ConvertFrom-Json
    if ($reg.movil -and -not $PSBoundParameters.ContainsKey('Movil')) { $Movil = $reg.movil }
    foreach ($id in @($reg.pids)) {
      if ($id -and (Get-Process -Id $id -ErrorAction SilentlyContinue)) {
        taskkill /PID $id /T /F *> $null
        Write-Host "Cerrado proceso $id y sus hijos."
      }
    }
    Remove-Item $archivoPid -Force
  } else {
    Write-Host 'Sin registro de procesos: si la web o el movil siguen abiertos, cierra su ventana (Ctrl+C).'
  }
  if (Docker-Activo) {
    if ($Limpio) { docker compose down -v; docker compose build --no-cache api } else { docker compose down }
  }
  if ($CerrarDocker) { Get-Process 'Docker Desktop' -ErrorAction SilentlyContinue | Stop-Process -Force; Write-Host 'Docker Desktop cerrado.' }
  if (-not $Limpio) { Write-Host 'Todo apagado. Para prender:  npm start'; exit 0 }
}

# ---------- 1) Docker Desktop ----------
Paso 'Docker Desktop'
if (-not (Docker-Activo)) {
  $exe = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  if (-not (Test-Path $exe)) { throw 'No encuentro Docker Desktop. Abrelo a mano y vuelve a ejecutar.' }
  Write-Host 'Abriendo Docker Desktop (puede tardar un minuto)...'
  Start-Process $exe
  $listo = $false
  1..40 | ForEach-Object { if (-not $listo) { Start-Sleep 3; if (Docker-Activo) { $listo = $true } } }
  if (-not $listo) { throw 'Docker no arranco en 2 minutos. Abrelo a mano y vuelve a ejecutar.' }
}
Write-Host 'Docker listo.'

# ---------- 2) Backend + Postgres + S3 ----------
Paso 'Backend, base de datos y almacenamiento'
if (-not (Test-Path .env)) {
  $e = Get-Content .env.example -Raw
  $e = $e -replace '(?m)^JWT_SECRET=.*$', "JWT_SECRET=$(Nuevo-Secreto)"
  $e = $e -replace '(?m)^JWT_REFRESH_SECRET=.*$', "JWT_REFRESH_SECRET=$(Nuevo-Secreto)"
  $e = $e -replace 'cambia-esta-clave', (Nuevo-Secreto)
  Set-Content .env $e -Encoding utf8
  Write-Host 'Creado .env con secretos aleatorios.'
}
# -V: si la API se recrea, renueva su volumen anonimo /app/node_modules (si no, conserva dependencias viejas, p.ej. sin mammoth).
# Los datos (pg_data, storage_data) son volumenes con nombre: -V no los toca.
docker compose up -d --build -V
if ($LASTEXITCODE -ne 0) {
  throw 'docker compose up --build fallo (suele ser la red hacia Docker Hub: "TLS handshake timeout"). Corre de nuevo npm start; si persiste: docker compose build api'
}
$pApi = Leer-Env 'API_PORT' 3100
Write-Host "Esperando a la API en el puerto $pApi ..."
$ok = $false
1..60 | ForEach-Object {
  if (-not $ok) {
    try { if ((Invoke-RestMethod "http://localhost:$pApi/api/v1/health" -TimeoutSec 3).status -eq 'ok') { $ok = $true } } catch { }
    if (-not $ok) { Start-Sleep 3 }
  }
}
if (-not $ok) { throw 'La API no respondio. Revisa: docker compose logs api' }
docker compose exec -T api npm run seed
if ($LASTEXITCODE -ne 0) { Write-Host 'AVISO: el seed fallo; puede que falten los usuarios de prueba. Revisa: docker compose logs api' -ForegroundColor Yellow }

$procesos = @()

# ---------- 3) Web (profesor) ----------
Paso 'Web (profesor)'
if (-not (Test-Path "$PSScriptRoot\web\node_modules")) { Push-Location web; npm install; Pop-Location }
if (Puerto-Abierto 5174) {
  Write-Host 'La web ya responde en 5174; se reutiliza.'
} else {
  $web = Start-Process powershell -PassThru -WorkingDirectory "$PSScriptRoot\web" `
    -ArgumentList '-NoExit', '-Command', "`$Host.UI.RawUI.WindowTitle='InkluEdu web'; $(if ($Rapido) { 'npm run rapido' } else { 'npm run dev' })"
  $procesos += $web.Id
  Write-Host "Web lanzada en otra ventana (PID $($web.Id))."
}

# ---------- 4) Movil (alumno) ----------
Paso "Movil ($Movil)"
if ($Movil -eq 'ninguno') {
  Write-Host 'Movil omitido.'
} elseif ($Movil -eq 'chrome' -and (Puerto-Abierto 5175)) {
  Write-Host 'La movil ya responde en 5175; se reutiliza.'
} else {
  switch ($Movil) {
    'chrome'   { $api = "http://localhost:$pApi"; $dispositivo = '-d chrome --web-port 5175' }
    'emulador' { $api = "http://10.0.2.2:$pApi"; $dispositivo = '' }
    'telefono' {
      $ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } |
        Select-Object -First 1).IPv4Address.IPAddress
      if (-not $ip) { throw 'No pude detectar la IP del PC. Usa: flutter run --dart-define=API_URL=http://TU_IP:3100' }
      $api = "http://${ip}:$pApi"; $dispositivo = ''
      Write-Host "Telefono: usa la IP $ip. Si no conecta, abre el puerto 3100 en el Firewall de Windows (ver SETUP.md)." -ForegroundColor Yellow
    }
  }
  $cmd = "`$Host.UI.RawUI.WindowTitle='InkluEdu movil'; flutter run $dispositivo $(if ($Rapido) { '--release' }) --dart-define=API_URL=$api"
  $mov = Start-Process powershell -PassThru -WorkingDirectory "$PSScriptRoot\mobile" -ArgumentList '-NoExit', '-Command', $cmd
  $procesos += $mov.Id
  Write-Host "Movil lanzado en otra ventana (PID $($mov.Id)) con API_URL=$api"
}

# Registro de lo lanzado (para que -Apagar solo cierre esto)
@{ pids = $procesos; movil = $Movil; inicio = (Get-Date).ToString('s') } | ConvertTo-Json | Set-Content $archivoPid -Encoding utf8

# Esperar a que web y movil (Chrome) abran de verdad; antes se decia "LISTO" sin comprobarlo.
function Esperar-Puerto([int]$p, [int]$seg) {
  $fin = (Get-Date).AddSeconds($seg)
  while ((Get-Date) -lt $fin) { if (Puerto-Abierto $p) { return $true }; Start-Sleep 3 }
  return $false
}
$fallos = @()
Write-Host "`n  Esperando a que web y movil abran (el primer arranque de Flutter tarda 1-3 min)..." -ForegroundColor DarkGray
if (-not (Esperar-Puerto 5174 120)) { $fallos += 'Web profesor (5174): no abrio. Mira la ventana "InkluEdu web".' }
if ($Movil -eq 'chrome' -and -not (Esperar-Puerto 5175 240)) { $fallos += 'Movil (5175): no abrio. Mira la ventana "InkluEdu movil"; ahi esta el error de flutter.' }

$base = "http://localhost:$pApi"
if ($fallos.Count -eq 0) {
  Write-Host "`n  ==================== INKLUEDU LISTO ====================" -ForegroundColor Green
} else {
  Write-Host "`n  ============ INKLUEDU PRENDIO CON PROBLEMAS ============" -ForegroundColor Yellow
  $fallos | ForEach-Object { Write-Host "  ! $_" -ForegroundColor Yellow }
}

Write-Host "`n  SERVICIOS" -ForegroundColor Cyan
Fila 'Web profesor' 'http://localhost:5174'
Fila 'API' "$base/api/v1"
Fila 'Movil' $(if ($Movil -eq 'chrome') { 'http://localhost:5175' } elseif ($Movil -eq 'ninguno') { 'omitido' } else { $Movil }) $(if ($Movil -eq 'chrome') { '(alumno, en Chrome)' } elseif ($Movil -ne 'ninguno') { '(alumno, en el dispositivo)' })
Fila 'Modo' $(if ($Rapido) { 'rapido (produccion)' } else { 'desarrollo (recarga en caliente)' })
Fila 'Almacenamiento' "http://localhost:$(Leer-Env 'S3_PORT' 8333)" '(S3)'

Write-Host "`n  URLS PARA PROBAR" -ForegroundColor Cyan
Fila 'Health' "$base/api/v1/health" 'estado de API, BD y S3'
Fila 'Swagger' "$base/api/docs" 'probar endpoints'

Write-Host "`n  USUARIOS DE PRUEBA  (clave: Demo12345)" -ForegroundColor Cyan
Fila 'Profesor' 'profe@demo.test' 'salon DEMA42'
Fila 'Alumno 1' 'alumno1@demo.test'
Fila 'Alumno 2' 'alumno2@demo.test'

Write-Host "`n  COMANDOS" -ForegroundColor Cyan
Fila 'Apagar' 'npm stop'
Fila 'Reiniciar' 'npm stop ; npm start'
Fila 'Logs API' 'docker compose logs -f api'
Write-Host ''
