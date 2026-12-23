# InkluEdu — cómo levantar y probar en tu máquina

Todo se hace desde `C:\Users\USER\Desktop\INKLUEDU VIBE CODING`. Los puertos por defecto evitan chocar con el otro proyecto (`inklueduteam-*`, que usa 3000, 5432, 5173, 9000):

| Pieza | Puerto |
|---|---|
| API | 3100 |
| Postgres | 5433 |
| Almacenamiento S3 (SeaweedFS) | 8333 |
| Web (Vite) | 5174 |

## 1. Requisitos
- Docker Desktop **abierto y en marcha**.
- Node 24 (ya lo tienes). Flutter 3.47 (ya lo tienes).
- Android: ya instalé JDK 17 y el SDK en `C:\Users\USER\dev-tools` y apunté Flutter a ellos.

## 2. Backend + base de datos + web (un comando)
```powershell
cd "C:\Users\USER\Desktop\INKLUEDU VIBE CODING"
npm start
```
Crea `.env` con secretos aleatorios, levanta API + Postgres + SeaweedFS, carga los datos de demostración e instala la web. Si PowerShell bloquea el script:
`npm start`

Correo de recuperación ("olvidé mi contraseña"): sin configurar nada, el backend imprime en su consola el correo con el código de 6 dígitos (`docker compose logs -f api`). Para enviar correos reales con **Brevo**: en su panel ve a «SMTP y API», copia el login SMTP y genera una clave SMTP; verifica un remitente en «Remitentes y dominios». Define `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`, `MAIL_USER` (el login SMTP), `MAIL_PASS` (la clave SMTP) y `MAIL_FROM` (el remitente verificado) en `.env` y reinicia la API. En general (cualquier proveedor SMTP) define `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` y `MAIL_FROM` en `.env` (ver `.env.example`) y reinicia la API.

Comprueba la API: abre http://localhost:3100/api/v1/health → debe decir `"status":"ok"`.

## 3. Probar la web (profesor)
```powershell
cd web
npm run dev
```
Abre **http://localhost:5174** e inicia sesión:
- Profesor: `profe@demo.test` / `Demo12345`

Prueba este recorrido:
1. Entras a **Galería**. Sube un PNG o PDF pequeño.
2. **Editor →** elige una plantilla, escribe 3 preguntas con una correcta cada una, guarda.
3. **Grupos →** abre el salón demo, pestaña **Crear actividad**: elige la actividad, pon fecha límite, **Publicar**.
4. Pestaña **Actividad / calificación**: se llena cuando un alumno entrega (paso 4).
5. En **Calendario** debe verse la fecha límite.

Registro nuevo: en `/register` solo se permite rol PROFESOR en la web.

## 4. Probar el móvil (alumno)
Opción A — **Chrome (lo más rápido, no necesita Android):**
```powershell
cd mobile
flutter run -d chrome --dart-define=API_URL=http://localhost:3100
```
Opción B — **emulador Android** (créalo con `flutter emulators` o Android Studio; el emulador ve tu PC como `10.0.2.2`):
```powershell
flutter run --dart-define=API_URL=http://10.0.2.2:3100
```
Opción C — **teléfono real por USB** (depuración USB activada). Usa la IP de tu PC en la red Wi‑Fi (`ipconfig`) y deja pasar el puerto 3100 en el firewall:
```powershell
flutter run --dart-define=API_URL=http://192.168.X.X:3100
```
Inicia sesión como alumno: `alumno1@demo.test` / `Demo12345`.

Recorrido: bandeja con la asignación → ábrela → mira el material → resuelve el minijuego → resultado. Luego vuelve a la web como profesor y mira el tablero.

**Probar offline:** pon el emulador en modo avión, resuelve el minijuego, comprueba que queda «Por enviar»; apaga el modo avión y debe sincronizarse solo.

**Dos alumnos en un mismo teléfono:** cierra sesión, entra como `alumno2@demo.test`; los envíos pendientes del primero no deben enviarse con la cuenta del segundo.

## 5. Pruebas automáticas
```powershell
cd backend ; npx jest --runInBand      # necesita un Postgres de pruebas, ver backend/README
cd web     ; npm test                  # Vitest (25 pruebas)
cd mobile  ; flutter analyze ; flutter test
```

## 6. Fotos y banners de perfil de los alumnos
Los alumnos eligen su foto y su banner **solo de un catálogo que sube el desarrollador**; no pueden subir imágenes propias.
- Copia las imágenes en `backend/assets/perfil/avatares/avatar-01.png … avatar-34.png` y `backend/assets/perfil/banners/banner-01.png … banner-09.png`. Detalles de formato en `backend/assets/perfil/LEEME.md`.
- Los espacios sin imagen aparecen **en blanco y no se pueden elegir**. Al copiar un archivo aparece solo, sin reiniciar nada (en desarrollo `backend/` ya está montado en el contenedor).
- Probar: abre la app como alumno → pestaña «Yo» → elige foto y banner. En la web, entra como profesor → Grupos → Ver alumnos: se ve la foto elegida.
- Con Docker en producción: monta un volumen de solo lectura en `/app/assets/perfil` (ver `LEEME.md`).

## 7. Diseño compartido (web + móvil)
Colores, radios, espaciado, tipografía y movimiento viven en `design/tokens.json`. Tras editarlo: `node design/generar-tokens.mjs` (regenera `web/src/styles/tokens.css` y `mobile/lib/theme/tokens.dart`; el CI avisa si olvidas hacerlo). Reglas de diseño para alumnos con TDAH: `design/BRIEF.md`.

## 8. Cosas que debes saber
- Todos los datos son **sintéticos**. No metas datos reales de menores (decisión D5 pospuesta).
- Parar todo: `docker compose down`. Borrar también los datos: `docker compose down -v`.
- Si Avast bloquea subidas de archivos a `localhost`, desactiva temporalmente WebShield para probar o añade una excepción.
- Si algo falla: `docker compose logs api`.
