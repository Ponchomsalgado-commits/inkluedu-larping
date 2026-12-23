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
- `GET /classrooms/mine` → `[{ id, name, type, joinCode?(solo profesor), showTeacherEmail?(solo profesor), memberCount, createdAt }]`
- `GET /classrooms/:id/members` → `[{ studentId, name, avatarId, joinedAt }]` (desde la ronda 4 incluye `email`, ver «Correos»)
- `POST /classrooms/join` `{ joinCode }` → 200 `{ id, name, type }`
- `POST /classrooms/:id/regenerate-code` → `{ joinCode }`
- `DELETE /classrooms/:id/members/:studentId` → 204
- `GET /classrooms/:id/progress` → `{ assignments:[{id,title,dueDate}], students:[{studentId,name,avatarId}], cells:[{studentId,assignmentId,estado:"completado"|"atrasado"|"pendiente",score,total,late,submittedAt}] }`

## Perfil: fotos y banners (solo catálogo; los alumnos no suben imágenes)
Las imágenes las añade únicamente el desarrollador en `backend/assets/perfil/` (ver su `LEEME.md`); la API no tiene ninguna ruta de subida de imágenes de perfil. Hay 34 espacios de foto (`avatar-01`…`avatar-34`) y 9 de banner (`banner-01`…`banner-09`); cantidades configurables con `PERFIL_AVATARES` / `PERFIL_BANNERS`.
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
- `PATCH /media/:key` (PROFESOR, dueño) `{ name }` → 200 `{ key, name, contentType, sizeBytes, createdAt, url }`. Renombra el archivo; como el nombre vive en una sola fila, el cambio se ve en todas las actividades y asignaciones que lo usan. Si falta la extensión original se agrega. Vacío → 400; ajeno o eliminado → 404.
- `DELETE /media/:key` (PROFESOR, dueño) → 204. Quita el archivo de «Mi material» (borrado suave): deja de salir en `GET /media`, pero las actividades y asignaciones que ya lo incluyen lo conservan. Ajeno o ya eliminado → 404.
- `POST /media/upload` multipart campo `file` → 201 `{ key, name, contentType, sizeBytes, url }`. Máx 50 MB, formatos: pdf,docx,txt,png,jpg,jpeg,webp,mp4,mp3,m4a,wav (webm y ogg ya NO); validar tipo real (magic bytes).
  - **docx** se convierte a HTML en el servidor (mammoth): se guarda solo el HTML, `contentType: "text/html"`, `name` conserva `Guia.docx`, key `.html`. Entrada <= 25 MB, HTML <= 10 MB. Mismo comportamiento con `upload-url` + `confirm` (la key devuelta por confirm termina en `.html`).
  - Otros Office (doc, ppt, pptx, xls, xlsx, odt, ods, odp, rtf) -> 400 `UNSUPPORTED_FILE`: "Por ahora solo se aceptan Word (.docx). Guarda el archivo como PDF y súbelo de nuevo."
- `POST /media/link` (PROFESOR) `{ url (http/https, <=2000), name? (<=200) }` -> 201 `{ key, name, contentType: "text/uri-list", sizeBytes, url }`. `name` por defecto = hostname. El objeto guardado (`.url`) contiene la URL en texto UTF-8; el cliente descarga `url` y lee la URL. Protocolos distintos de http/https -> 400 `VALIDATION_ERROR`.
- contentType de material: application/pdf, text/html (docx), text/plain, image/*, video/mp4, audio/*, text/uri-list (enlace).

## Asignaciones / intentos
- `POST /assignments` `{ activityId, classroomId, dueDate(ISO)|null, allowLate? }` → 201 (crea snapshot)
- `GET /assignments/:id` (PROFESOR del salón) → `{ id, title, classroomId, classroomName, templateType|null, dueDate|null, allowLate, instructions, mediaKeys, media:[{key,name,contentType,url}], editedAt|null }`. Ajena → 404.
- `PATCH /assignments/:id` (PROFESOR del salón) `{ dueDate?: ISO|null, allowLate?, mediaKeys?, instructions?: string|null }` → 200 con la misma forma. Solo cambia lo enviado; las preguntas del minijuego no se tocan. Marca `editedAt`, que también sale en `GET /assignments/me`, `GET /assignments/:id/play`, `GET /assignments` y en `overview` para que las apps avisen de los cambios (#15). Material ajeno o ya eliminado de «Mi material» → 400 (el que ya tenía la asignación se puede conservar).
- **Sin fecha de entrega (#20):** en `POST /assignments` y `POST /assignments/bulk`, `dueDate` puede ser `null` u omitirse. Entonces todas las respuestas devuelven `dueDate: null`, la asignación nunca queda `atrasada`, un intento nunca es `late` y en las listas ordenadas por fecha ascendente va al final.
- **Solo material = sin fecha:** una actividad sin plantilla (sin minijuego) no se entrega, así que no admite fecha límite. `POST /assignments`, `POST /assignments/bulk` y `PATCH /assignments/:id` con `dueDate` distinto de `null` sobre una asignación sin minijuego → 400 con `code: "DUE_DATE_NOT_ALLOWED"` y `errors:[{field:"/dueDate"}]` (no se crea ni cambia nada). `dueDate: null` u omitida sigue valiendo. `templateType: null` en `GET /assignments/:id` indica este caso.
- `GET /assignments/me` → `[{ id, title, classroomId, classroomName, dueDate, estado:"pendiente"|"completada"|"atrasada", templateType, templateSkin, hasMaterial }]` ordenado por dueDate
- `GET /assignments/:id/play` → `{ id, title, dueDate, templateType, templateSkin, contentSnapshot (SIN correcta), media:[{key,name,contentType,url}], instructions, settings, attempt: null | {score,total,late} }`
- `POST /attempts` `{ id(uuid v4), assignmentId, respuestas:[{preguntaId, opcionId, responseMs?}] }` → 201 `{ score, total, late, detalle:[{questionId,isCorrect}] }` (reenvío idempotente devuelve lo mismo; 201 siempre acepto)
- `GET /students/me/badges` → `[{ code, name, description, awardedAt, streakCount, level, maxLevel }]` (`level` 1..`maxLevel`: el nivel alcanzado; `description` ya viene con el umbral de ese nivel, sin `{n}`)
- `GET /classrooms/:id/badges-summary` → `[{ code, name, count }]`
- `GET /health` → `{ status, db, storage }`

## Datos semilla
- Plantillas: `seleccionar_objetivo/rana_nenufar`, `seleccionar_objetivo/mariposa_flor`, `opcion_multiple/rana_nenufar` (schema 3.5, 3–10 preguntas).
- Badges: el catálogo completo (36 insignias, con umbrales por nivel) está en `backend/src/catalog/badge-catalog.ts`; `GET /students/me/badges/all` lo devuelve.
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

## Ronda 3: nombres, cuenta, salones del alumno, logros y actividades (CONTRATO DE ESTA RONDA)
Todo lo de esta sección lo implementa el backend (carril B) y lo consumen web y móvil. Si algo no cuadra, gana este documento.

### Nombre y apellidos
- `users.last_name` (apellidos, `VARCHAR(120)`, nullable por usuarios antiguos). `name` pasa a significar **nombre(s)**.
- `POST /auth/registro` `{ email, password, name, lastName, role }`: `lastName` obligatorio (1–120) para `ESTUDIANTE`, opcional para `PROFESOR`. Para alumnos sin `lastName` en BD, los clientes muestran solo `name`.
- `user` (login, registro, `GET /profile/me`) = `{ id, email, name, lastName, role, avatarId, bannerId, showcase }` (`lastName` puede ser `null`).
- `GET /classrooms/:id/members` → `[{ studentId, name, lastName, avatarId, joinedAt }]` ordenado por `lastName` y luego `name` (nulos al final). `GET /classrooms/:id/progress` → `students:[{ studentId, name, lastName, avatarId }]` con el mismo orden.
- `PATCH /classrooms/:id/members/:studentId` (PROFESOR dueño del salón, alumno miembro; si no, 404) `{ name?, lastName? }` (1–120 cada uno) → 200 `{ studentId, name, lastName, avatarId, joinedAt }`. La corrección se guarda solo en la membresía de ese salón: la ve únicamente su profesor (lista de miembros y tablero). El nombre real del alumno no cambia y compañeros u otros profesores siguen viendo el suyo.

### Cuenta
- `POST /auth/password` (cualquier rol autenticado) `{ currentPassword, newPassword(min 8) }` → 200 `{ accessToken, refreshToken }`. Contraseña actual incorrecta → 400 `{ code: "WRONG_PASSWORD" }` (nunca 401, para no disparar el refresh de los clientes). Revoca TODOS los refresh tokens del usuario y devuelve un par nuevo.

### Correo de recuperación y "olvidé mi contraseña" (ticket A)
Privacidad: el correo de recuperación es **solo de su dueño**. Nunca aparece en `members`, `overview`, `progress` ni en ninguna vista de profesores o compañeros; ni siquiera el profesor de la persona lo ve.
- `UserDto` (registro, login, `GET/PUT /profile/me`) gana `recoveryEmail: string | null` (**enmascarado**, p. ej. `ma***@gmail.com`) y `recoveryEmailVerified: boolean`.
- `PUT /auth/recovery-email` (autenticado, cualquier rol) `{ email, currentPassword }` → 200 `{ recoveryEmail (enmascarado), recoveryEmailVerified: false }`. Guarda el correo (se normaliza: sin espacios, minúsculas), lo deja **sin verificar** y envía un código de 6 dígitos. Repetir la llamada reenvía (invalida el código anterior). **Exige la contraseña actual**: incorrecta → 400 `WRONG_PASSWORD` (no se guarda ni se envía nada; así una sesión robada no puede apropiarse de la cuenta). 400 si el formato es inválido, pasa de 254 caracteres (`VALIDATION_ERROR`) o es igual al correo de acceso (`RECOVERY_SAME_AS_LOGIN`). 503 `MAIL_UNAVAILABLE` si el proveedor de correo falla (no queda código guardado: se puede reintentar). 429 si pidió más de 5 códigos en una hora.
- `POST /auth/recovery-email/verify` (autenticado) `{ code }` (6 dígitos) → 200 `{ recoveryEmail, recoveryEmailVerified: true }`. Código incorrecto, vencido, usado, agotado o de otro correo → 400 `INVALID_CODE` (no distingue la causa).
- `POST /auth/forgot` (público) `{ email }` (el correo **con el que entra a la app**) → **siempre 204**, exista o no la cuenta y tenga o no correo de recuperación verificado (sin enumeración de usuarios). Si procede, el código llega al correo de recuperación. El envío se hace en segundo plano, así que el tiempo de respuesta es el mismo en todos los casos.
- `POST /auth/reset` (público) `{ email, code, newPassword(8–72) }` → 204. `email` es el de acceso. Revoca TODOS los refresh tokens y **no inicia sesión**: el cliente vuelve al login. Cualquier fallo del código → 400 `INVALID_CODE`.
- Códigos: 6 dígitos, vigencia 15 min, máx. 5 intentos (después se invalida), uno solo vigente por usuario y propósito, guardados solo como HMAC y comparados en tiempo constante. Un código de verificación no sirve para restablecer ni en otra cuenta. Si el correo de recuperación cambia, los códigos pendientes dejan de valer.
- Límites: `forgot`, `reset`, `PUT recovery-email` y `verify` tienen un límite por IP de la mitad de `THROTTLE_LIMIT` (429 `TOO_MANY_REQUESTS`); además, máx. 5 códigos por hora por cuenta (en `forgot` se ignora en silencio para no revelar nada).
- Varias cuentas pueden compartir el mismo correo de recuperación (p. ej. el de una familia): `forgot` parte siempre del correo de acceso.

### Salones, vista del alumno
- `GET /classrooms/:id/overview` (ESTUDIANTE miembro del salón; si no, 404) → `{ id, name, type, teacher:{ name, lastName }, assignments:[{ id, title, dueDate, estado:"pendiente"|"completada"|"atrasada", hasMaterial }], classmates:[{ studentId, name, lastInitial, avatarId, isMe, showcase:[{ code, name, level, maxLevel }] }] }`. Nunca expone correos ni calificaciones. `lastInitial` es la inicial del primer apellido ("G.") o `null`. `assignments` ordenado por `dueDate` ascendente. Una tutoría INDIVIDUAL devuelve `classmates: []`.
- `GET /classrooms/:id/classmates/:studentId` (ESTUDIANTE miembro del salón; el compañero también debe ser miembro de ese salón; en cualquier otro caso, o en tutoría INDIVIDUAL, 404) → `{ studentId, name, lastInitial, avatarId, bannerId, showcase:[{ code, name, level, maxLevel }], sharedClassrooms }`. `level` es el nivel que tiene el compañero en esa insignia y `maxLevel` sus niveles totales (1 = no mejorable); una insignia de la vitrina que ya no existe o que el compañero no ha ganado no se incluye. Perfil que el móvil muestra en una hoja al tocar a un compañero. `sharedClassrooms` es el número de salones **activos** en los que ambos son miembros (incluye el actual). Igual que `overview`: nunca correo, apellido completo ni calificaciones. Profesor → 403; ids que no son UUID → 400.
- `DELETE /classrooms/:id/membership` (ESTUDIANTE) → 204. Borra solo la pertenencia; los intentos (`attempts`) se conservan para el profesor. No miembro → 404. Idempotente no: segunda vez → 404.

### Logros
- `GET /students/me/badges/all` (ESTUDIANTE) → `[{ code, name, description, howTo, earned, awardedAt, streakCount, level, maxLevel, nextTarget }]` con TODAS las insignias del catálogo (ganadas o no), en el orden oficial. `howTo` = frase corta de cómo se gana, ya con el umbral del siguiente nivel. `level` = nivel alcanzado (0 si aún no la gana); `maxLevel` = número de niveles (1 = se gana una sola vez); `nextTarget` = umbral del siguiente nivel o `null` en el nivel máximo. `streakCount` es el contador actual del alumno (para la barra «streakCount / nextTarget»); puede ser menor que el umbral ya superado si la racha se rompió, pero **el nivel nunca baja**. Las ya existentes `GET /students/me/badges` (solo ganadas) añaden `level` y `maxLevel`. Clientes viejos ignoran los campos nuevos; un cliente nuevo ante un backend viejo trata `level` ausente como 1 si `earned`, y `maxLevel` ausente como 1.
- **Evaluación de insignias.** Las reglas son funciones puras del historial completo del alumno (entregas, respuestas, material abierto, prácticas, salones, perfil). Se reevalúan, de forma asíncrona y sin afectar la respuesta, al enviar un intento y con el evento interno `badges.evaluate` (unirse a un salón, `PUT /profile/me`, cambiar contraseña, `material-viewed`, guardar práctica). Es idempotente; evaluaciones simultáneas del mismo alumno se funden y el nivel solo sube (`GREATEST`).
- `POST /assignments/:id/practice` `{ respuestas:[{ preguntaId, opcionId }] }` (mismas reglas que `POST /attempts`: 1..50 respuestas, una por pregunta, todas contestadas) (ESTUDIANTE miembro) → 204. El servidor califica contra el snapshot (el móvil no conoce las respuestas correctas) y guarda el **mejor** resultado del alumno en modo práctica para esa actividad (solo alimenta la insignia «Superándote»). Cuerpo inválido, incompleto o con ids desconocidos → 400. Solo si el alumno ya entregó la actividad real; si no, 409 `PRACTICE_NOT_AVAILABLE`. Un resultado peor o igual al guardado responde 204 sin cambiar nada. No crea intentos ni respuestas, no cambia la calificación y el profesor no lo ve (no aparece en `progress` ni en `members`). Profesor → 403; no miembro o asignación inexistente → 404. El móvil lo envía en modo «mejor esfuerzo» (sin cola offline; si falla, simplemente no cuenta).
- `PUT /profile/me` acepta además `showcase: string[]` (máx. 3 códigos de insignias YA ganadas, sin repetir; si no, 400 `PROFILE_ITEM_UNAVAILABLE`). `GET /profile/me` y `user` devuelven `showcase: string[]` (puede ser `[]`).

### Actividades (web del profesor)
- `GET /activities?archived=true|false` (por defecto `false`) → `[{ id, title, template, mediaCount, updatedAt, questionCount, assignedCount, thumbnailUrl, archivedAt }]`. `questionCount` = nº de preguntas/ítems en `contentJson` (0 si solo material). `assignedCount` = nº de asignaciones. `thumbnailUrl` = URL firmada de la primera imagen del material, o `null`.
- `POST /activities/:id/unarchive` → 204 (deshacer «borrar»). `POST /activities/:id/archive` ya existe (borrar = archivar; lo ya publicado no cambia).
- `POST /activities/:id/duplicate` → 201 con la copia (título «Copia de …»).
- `POST /assignments/bulk` `{ activityId, classroomIds: string[1..20], dueDate, allowLate? }` → 201 `[ { id, classroomId } ]`. Todo o nada (transacción); un salón ajeno → 404 sin crear nada.
- Previsualizar: lo hace el cliente con `contentJson` (sin endpoint).

### Reglas que NO cambian
Un solo intento calificado por alumno y asignación. El «modo práctica» del móvil nunca cambia la calificación ni la ve el profesor; solo su mejor resultado (tras haber entregado) se envía con `POST /assignments/:id/practice` para la insignia «Superándote».

### Rutas de la web (acordadas)
`/` Inicio · `/actividades` biblioteca (crear/editar/borrar/vista previa/asignar) · `/actividades/nueva` · `/actividades/editar?actividad=ID` · `/actividades/previa` · `/grupos` · `/grupos/:id` · `/individual` · `/calendario` · `/salones/crear` · `/salones/tutorias/crear`. `/galeria` y `/editor` redirigen a `/actividades`.

## Correos (ronda 4, ticket D) — excepción deliberada a «minimización de datos: sin correo»
- `GET /classrooms/:id/members` (PROFESOR dueño) añade `email`: el correo de acceso de cada alumno del salón. Es lo único nuevo; `progress` no lo incluye. El correo de recuperación nunca se expone.
- `PATCH /classrooms/:id` (solo PROFESOR dueño; salón ajeno o inexistente → 404; alumno → 403) `{ showTeacherEmail?: boolean }` → 200 `{ id, name, type, joinCode, showTeacherEmail, memberCount, createdAt }`. Campos desconocidos se ignoran; un valor no booleano → 400. Vale para salones ya creados.
- `GET /classrooms/mine` (profesor) incluye `showTeacherEmail` (por defecto `false`).
- `GET /classrooms/:id/overview` → `teacher:{ name, lastName, email? }`: `email` solo llega si `showTeacherEmail` es `true`; se calcula en cada petición, así que apagar el switch lo oculta de inmediato. Los compañeros (`classmates`) nunca llevan correo.
