# Contrato de API compartido (complemento de documentacion.md v3)

Fuente de verdad para backend, web y móvil. Si algo aquí contradice `documentacion.md`, gana `documentacion.md`; lo que el documento no define, se define aquí.

Prefijo `/api/v1`. Puerto del backend: `3100` en el host (compose; configurable con `API_PORT`; `3000` es el puerto interno del contenedor y lo usa otro proyecto en esta máquina). Base: `http://localhost:3100/api/v1` (emulador Android: `http://10.0.2.2:3100/api/v1`). JSON en camelCase. Errores: `application/problem+json` (RFC 9457) con `type,title,status,detail,code,errors[]`.

## Auth
- `POST /auth/registro` `{ email, password(min 8), name, role: "PROFESOR"|"ESTUDIANTE" }` → 201 `{ accessToken, refreshToken, user }`. Otro rol → 400. Email repetido → 409.
- `POST /auth/login` `{ email, password }` → 200 `{ accessToken, refreshToken, user }`. Falla → 401.
- `POST /auth/refrescar` `{ refreshToken }` → 200 `{ accessToken, refreshToken }` (rota el refresh).
- `POST /auth/logout` `{ refreshToken }` → 204 (revoca).
- `user` = `{ id, email, name, role, avatarId, bannerId }` (`avatarId`/`bannerId` son ids del catálogo de perfil o `null`). JWT lleva `sub`, `role`.
- Header `Authorization: Bearer <accessToken>`.

## Salones
- `POST /classrooms` `{ name, type }` → 201 `{ id, name, type, joinCode, active, createdAt }`
- `GET /classrooms/mine` → `[{ id, name, type, joinCode?(solo profesor), memberCount, createdAt }]`
- `GET /classrooms/:id/members` → `[{ studentId, name, avatarId, joinedAt }]` (sin email)
- `POST /classrooms/join` `{ joinCode }` → 200 `{ id, name, type }`
- `POST /classrooms/:id/regenerate-code` → `{ joinCode }`
- `DELETE /classrooms/:id/members/:studentId` → 204
- `GET /classrooms/:id/progress` → `{ assignments:[{id,title,dueDate}], students:[{studentId,name,avatarId}], cells:[{studentId,assignmentId,estado:"completado"|"atrasado"|"pendiente",score,total,late,submittedAt}] }`

## Perfil: fotos y banners (solo catálogo; los alumnos no suben imágenes)
Las imágenes las añade únicamente el desarrollador en `backend/assets/perfil/` (ver su `LEEME.md`); la API no tiene ninguna ruta de subida de imágenes de perfil. Hay 20 espacios de foto (`avatar-01`…`avatar-20`) y 10 de banner (`banner-01`…`banner-10`); cantidades configurables con `PERFIL_AVATARES` / `PERFIL_BANNERS`.
- `GET /profile/catalog` (cualquier rol autenticado) → `{ avatars:[{ id, kind:"AVATAR", label, available, version }], banners:[…kind:"BANNER"] }`. `available:false` = espacio vacío (se muestra en blanco y no se puede elegir); `version` = mtime en segundos (úsalo como `?v=` para evitar caché).
- `GET /profile/me` → `{ id, email, name, role, avatarId, bannerId }`
- `PUT /profile/me` (solo ESTUDIANTE) `{ avatarId?, bannerId? }` → 200 con el usuario. Campo omitido = sin cambio; `null` = quitar. Id inexistente, vacío, de otro tipo o con forma inválida → 400 (`PROFILE_ITEM_UNAVAILABLE` si el id es válido pero el espacio no tiene imagen). Profesor → 403.
- `GET /profile/assets/:id` (**pública**, es arte de la app, sin datos personales) → imagen (`png|webp|jpg`) con `Cache-Control: public, max-age=300` y `X-Content-Type-Options: nosniff`; espacio vacío o id inválido → 404. SVG no se admite.

## Plantillas / actividades / material
- `GET /templates` → `[{ id, type, skin, displayName, schemaJson, minAppVersion }]`
- `GET /activities` → `[{ id, title, template:{type,skin,displayName}|null, mediaCount, updatedAt }]`
- `GET /activities/:id` → `{ id, title, templateId, contentJson, mediaKeys, media:[{key,name,contentType,url}], instructions, settings, archivedAt }`
- `POST /activities` `{ templateId?, title, contentJson?, mediaKeys[], instructions?, settings?{letra,espaciado} }` → 201
- `PATCH /activities/:id` mismos campos opcionales. `POST /activities/:id/archive` → 204
- `GET /media` → `[{ key, name, contentType, sizeBytes, createdAt, url }]` (url firmada corta)
- `POST /media/upload` multipart campo `file` → 201 `{ key, name, contentType, sizeBytes, url }`. Máx 50 MB, formatos: pdf,txt,png,jpg,jpeg,webp,mp4,webm,mp3,m4a,ogg,wav; validar tipo real (magic bytes).

## Asignaciones / intentos
- `POST /assignments` `{ activityId, classroomId, dueDate(ISO), allowLate? }` → 201 (crea snapshot)
- `GET /assignments/me` → `[{ id, title, classroomId, classroomName, dueDate, estado:"pendiente"|"completada"|"atrasada", templateType, templateSkin, hasMaterial }]` ordenado por dueDate
- `GET /assignments/:id/play` → `{ id, title, dueDate, templateType, templateSkin, contentSnapshot (SIN correcta), media:[{key,name,contentType,url}], instructions, settings, attempt: null | {score,total,late} }`
- `POST /attempts` `{ id(uuid v4), assignmentId, respuestas:[{preguntaId, opcionId, responseMs?}] }` → 201 `{ score, total, late, detalle:[{questionId,isCorrect}] }` (reenvío idempotente devuelve lo mismo; 201 siempre acepto)
- `GET /students/me/badges` → `[{ code, name, description, awardedAt, streakCount }]`
- `GET /classrooms/:id/badges-summary` → `[{ code, name, count }]`
- `GET /health` → `{ status, db, storage }`

## Datos semilla
- Plantillas: `seleccionar_objetivo/rana_nenufar`, `seleccionar_objetivo/mariposa_flor`, `opcion_multiple/rana_nenufar` (schema 3.5, 3–10 preguntas).
- Badges: `PRIMER_PASO`, `CONSTANCIA`, `RACHA_SEMANAL`, `EXPLORADOR`.
- Seed sintético: 1 profesor `profe@demo.test` / `Demo12345`, 2 alumnos `alumno1@demo.test`, `alumno2@demo.test` (misma contraseña), 1 salón, 2 actividades, 1 asignación.

## Cambios (backend v1, segunda ronda)
- `GET /assignments` (PROFESOR) → `[{ id, title, classroomId, classroomName, dueDate, allowLate, templateType, templateSkin, submittedCount, memberCount }]` solo de sus salones, `dueDate` descendente.
- `POST /assignments/:id/material-viewed` (ESTUDIANTE) `{ key }` → 204, idempotente. Registra que el alumno abrió una pieza del material (`key` debe estar en `media` de la asignación; si no, 400). Alimenta la badge `EXPLORADOR`: llamarlo al abrir cada material.
- `assignments.title`: columna nueva (título congelado en el snapshot); `GET /assignments/me`, `/play` y `GET /assignments` lo devuelven.
- `POST /attempts` con asignación vencida y `allowLate=false` → 403 `{ code: "DEADLINE_PASSED" }`. Con `allowLate=true` se acepta y `late: true`.
- `POST /attempts` con otro UUID para una asignación que el mismo alumno ya entregó → 201 con el resultado previo (un solo intento por alumno). Con un UUID que pertenece a otro alumno → 409 `ATTEMPT_ID_TAKEN`.
- Recursos ajenos (salón/actividad de otro profesor, asignación de un salón donde el alumno no es miembro) → **404** (no 403). Rol equivocado → 403.
- `POST /auth/logout` no exige `Authorization`: se autentica con el `refreshToken` del cuerpo (siempre 204).
- Errores: `code` estables, p. ej. `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `CLASSROOM_FULL` (409 al unirse a tutoría llena), `DEADLINE_PASSED`, `ATTEMPT_ID_TAKEN`, `UNSUPPORTED_FILE`, `TOO_MANY_REQUESTS`.
- OpenAPI (`backend/openapi.json`): rutas sin prefijo, `servers: [{ url: "/api/v1" }]`.
