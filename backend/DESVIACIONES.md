# Desviaciones y decisiones del backend respecto a `CONTRATO-API.md` / `documentacion.md`

Las formas de respuesta del contrato se respetan campo por campo (las pruebas e2e comprueban las claves exactas). Lo siguiente es lo que se añadió, se interpretó o se desvía.

## Desviaciones

1. **`assignments.title` (columna añadida).** La sección 3.3 no tiene `title` en `assignments`, pero `GET /assignments/me` y `/play` devuelven `title`. Se guarda congelado en el snapshot (`VARCHAR(150) NOT NULL`) para que editar la actividad no cambie lo ya publicado.
2. **Tabla `assignment_material_views` (añadida) y `POST /assignments/:id/material-viewed` `{ key }` → 204.** La badge `EXPLORADOR` ("abrió todo el material antes del minijuego") no se puede calcular sin evidencia. El móvil debe llamar a este endpoint al abrir cada pieza de material; mientras no lo haga, `EXPLORADOR` simplemente no se otorga. No está en el contrato.
3. **`POST /auth/logout` es público (se autentica por posesión del refresh token).** `documentacion.md` lo marca "Autenticado", pero el contrato solo define `{ refreshToken }` y el access token puede haber expirado al cerrar sesión. Es idempotente (siempre 204).
4. **Acceso cruzado devuelve 404, no 403** (salón, actividad, asignación de otro profesor/alumno): no se revela la existencia del recurso. Un rol equivocado sí devuelve 403.
5. **`POST /classrooms/join` y `POST /classrooms/:id/regenerate-code` responden 200** (no 201), como indica el contrato. `POST /attempts` responde siempre 201 al aceptar (también en reenvíos idempotentes).
6. **Rutas de OpenAPI sin el prefijo `/api/v1`**: `openapi.json` declara `servers: [{ url: "/api/v1" }]` y las rutas van como `/auth/login`, para que Orval/`swagger_parser` usen el `baseURL` ya configurado. Si el cliente generado necesita el prefijo en cada ruta, cambiar `ignoreGlobalPrefix` en `src/openapi.ts`.
7. **Catálogo sembrado al arrancar** (`CatalogModule`, plantillas + badges, upsert idempotente; se desactiva con `CATALOG_AUTOSEED=false`). Además de `npm run seed` (datos demo).
8. **`GET /assignments/me` estados**: `completada` si hay intento (aunque fuera tardío), `atrasada` si venció y no hay intento, `pendiente` en otro caso. No existe "en progreso" (solo lo conoce el móvil, ver nota del Sprint 5).
9. **Endpoints opcionales M-31 añadidos** (no están en el contrato): `POST /media/upload-url` `{ name, sizeBytes }` → `{ key, method, uploadUrl, headers, expiresIn }` y `POST /media/:key/confirm` `{ name? }` → item de media. Las claves de media tienen la forma `<ownerId>_<uuid>.<ext>` (un solo segmento para que `:key` funcione en la ruta).
10. **Con `STORAGE_DRIVER=local`** las URLs firmadas apuntan a `GET /api/v1/media/file?key&exp&sig` (HMAC, público pero firmado) y la subida prefirmada a `PUT` en la misma ruta.
11. **`GET /classrooms/:id/badges-summary`** devuelve todas las badges del catálogo (con `count: 0` si nadie la tiene), orden alfabético por `code`, sin alumnos ni ranking.
12. **Contraseña `max 72`**: bcrypt ignora lo que pase de 72 bytes; se rechaza explícitamente. `PASSWORD_MIN_LENGTH` (env, 8 por defecto) se lee al arrancar.
13. **Alumno sin minijuego**: si la asignación proviene de una actividad solo con material, `contentSnapshot` es `null` y `POST /attempts` responde 400.

## Cómo ejecutar

```bash
cp .env.example .env            # completar JWT_SECRET / JWT_REFRESH_SECRET
docker compose up --build       # API :3100, Postgres :5433, SeaweedFS S3 :8333 (API_PORT / DB_PORT / S3_PORT)
docker compose exec api npm run seed      # datos sintéticos (profe@demo.test / Demo12345, salón DEMA42)
```

Sin Docker: `cd backend && npm i && npx prisma migrate deploy && npm run start:dev` (con `STORAGE_DRIVER=local`).

- Swagger UI: `http://localhost:3100/api/docs`. Exportar `openapi.json`: `npm run openapi`.
- Pruebas: `npm test` (unitarias) y `npm run test:e2e` (requiere PostgreSQL; `DATABASE_URL`, por defecto `postgresql://inklu:inklu@localhost:55432/inkluedu_test`). Para las pruebas contra S3 real: `S3_TEST_ENDPOINT`, `S3_TEST_ACCESS_KEY`, `S3_TEST_SECRET_KEY`.

## Puertos (compose)
API `3100`, Postgres `5433`, SeaweedFS S3 `8333`, configurables con `API_PORT`, `DB_PORT`, `S3_PORT` en `.env`. Proxy de la web (Vite): `/api -> http://localhost:3100` (`web/vite.config.js`, `server.proxy`, un solo `target`); móvil: base URL `http://10.0.2.2:3100/api/v1` (emulador) o `http://<IP-LAN>:3100/api/v1` (dispositivo).
11. **Material: docx y enlaces.** `.docx` se convierte a HTML con `mammoth` al subirlo (el original no se guarda; `text/html`, key `.html`, conversión serializada en memoria). Se quitan webm y ogg; otros Office se rechazan con `UNSUPPORTED_FILE`. Nuevo `POST /media/link` guarda un objeto `.url` (`text/uri-list`).
14. **Modo práctica ya no es solo local.** Antes la práctica del móvil no enviaba nada. Para la insignia «Superándote» el móvil manda sus respuestas con `POST /assignments/:id/practice {respuestas}` y el servidor las califica (el móvil no conoce las correctas; así tampoco se puede falsear la nota); se guarda solo el mejor (tabla `practice_results`, una fila por alumno × actividad, solo el mejor, solo tras entregar la actividad real, invisible para el profesor, sin cola offline). No toca intentos ni calificación.
15. **Insignias con niveles.** `badges.thresholds` (umbral por nivel, sembrado desde el catálogo) y `student_badges.level` (nunca baja). Las reglas se reescribieron como contadores puros sobre el historial completo y se reevalúan con un evento `badges.evaluate`; las evaluaciones de un alumno se serializan y funden en el proceso, y el upsert usa `GREATEST` para el nivel entre procesos. La migración hace backfill del nivel de las insignias ya ganadas según `streak_count`.

## Visibilidad de correos (ronda 4, ticket D)
Excepción deliberada a la regla «minimización de datos: sin correo». (1) El profesor dueño de un salón ve el correo de acceso de sus alumnos (`MemberDto.email`) para poder contactarlos. (2) El alumno ve el correo del profesor solo si el profesor activó `classrooms.show_teacher_email` (por salón, apagado por defecto, reversible en cualquier momento, también en salones ya creados). Los compañeros nunca reciben correos y el correo de recuperación de cuenta nunca se expone.

