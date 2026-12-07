# InkluEdu — app móvil del alumno (Flutter)

## Ejecutar

```bash
cd mobile
flutter pub get
flutter run --dart-define=API_URL=http://10.0.2.2:3100   # emulador Android -> API en el host
```

`API_URL` por defecto: `http://10.0.2.2:3100`. El docker-compose del repo publica la API en `3100`
(`API_PORT`). En celular físico usa la IP del equipo (`http://192.168.x.x:3100`). `http://` solo en
desarrollo (el tráfico en claro está habilitado únicamente en `android/app/src/debug`); producción = HTTPS.

## Pruebas

```bash
flutter analyze
flutter test            # unitarias + widgets + contrato contra ../backend/openapi.json
```

Cobertura: fábrica de minijuegos, `SeleccionarObjetivoWidget`, pantalla de resultado, `MinijuegoScreen`,
cola offline (guardar, reemplazar respuesta, 201, aislamiento entre alumnos, rechazo 4xx/403
`DEADLINE_PASSED`, reintento 5xx/red, material visto) y `test/contrato_openapi_test.dart` (los campos
de los modelos manuales coinciden con los schemas de `openapi.json`).

### Prueba de integración contra el backend real

`integration_test/` no se usa; la prueba es Dart puro (`test/integracion/backend_real_test.dart`) y se
omite sola si no hay API. Con el stack levantado (ver `../backend/DESVIACIONES.md`, y `docker compose up`
en la raíz con `.env` copiado de `.env.example` y `docker compose exec api npm run seed`):

```bash
flutter test test/integracion --dart-define=API_URL=http://localhost:3100 --dart-define=INTEGRACION=true
```

### Por qué `flutter test` podía colgarse (Windows)

`flutter test` compila los *build hooks* nativos de los paquetes. `objective_c` (dependencia de
`path_provider_foundation` >= 2.5) y `hive_ce_flutter` >= 2.4 traen un hook; en esta máquina Windows la
compilación (`cmd.exe /c dart compile kernel …`) se quedaba colgada sin proceso hijo. Solución aplicada en el
`pubspec.yaml`, sin tocar la configuración de Flutter ni el sistema:

- `hive_ce_flutter: 2.3.4` (la versión recomendada en `documentacion.md`) — sin hook.
- `dependency_overrides: path_provider_foundation: 2.4.1` — sin `objective_c`, sin hook.

Si algún día se actualizan esos paquetes y `flutter test` se cuelga de nuevo: borrar
`.dart_tool/hooks_runner`, matar el `cmd.exe` huérfano y volver a fijar esas versiones.

## Entorno Android (compilar el APK)

Requisitos: JDK 17, Android SDK (platform y build-tools 36) y licencias aceptadas.

```powershell
flutter config --jdk-dir "<ruta al JDK 17>" --android-sdk "<ruta al SDK>"
flutter doctor --android-licenses
flutter build apk --debug --dart-define=API_URL=http://10.0.2.2:3100
```

Si Gradle falla con `PKIX path building failed` (antivirus/proxy que re-firma HTTPS), hay que decirle a
Java que use el almacén de certificados de Windows, tanto para el *wrapper* como para el daemon:

- variable de entorno `JAVA_TOOL_OPTIONS=-Djavax.net.ssl.trustStoreType=WINDOWS-ROOT` (cubre el wrapper que
  descarga Gradle), y
- en `~/.gradle/gradle.properties`:
  `org.gradle.jvmargs=-Xmx2g -Djavax.net.ssl.trustStoreType=WINDOWS-ROOT`.

## Decisiones

- Modelos escritos a mano (sin swagger_parser): `openapi.json` no describe `StudentBadgeDto` (sin propiedades)
  y la prueba de contrato cubre el resto. Ver `lib/models/`.
- PDF: se descarga a la carpeta de la app y se abre con otra app (`open_filex`); un visor embebido
  (pdfx/pdfrx) añade binarios nativos (PDFium) y fricción de build.
- Fuente Atkinson Hyperlegible (SIL OFL 1.1, `assets/fonts/OFL.txt`), tomada de google/fonts.
- Assets de skins: PNG de 256 px generados por `tool/generar_assets.py` (no hay herramientas WebP en el
  entorno). `assets/sounds/sonido_acierto.wav` (sin ffmpeg para m4a/ogg); aún no se reproduce en la app.
- Material visto (`POST /assignments/:id/material-viewed`): mejor esfuerzo, con cola y reintento
  (`ColaEnvios.registrarMaterialVisto`).
