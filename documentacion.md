# InkluEdu — Documentación técnica v3 (consolidada)

**Plataforma educativa de apoyo a alumnos con TDAH**
Aplicación web para profesores (React + Vite) · App móvil para alumnos (Flutter) · API REST (NestJS + PostgreSQL)

| Campo | Valor |
|---|---|
| Versión | v3 — consolida el plan v2 (2 dic 2026), la documentación de interfaz y la revisión técnica |
| Fecha | 5 de diciembre de 2026 |
| Estado | Borrador para revisión del equipo |
| Sustituye a | Documentación técnica v2 + «Documentación de la interfaz de InkluEdu» |

> **Cómo leer este documento.** Las marcas de estado significan:
> ✅ **Hecho** (ya existe en el código según la documentación de interfaz) · 🟡 **Parcial / provisional** · ⏳ **Pendiente** · ⚠️ **Corregir** (existe, pero tiene un error o contradice el plan) · 🔍 **Verificar** (no se pudo probar al redactar).
>
> **Convenciones de nombres.** El código ya usa valores en español (`PROFESOR`, `ESTUDIANTE`, `GRUPO`, `INDIVIDUAL`). La v2 recomendaba inglés, pero cambiarlo ahora cuesta más de lo que aporta, así que **la v3 adopta los valores ya implementados** y este documento los usa en todas partes. Lo que sí se exige es **consistencia**: un mismo concepto se llama igual en backend, web, móvil y base de datos.

---

## Índice

- [Parte 0 · Resumen ejecutivo](#parte-0--resumen-ejecutivo)
- [Parte 1 · Cómo funciona el sistema](#parte-1--cómo-funciona-el-sistema)
- [Parte 2 · Stack y repositorios reutilizados](#parte-2--stack-y-repositorios-reutilizados)
- [Parte 3 · Backend (NestJS + PostgreSQL)](#parte-3--backend-nestjs--postgresql)
- [Parte 4 · Aplicación web (profesor)](#parte-4--aplicación-web-profesor)
- [Parte 5 · Aplicación móvil (alumno)](#parte-5--aplicación-móvil-alumno)
- [Parte 6 · Plan de sprints actualizado](#parte-6--plan-de-sprints-actualizado)
- [Parte 7 · Calidad: pruebas, rendimiento y observabilidad](#parte-7--calidad-pruebas-rendimiento-y-observabilidad)
- [Parte 8 · Accesibilidad, privacidad y riesgos](#parte-8--accesibilidad-privacidad-y-riesgos)
- [Parte 9 · Backlog priorizado de mejoras](#parte-9--backlog-priorizado-de-mejoras)
- [Apéndices](#apéndices)

---

# Parte 0 · Resumen ejecutivo

## 0.1 Qué es InkluEdu

InkluEdu busca reducir la fricción entre profesores y alumnos con TDAH (u otras formas de aprender) en el proceso de enseñanza-aprendizaje. La hipótesis de diseño es que, si el material se ofrece en formatos flexibles (lectura, video, audio) y la evaluación se hace con **minijuegos cortos con retroalimentación inmediata** en vez de exámenes tradicionales, el alumno mantiene mejor la atención y el profesor sabe con más precisión en qué punto se pierde la comprensión.

Lo que diferencia al proyecto (y donde debe ir el tiempo del equipo):

1. **El motor de minijuegos pensado para TDAH**: separación `type` (mecánica) / `skin` (tema visual), retroalimentación inmediata y reanudación tras interrupciones.
2. **Las reglas pedagógicas**: badges solo positivas, sin comparación entre alumnos, sin cronómetros obligatorios.
3. **El modelo de privacidad para menores**: minimización de datos, consentimiento de tutores y nada de analítica de terceros.

Todo lo demás (autenticación, almacenamiento, formularios, sincronización) se resuelve con herramientas existentes y mantenidas, o con el código que ya se escribió.

## 0.2 Estado actual del proyecto

| Área | Estado | Comentario |
|---|---|---|
| Registro / login web (PROFESOR) | ✅ | Interceptor axios con refresh compartido |
| Registro / login móvil (ESTUDIANTE) | ✅ | Interceptor dio, tokens en `flutter_secure_storage` |
| Salones y tutorías (crear, código, miembros) | ✅ | Web completa; móvil lista y se une con código |
| Catálogo de plantillas y editor de actividades | ✅ | `TemplateEditor` guiado por `schemaJson` |
| Subida y galería de material | ✅ | Multipart por el backend; ⚠️ todavía en MinIO |
| Previsualización como alumno | ✅ | `LienzoActividad` en modo paginado |
| Motor de minijuego en móvil | 🟡 | Funciona con 3 preguntas de prueba |
| Cola offline y sincronización | 🟡 | Funciona; ⚠️ no está ligada al usuario y usa el contrato v1 (`/progress`) |
| Reproductor de material móvil | 🟡 | URLs de prueba |
| Publicar asignaciones (`POST /assignments`) | ⏳ | Backend pendiente (Sprint 5) |
| Bandeja del alumno y tablero del profesor | ⏳ | Sprint 5 |
| Badges | ⏳ | Sprint 6 |
| Accesibilidad en móvil (letra, contraste, movimiento) | ⏳ | La web ya la tiene; el móvil no |
| Pruebas automatizadas | ⏳ | No documentadas |

## 0.3 Qué cambia respecto a la v2

| # | Decisión v2 | Decisión v3 | Motivo |
|---|---|---|---|
| 1 | Arrancar desde `brocoders/nestjs-boilerplate` | **No adoptar**; usarlo solo como referencia | La autenticación ya está construida con rutas propias; adoptarlo ahora sería reescribir |
| 2 | Editor web con RJSF o JSON Forms | **Conservar `TemplateEditor` propio** | Ya resuelve el caso (límites + una correcta con radio) y pesa menos |
| 3 | Roles `teacher/student/guardian` | **`PROFESOR / ESTUDIANTE / TUTOR`** | Ya implementado |
| 4 | `contentJson` con `texto` | **`pregunta` + `id` en cada opción** | Se respeta lo implementado y se añade el id que faltaba |
| 5 | Hive CE o Drift | **Hive CE ahora** (Drift solo si se adopta PowerSync) | Migración trivial, más rápido y con cifrado |
| 6 | SeaweedFS o driver local | **SeaweedFS** | El código ya habla S3; MinIO está archivado |
| 7 | Clientes generados (Orval + dart-dio/swagger_to_dart) | **Orval en modo axios con el `apiClient` actual + `swagger_parser` para modelos Dart** | La web está en JS; swagger_to_dart exige demasiada maquinaria |
| 8 | Sprints 0–8 desde cero | **Sprint 4.5 de alineación de contrato** antes del Sprint 5 | El código y el plan ya divergieron |
| 9 | — | **Columnas nuevas**: `settings_json`, `instructions`, tabla `media`, índices | Huecos detectados en la revisión |
| 10 | — | **Correcciones de seguridad** en el envío de intentos y en la cola offline | Ver 3.6 y 5.6 |

## 0.4 Decisiones pendientes del equipo

| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | Acceso del alumno | (a) correo + contraseña · (b) código de salón + PIN/QR | Decidir según la edad objetivo. Si hay alumnos de primaria: (b) |
| D2 | Entregas tardías | Permitir y marcar como tarde · Bloquear | Permitir y marcar (`attempts.late`); es más amable para TDAH |
| D3 | Reintentos de una actividad | Un intento · Varios intentos (cuenta el mejor) | MVP: un intento; quitar el botón «Intentar de nuevo» |
| D4 | Actividades solo con material | `template_id` opcional · Plantilla «solo_material» | `template_id` opcional con `CHECK` (ver 3.3) |
| D5 | Responsable del aviso de privacidad y del consentimiento | Persona del equipo / escuela | Definir antes de usar datos reales |

> **Nota D5 (5 dic 2026):** por decisión del usuario, D5 queda como **no obligatoria por ahora**. Hasta definirla se usan **solo datos sintéticos**; no se cargan datos reales de menores.
| D6 | Generación del cliente móvil | Modelos generados · Cliente completo generado | Empezar solo con modelos |

---

# Parte 1 · Cómo funciona el sistema

## 1.1 Roles

| Rol | Valor en código | Cliente | Qué puede hacer |
|---|---|---|---|
| Profesor | `PROFESOR` | Web | Crear salones y tutorías, diseñar actividades desde plantillas, subir material, publicar asignaciones, ver avance |
| Alumno | `ESTUDIANTE` | Móvil | Unirse con código, ver asignaciones, consumir material, resolver minijuegos, ver sus badges |
| Tutor (fase 2) | `TUTOR` | Web (solo lectura) | Ver el progreso de **un** alumno, solo con autorización explícita y registrada en `guardian_grants` |

Cada cliente rechaza cuentas del rol equivocado leyendo el `role` del JWT (solo para la interfaz). **El backend vuelve a validar el rol en cada endpoint** con guards; el frontend nunca es la barrera de seguridad.

## 1.2 Flujos principales

**Profesor (web)**
1. Crea cuenta o inicia sesión → aterriza en **Galería**.
2. **Grupos → + Crear grupo** (o **Individual** para tutorías) → obtiene el código.
3. **Editor →** elige plantilla → escribe preguntas y opciones, elige skin, sube material → guarda en «mis actividades» (la plantilla original nunca cambia).
4. En el salón (`/grupos/:id`, pestaña *Crear actividad*) elige la actividad, la fecha límite y **publica**. En ese momento se congela una copia del contenido (**snapshot**).
5. Comparte el código, ve quién se unió y consulta el avance en la pestaña *Actividad / calificación*.

**Alumno (móvil)**
1. Inicia sesión.
2. **Mis salones → Unirme** → escribe el código.
3. Ve su **bandeja** de asignaciones ordenada por fecha límite.
4. Abre una asignación: lee, ve o escucha el material y resuelve el minijuego en el orden que prefiera.
5. Cada respuesta se guarda localmente; al finalizar, el resultado se calcula **en el backend**. Sin señal, el envío queda en cola y se sincroniza solo.
6. El sistema evalúa badges de forma asíncrona.

## 1.3 Modelo conceptual

| Concepto | Tabla | Descripción |
|---|---|---|
| Plantilla | `game_templates` | Definición de solo lectura: `type` + `skin` + JSON Schema. Catálogo fijo del equipo |
| Actividad | `teacher_activities` | Copia editable del profesor: contenido, material, instrucciones y ajustes de lectura |
| Asignación | `assignments` | Publicación de una actividad en un salón, con fecha límite y **snapshot inmutable** |
| Intento | `attempts`, `attempt_answers` | Resultado de un alumno sobre una asignación, con detalle por pregunta y `response_ms` |
| Salón / Tutoría | `classrooms`, `classroom_members` | Grupo con código único; la tutoría (`INDIVIDUAL`) admite un solo alumno |
| Material | `media` | Archivo en almacenamiento S3; la base guarda la clave, el dueño, el tipo y el tamaño |
| Badge | `badges`, `student_badges` | Catálogo de insignias y cuáles obtuvo cada alumno |
| Autorización de tutor | `guardian_grants` | Fase 2: quién autorizó, cuándo y bajo qué solicitud |

**Por qué el snapshot.** Lo que el alumno descargó no cambia bajo sus pies y el profesor puede seguir editando su actividad sin alterar asignaciones ya publicadas. Esto **elimina la necesidad de crear copias de la actividad al publicar con cambios** (lo que hoy hace `handlePublicar`): publicar ya congela el contenido. Costo: corregir algo ya publicado exige republicar.

## 1.4 Arquitectura

```
Web (React + Vite)   ─┐                               ┌─ PostgreSQL 16
                      ├─ API REST /api/v1 (NestJS) ───┤
Móvil (Flutter)      ─┘                               └─ Almacenamiento S3 (SeaweedFS en dev; S3/R2 en prod)
```

- Ningún cliente habla directamente con la base de datos ni con el almacenamiento sin pasar por el backend.
- Los archivos se entregan con **URLs firmadas de corta duración**; nunca públicas, nunca guardadas en la base.
- El backend es el único lugar donde se aplican reglas de negocio, permisos, validación y cálculo de puntaje.
- Monolito modular por dominio: `auth`, `users`, `templates`, `activities`, `media`, `classrooms`, `assignments`, `attempts`, `badges`. Se puede partir después moviendo carpetas.

## 1.5 Ciclo de vida de una actividad

1. El profesor sube material: `POST /media/upload` (hoy) o URL prefirmada (objetivo) → recibe `key`.
2. Crea la actividad: `POST /activities` con `templateId`, `title`, `contentJson`, `mediaKeys`, `instructions`, `settings`.
3. Publica: `POST /assignments` → el backend copia contenido, material, instrucciones y ajustes al snapshot.
4. El alumno consulta `GET /assignments/me` y abre `GET /assignments/:id/play` (**sin** el campo `correcta`).
5. Resuelve y envía `POST /attempts` (idempotente, con UUID generado en el cliente).
6. El backend emite `attempt.submitted`; las reglas de badges corren de forma asíncrona.
7. El profesor consulta `GET /classrooms/:id/progress`.

## 1.6 Minijuegos: motor, `type` y `skin`

**Qué es un minijuego aquí.** No es un juego de motor gráfico: no hay física, colisiones ni game loop. Es un formulario interactivo con retroalimentación visual inmediata, construido con widgets normales de Flutter. Por eso no se usa Flame y el consumo de batería es bajo; lo que pesa es el material multimedia.

| Campo | Vive en | Significado |
|---|---|---|
| `type` | `game_templates` | Mecánica (`seleccionar_objetivo`, `opcion_multiple`, `relacion_columnas`). Decide **qué widget** se usa. Un widget por `type`, nunca por `skin` |
| `skin` | `game_templates` | Tema visual (`rana_nenufar`, `mariposa_flor`). Decide la carpeta `assets/minigames/<skin>/`. No cambia el comportamiento |

### Contrato de `contentJson` v3 (obligatorio para backend, web y móvil)

```json
{
  "preguntas": [
    {
      "id": "q1",
      "pregunta": "¿Cuál es la capital de Francia?",
      "opciones": [
        { "id": 0, "texto": "Marbella", "correcta": false },
        { "id": 1, "texto": "París",    "correcta": true  },
        { "id": 2, "texto": "Madrid",   "correcta": false }
      ]
    }
  ]
}
```

Reglas:
- `id` de pregunta: estable (`q1`, `q2`…), no se reutiliza al borrar (ya lo hace `siguienteId`).
- **`id` de opción: nuevo en v3.** Entero estable dentro de la pregunta. El backend valida por `opcionId`, nunca por índice.
- Exactamente **una** opción con `correcta: true` por pregunta.
- `GET /assignments/:id/play` elimina `correcta` de todas las opciones.
- Tamaño ideal < 50–100 KB (viaja completo y se cachea).
- Los **ajustes de lectura** (`letra`, `espaciado`) y las **instrucciones** NO van en `contentJson`: tienen columnas propias (`settings_json`, `instructions`) y viajan en el snapshot para que el alumno sí los reciba.

### Protecciones del motor

- **Skin de reserva**: si la app no reconoce un skin, dibuja figuras genéricas en vez de romperse (✅ implementado).
- **Type desconocido**: la fábrica muestra «Este minijuego necesita una versión más nueva de la app» (✅ implementado).
- **`min_app_version`** en `game_templates`: oculta plantillas que una app vieja no puede renderizar (⏳).

### Qué se puede hacer y qué no

| Sí | No (o cuesta más de lo que vale) |
|---|---|
| Opción múltiple, seleccionar objetivo, relación de columnas (`Draggable`/`DragTarget`) | Física real, 3D |
| Animaciones de acierto/error, rachas visuales | Multijugador en tiempo real |
| Temporizadores **opcionales** configurados por el profesor | Preguntas generadas por IA en el momento |
| Todo offline con sincronización posterior | Assets pesados en celulares de gama baja |

## 1.7 Offline-first

- **Contenido**: el alumno cachea el snapshot de la asignación por su `id`. Como nunca cambia, no hay desfase de versiones.
- **Respuestas**: se guardan localmente tras **cada** pregunta; si la app se cierra, retoma donde quedó.
- **Envío idempotente**: el intento nace con un UUID v4 generado en el cliente; reenviarlo devuelve el resultado ya calculado.
- **Cola ligada al alumno**: cada envío pendiente guarda el `studentId`; solo se sincronizan los del alumno con sesión activa.
- **Cuándo se reintenta**: al abrir la app, al volver a primer plano y al recuperar conectividad (con frecuencia limitada).
- **Éxito = cualquier 2xx** (NestJS responde 201 en `POST`).
- **Multimedia**: descarga a la carpeta de la app para reproducir sin red; política de caché con tamaño máximo y purga.

## 1.8 Estados de pantalla y reglas transversales

Toda pantalla contempla **cargando**, **vacío** (con una explicación amable de qué hacer) y **error** (mensaje entendible + botón *Reintentar*).

Reglas de seguridad desde el primer endpoint:
- Toda escritura valida rol y pertenencia: un profesor solo toca sus salones, actividades y material.
- El backend filtra por dueño en cada consulta; no se confía en que el frontend oculte botones. RLS de PostgreSQL como defensa adicional opcional.
- Toda subida valida tipo y tamaño antes de aceptarse.
- Ninguna contraseña ni token en logs.
- Límite de intentos en login, registro y unión por código.
- El puntaje se calcula siempre en el backend; las respuestas correctas nunca viajan al cliente antes de responder.

---

# Parte 2 · Stack y repositorios reutilizados

Estado verificado el **5 de diciembre de 2026** (ver Apéndice D). Regla práctica: antes de escribir un módulo, dedicar 15 minutos a buscar en GitHub, npm o pub.dev; si hay una opción **mantenida**, con **licencia compatible** y que **ahorra trabajo desde donde estamos**, se adopta.

## 2.1 Stack por capa

| Capa | Tecnología | Estado |
|---|---|---|
| Backend | NestJS + TypeScript, monolito modular | ✅ |
| ORM | El que ya usa el backend (la respuesta `_count` sugiere Prisma) 🔍 | ✅ |
| Base de datos | PostgreSQL 16 + JSONB | ✅ |
| Validación de plantillas | JSON Schema 2019-09 + **Ajv** (`Ajv2019`) + validación de dominio | 🟡 |
| Documentación de API | `@nestjs/swagger` → `openapi.json` | 🔍 |
| Almacenamiento | **SeaweedFS** (dev) → S3 o Cloudflare R2 (prod) | ⚠️ hoy MinIO |
| Web | React + Vite + React Router + axios | ✅ |
| Cliente web | **Orval** (`axios-functions` con el `apiClient` actual) | ⏳ |
| Datos remotos web | `useState` + servicios; **TanStack Query** solo para el tablero | ⏳ |
| Móvil | Flutter (Material) | ✅ |
| HTTP móvil | dio | ✅ |
| Modelos móvil | **swagger_parser** + json_serializable | ⏳ |
| Base local móvil | **Hive CE** con cifrado | ⚠️ hoy Hive original |
| Multimedia móvil | video_player, just_audio, flutter_tts | ✅ |
| Conectividad | connectivity_plus + reintento al abrir/volver | 🟡 |
| Tokens | Web: memoria + `sessionStorage` (→ cookie `httpOnly`) · Móvil: flutter_secure_storage | 🟡 |
| Infraestructura local | Docker Compose (API + Postgres + SeaweedFS) | ⚠️ |
| Observabilidad | Sentry o GlitchTip sin datos personales | ⏳ |
| Pruebas | Jest, React Testing Library, Playwright, pruebas de widget e `integration_test` | ⏳ |

## 2.2 Catálogo de repositorios y paquetes

### ✅ Adoptar ya

#### Hive CE — `hive_ce`, `hive_ce_flutter` (Apache-2.0)
- **Qué es**: continuación comunitaria de Hive v2, que dejó de mantenerse.
- **Estado**: activo (`hive_ce` 2.24.0, `hive_ce_flutter` 2.3.4).
- **Por qué**: la migración es cambiar dependencias e importaciones. Según sus propios benchmarks, con valores de 1 MiB las escrituras por lote son 11.8× más rápidas y la reapertura 9.2× más rápida que Hive v2. Incluye cifrado AES.
- **Uso en InkluEdu**: cajas `progreso_minijuego` y `envios_pendientes`, cifradas con una clave guardada en `flutter_secure_storage`.

```yaml
# mobile/pubspec.yaml
dependencies:
  hive_ce: ^2.24.0
  hive_ce_flutter: ^2.3.4
  # quitar: hive, hive_flutter
```

```dart
// antes
import 'package:hive/hive.dart';
import 'package:hive_flutter/hive_flutter.dart';
// después
import 'package:hive_ce/hive.dart';
import 'package:hive_ce_flutter/hive_flutter.dart';
```

```dart
// Abrir una caja cifrada (la clave vive en el almacenamiento seguro del sistema)
Future<Box> abrirCajaCifrada(String nombre) async {
  const secure = FlutterSecureStorage();
  var claveB64 = await secure.read(key: 'hive_key');
  if (claveB64 == null) {
    claveB64 = base64UrlEncode(Hive.generateSecureKey());
    await secure.write(key: 'hive_key', value: claveB64);
  }
  return Hive.openBox(
    nombre,
    encryptionCipher: HiveAesCipher(base64Url.decode(claveB64)),
  );
}
```

> Nota: cambiar de caja sin cifrar a cifrada no migra los datos viejos. En desarrollo basta con borrar la app; si ya hubiera datos reales, leer la caja vieja y copiarla a la nueva.

#### SeaweedFS — `seaweedfs/seaweedfs` (Apache-2.0)
- **Qué es**: almacenamiento de objetos compatible con S3, binario único en Go.
- **Estado**: activo, con lanzamientos frecuentes; es la alternativa a MinIO más usada.
- **Por qué**: el repositorio de MinIO Community se archivó en abril de 2026 y su última imagen en Docker Hub tiene una vulnerabilidad alta conocida sin parchear. Como SeaweedFS habla S3, el backend solo cambia el endpoint, las claves y el bucket.
- **Uso**: solo en desarrollo y demo local. En producción, S3 o Cloudflare R2.
- **Ojo**: la imagen `chrislusf/seaweedfs` ya trae `weed` como entrypoint, así que el comando es `server -s3 …`, no `weed server -s3 …` (como decía la v2). Para un solo nodo existe también el modo `weed mini`. Las credenciales S3 se configuran tras el arranque con `weed shell` (`s3.configure`). 🔍 Probar antes de congelar.

#### Paquetes oficiales de NestJS (MIT)

| Paquete | Uso |
|---|---|
| `@nestjs/terminus` | `GET /api/v1/health`: revisa base de datos y almacenamiento |
| `@nestjs/throttler` | Límite de intentos en `/auth/login`, `/auth/registro` y `/classrooms/join` |
| `@nestjs/event-emitter` | Evento `attempt.submitted` para evaluar badges sin bloquear la respuesta |
| `@nestjs/swagger` | Generar `openapi.json`, base de los clientes generados |

#### Multimedia y utilidades móviles

| Paquete | Estado | Uso | Nota de optimización |
|---|---|---|---|
| `just_audio` | Activo (0.10.5) | Audio del material | Liberar en `dispose` (✅) |
| `video_player` | Oficial de Flutter | Video del material | **No cachea**: para offline, descargar con dio y reproducir desde archivo |
| `flutter_tts` | Activo (4.2.5) | Lectura en voz alta `es-MX` | Hacer configurable la velocidad |
| `connectivity_plus` | Oficial (Flutter Community) | Detectar cambio de red | Detecta la red, no internet: reintentar también al abrir y al volver a primer plano |
| `flutter_secure_storage` | Activo | Tokens y clave de Hive | — |
| `dio` | Activo | HTTP | — |

### 🟡 Adoptar con ajustes

#### Orval — `orval-labs/orval` (MIT)
- **Qué es**: generador de clientes TypeScript tipados a partir de OpenAPI v3 / Swagger v2.
- **Estado**: activo.
- **Ajuste clave**: la web está en `.jsx`. Vite compila TypeScript sin configuración extra, así que el archivo generado puede ser `.ts` mientras el resto sigue en JS. Se genera **solo funciones axios** (sin React Query) y se reutiliza el `apiClient.js` actual como *mutator*, conservando el interceptor y el refresh compartido.

```js
// web/orval.config.js
export default {
  inkluedu: {
    input: '../backend/openapi.json',
    output: {
      target: './src/api/generado.ts',
      client: 'axios-functions',
      override: {
        mutator: { path: './src/services/orvalMutator.js', name: 'apiRequest' },
      },
    },
  },
};
```

```js
// web/src/services/orvalMutator.js
import apiClient from './apiClient'; // ajustar si se exporta con otro nombre

export const apiRequest = (config) => apiClient(config).then((res) => res.data);
```

```json
// web/package.json (fragmento)
{ "scripts": { "api:generar": "orval --config ./orval.config.js" } }
```

Migración gradual: los servicios actuales (`classroomService.js`, `activityService.js`…) pasan a llamar a las funciones generadas una por una. TanStack Query se agrega solo para el tablero del Sprint 5 (`refetchInterval` de 15–30 s).

#### swagger_parser — `Carapacik/swagger_parser` (pub.dev)
- **Qué es**: genera modelos y clientes Retrofit/dio desde OpenAPI v2, v3.0 y v3.1.
- **Por qué este y no `swagger_to_dart`**: swagger_to_dart exige freezed + json_serializable + retrofit + build_runner y un `build.yaml` con orden de compilación; es demasiada maquinaria para el equipo. swagger_parser permite usar solo json_serializable. Existe también `openapi_retrofit_generator`, una reescritura del mismo proyecto; cualquiera de los dos sirve.
- **Alcance recomendado**: empezar generando **solo los modelos** (`Pregunta`, `Asignacion`, `ResultadoIntento`…). Con eso desaparecen los errores de nombres (`pregunta` vs `texto`).

```yaml
# mobile/swagger_parser.yaml  🔍 confirmar claves con la versión instalada
swagger_parser:
  schema_path: ../backend/openapi.json
  output_directory: lib/api
  json_serializer: json_serializable
```

```bash
dart run swagger_parser
dart run build_runner build --delete-conflicting-outputs
```

#### Ajv — `ajv-validator/ajv` (MIT)
- **Uso**: validar `contentJson` contra el `schemaJson` de la plantilla en el backend.
- **Ajuste**: `minContains`/`maxContains` son de JSON Schema 2019-09 y requieren la clase `Ajv2019`, no `Ajv`. Ver 3.5.

### 🔴 Solo como referencia (no adoptar ahora)

| Repositorio | Por qué no | Qué tomar de él |
|---|---|---|
| `brocoders/nestjs-boilerplate` | Trae TypeORM, roles Admin/User y su propio módulo de auth; el proyecto ya tiene auth propia y otro ORM | Cómo guarda refresh tokens con hash, revocación de sesiones y su driver S3 |
| `rjsf-team/react-jsonschema-form` (v6, activo) | Para el caso «una correcta con radio» igual habría que escribir un widget propio; añade peso al bundle | Reconsiderar con 3–4 tipos de minijuego de formas muy distintas |
| `eclipsesource/jsonforms` (3.7.0) | Mismo motivo que RJSF | Idem |
| H5P (`@lumieducation/h5p-server`, `h5p-standalone`) | Requiere WebView en Flutter y calcula el resultado en el cliente | Catálogo de tipos de actividad |
| Kolibri (Learning Equality) | LMS completo | Estrategias de sincronización en aulas con poca conectividad |
| Open Badges 3.0 (1EdTech) | No se implementa firma | Vocabulario: `name`, `description`, `criteria` |
| xAPI | No se necesita un LRS | Forma de los eventos: actor–verbo–objeto + `response_ms` |

### 🔴 Después del concurso

| Herramienta | Motivo para esperar |
|---|---|
| PowerSync | Más infraestructura de la que necesita el MVP; la cola con UUID ya resuelve el caso |
| BullMQ | Requiere Redis; `event-emitter` basta mientras no haya reintentos programados |
| OpenFeature + Unleash/GrowthBook | Requiere un servidor de flags; variables de entorno bastan |
| Uppy | `SubirMaterial` ya cubre arrastrar y soltar con progreso |
| Radix UI / React Aria | La web ya usa `<dialog>` nativo y ARIA correctamente |
| Supabase | Cambiaría todo el backend ya construido |
| SurveyJS Creator | Licencia comercial por desarrollador |
| Flame | No hay física ni game loop |

## 2.3 Reglas para adoptar cualquier dependencia

1. Último lanzamiento o commit en los últimos 6 meses.
2. Licencia compatible (MIT, Apache-2.0, BSD). Cuidado con AGPL y licencias comerciales.
3. Fijar versiones (nada de `latest` en imágenes Docker).
4. Envolverla detrás de una interfaz propia (por ejemplo, `StorageService`, `ColaEnvios`) para poder cambiarla sin tocar el resto.
5. Registrar la decisión en este documento.

---

# Parte 3 · Backend (NestJS + PostgreSQL)

## 3.1 Organización

```
backend/
├── src/
│   ├── auth/          # login, registro, refrescar, guards de rol
│   ├── users/
│   ├── templates/     # catálogo + JSON Schema
│   ├── activities/    # copias del profesor
│   ├── media/         # subida, listado, URLs firmadas
│   ├── classrooms/    # salones, tutorías, códigos, miembros
│   ├── assignments/   # publicación + snapshot + play
│   ├── attempts/      # envío idempotente + puntaje
│   ├── badges/        # reglas asíncronas
│   └── common/        # filtro RFC 9457, throttler, interceptores
├── prisma/ (o migrations/)
└── test/
```

Regla: la lógica de negocio vive en **servicios**, no en controladores.

## 3.2 Catálogo de endpoints

Prefijo `/api/v1`. Estado según la documentación de interfaz.

| Método | Ruta | Rol | Estado | Notas |
|---|---|---|---|---|
| POST | `/auth/registro` | Público | ✅ | ⚠️ Aceptar solo `PROFESOR` o `ESTUDIANTE` en `role` (lista blanca). Throttler |
| POST | `/auth/login` | Público | ✅ | Throttler. 401 si falla, nunca 500 |
| POST | `/auth/refrescar` | Público | ✅ | Refresh con hash en base y revocable |
| POST | `/auth/logout` | Autenticado | ⏳ | Revoca el refresh token actual |
| GET | `/health` | Público | 🔍 | Terminus (base + almacenamiento) |
| POST | `/classrooms` | PROFESOR | ✅ | `{ name, type: GRUPO \| INDIVIDUAL }` |
| GET | `/classrooms/mine` | Ambos | ✅ | Profesor: los suyos; alumno: en los que está |
| GET | `/classrooms/:id/members` | PROFESOR (dueño) | ✅ | Minimizar datos devueltos |
| POST | `/classrooms/join` | ESTUDIANTE | ✅ | `{ joinCode }`. Throttler. Idempotente |
| POST | `/classrooms/:id/regenerate-code` | PROFESOR (dueño) | ⏳ | Invalida el código anterior |
| DELETE | `/classrooms/:id/members/:studentId` | PROFESOR (dueño) | ⏳ | Quitar alumno |
| GET | `/templates` | PROFESOR | ✅ | Filtrar por `min_app_version` en móvil |
| GET | `/activities` | PROFESOR | ✅ | Resumen `{ id, title, template, mediaCount }` |
| GET | `/activities/:id` | PROFESOR (dueño) | ✅ | Con URLs firmadas del material |
| POST | `/activities` | PROFESOR | ✅ | ⚠️ Renombrar `mediaUrls` → `mediaKeys`; añadir `instructions`, `settings` |
| PATCH | `/activities/:id` | PROFESOR (dueño) | ✅ | Nunca modifica la plantilla |
| POST | `/activities/:id/archive` | PROFESOR (dueño) | ⏳ | Archivar en vez de borrar (FK con asignaciones) |
| GET | `/media` | PROFESOR | ✅ | Requiere tabla `media` (3.3) |
| POST | `/media/upload` | PROFESOR | ✅ | ⚠️ Multer en disco/stream, no en memoria |
| POST | `/media/upload-url` | PROFESOR | ⏳ | URL prefirmada PUT (optimización) |
| POST | `/media/:key/confirm` | PROFESOR | ⏳ | Registra el archivo subido por URL prefirmada |
| POST | `/assignments` | PROFESOR | ⏳ | Valida dueño de actividad y salón; crea snapshot |
| GET | `/assignments/me` | ESTUDIANTE | ⏳ | Bandeja con estado (pendiente, en progreso, completada, atrasada) |
| GET | `/assignments/:id/play` | ESTUDIANTE (miembro) | ⏳ | Snapshot **sin** `correcta` + URLs firmadas + ajustes + instrucciones |
| POST | `/attempts` | ESTUDIANTE | ⏳ | Idempotente. Sustituye a `/progress` |
| POST | `/progress` | ESTUDIANTE | ⚠️ | **Contrato v1, obsoleto.** El móvil lo usa hoy; migrar a `/attempts` |
| GET | `/classrooms/:id/progress` | PROFESOR (dueño) | ⏳ | Tablero |
| GET | `/students/me/badges` | ESTUDIANTE | ⏳ | — |
| GET | `/classrooms/:id/badges-summary` | PROFESOR (dueño) | ⏳ | Sin rankings ni comparaciones |

## 3.3 Esquema de datos v3

SQL de referencia; traducirlo al esquema del ORM que use el backend (por ejemplo, `schema.prisma`). Las tablas de usuarios y refresh tokens ya existen.

```sql
-- Usuarios (existente): role IN ('PROFESOR','ESTUDIANTE','TUTOR')

CREATE TABLE classrooms (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id),
  name       VARCHAR(120) NOT NULL,
  type       VARCHAR(10)  NOT NULL CHECK (type IN ('GRUPO','INDIVIDUAL')),
  join_code  VARCHAR(8)   NOT NULL UNIQUE,      -- único global, incluye inactivos
  active     BOOLEAN      NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_classrooms_teacher ON classrooms(teacher_id);

CREATE TABLE classroom_members (
  classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (classroom_id, student_id)
);
CREATE INDEX idx_members_student ON classroom_members(student_id);   -- NUEVO: bandeja del alumno

CREATE TABLE game_templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type            VARCHAR(40) NOT NULL,
  skin            VARCHAR(40) NOT NULL,
  display_name    VARCHAR(80) NOT NULL,
  schema_json     JSONB NOT NULL,              -- JSON Schema 2019-09
  min_app_version VARCHAR(20),
  UNIQUE (type, skin)
);

CREATE TABLE media (                            -- NUEVO: respalda GET /media
  key          TEXT PRIMARY KEY,               -- clave del objeto en S3
  owner_id     UUID NOT NULL REFERENCES users(id),
  name         VARCHAR(200) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes   BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 52428800), -- 50 MB
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_media_owner ON media(owner_id, created_at DESC);

CREATE TABLE teacher_activities (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id    UUID NOT NULL REFERENCES users(id),
  template_id   UUID REFERENCES game_templates(id),            -- CAMBIO: opcional (D4)
  title         VARCHAR(150) NOT NULL,
  content_json  JSONB,                                          -- null si es solo material
  media_keys    TEXT[] NOT NULL DEFAULT '{}',
  instructions  TEXT,                                           -- NUEVO
  settings_json JSONB NOT NULL DEFAULT '{"letra":20,"espaciado":false}', -- NUEVO
  archived_at   TIMESTAMPTZ,                                    -- NUEVO: archivar en vez de borrar
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (template_id IS NOT NULL AND content_json IS NOT NULL)
    OR cardinality(media_keys) > 0
  )
);
CREATE INDEX idx_activities_teacher ON teacher_activities(teacher_id);

CREATE TABLE assignments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id       UUID NOT NULL REFERENCES teacher_activities(id),
  classroom_id      UUID NOT NULL REFERENCES classrooms(id),
  template_type     VARCHAR(40),                -- copia de type/skin al publicar
  template_skin     VARCHAR(40),
  content_snapshot  JSONB,                      -- copia congelada
  media_keys        TEXT[] NOT NULL DEFAULT '{}',
  instructions      TEXT,
  settings_snapshot JSONB NOT NULL,
  due_date          TIMESTAMPTZ NOT NULL,
  allow_late        BOOLEAN NOT NULL DEFAULT true,   -- D2
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_assignments_classroom ON assignments(classroom_id, due_date);

CREATE TABLE attempts (
  id            UUID PRIMARY KEY,               -- generado en el cliente
  assignment_id UUID NOT NULL REFERENCES assignments(id),
  student_id    UUID NOT NULL REFERENCES users(id),
  score         INT NOT NULL CHECK (score >= 0),
  total         INT NOT NULL CHECK (total > 0 AND score <= total),
  late          BOOLEAN NOT NULL DEFAULT false, -- NUEVO
  submitted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)            -- MVP: un intento (D3)
);
CREATE INDEX idx_attempts_student ON attempts(student_id, submitted_at DESC); -- NUEVO: badges

CREATE TABLE attempt_answers (
  attempt_id  UUID NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id VARCHAR(40) NOT NULL,
  option_id   INT NOT NULL,
  is_correct  BOOLEAN NOT NULL,
  response_ms INT CHECK (response_ms IS NULL OR response_ms >= 0),
  PRIMARY KEY (attempt_id, question_id)
);

CREATE TABLE badges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        VARCHAR(40) UNIQUE NOT NULL,
  name        VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  criteria    TEXT NOT NULL                     -- vocabulario Open Badges
);

CREATE TABLE student_badges (
  student_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id     UUID NOT NULL REFERENCES badges(id),
  streak_count INT NOT NULL DEFAULT 1,
  awarded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, badge_id)
);

-- Fase 2
CREATE TABLE guardian_grants (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_id       UUID NOT NULL REFERENCES users(id),
  student_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by        UUID NOT NULL REFERENCES users(id),
  request_reference TEXT NOT NULL,
  notice_version    VARCHAR(20) NOT NULL,       -- versión del aviso de privacidad aceptado
  granted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at        TIMESTAMPTZ
);
```

Notas de diseño:
- `join_code` es único de forma global; el generador reintenta ante colisión.
- Una tutoría (`INDIVIDUAL`) admite un solo miembro: se valida en una transacción que bloquea la fila del salón (`SELECT … FOR UPDATE`) y se cubre con una prueba de dos peticiones concurrentes.
- Idempotencia: `INSERT … ON CONFLICT (id) DO NOTHING`; si choca con `UNIQUE (assignment_id, student_id)`, se devuelve el intento ya guardado.
- La fecha de publicación es `assignments.created_at`.
- Borrado de datos de un alumno a petición del tutor: las claves foráneas con `ON DELETE CASCADE` lo facilitan.

## 3.4 Generador de códigos de unión

```ts
import { randomInt } from 'node:crypto';

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0, O, 1, I, L
const crearCodigo = (largo: number) =>
  Array.from({ length: largo }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

export async function insertarConCodigoUnico(
  tipo: 'GRUPO' | 'INDIVIDUAL',
  insertar: (codigo: string) => Promise<Classroom>,
) {
  for (let i = 0; i < 5; i++) {
    try {
      return await insertar(crearCodigo(tipo === 'GRUPO' ? 6 : 5));
    } catch (e) {
      if (!esViolacionUnique(e)) throw e; // reintenta solo si chocó con UNIQUE
    }
  }
  throw new Error('No se pudo generar un código único');
}
```

Con 31 símbolos: 5 caracteres ≈ 28,6 millones de combinaciones; 6 ≈ 887 millones. Con límite de intentos basta para el MVP; con datos reales conviene alargar el de tutorías.

## 3.5 Validación de plantillas

**Schema de ejemplo** para `seleccionar_objetivo` (en `game_templates.schema_json`):

```json
{
  "$schema": "https://json-schema.org/draft/2019-09/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["preguntas"],
  "properties": {
    "preguntas": {
      "type": "array",
      "minItems": 3,
      "maxItems": 10,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "pregunta", "opciones"],
        "properties": {
          "id": { "type": "string", "pattern": "^q[0-9]+$" },
          "pregunta": { "type": "string", "minLength": 1, "maxLength": 200 },
          "opciones": {
            "type": "array",
            "minItems": 2,
            "maxItems": 4,
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": ["id", "texto", "correcta"],
              "properties": {
                "id": { "type": "integer", "minimum": 0 },
                "texto": { "type": "string", "minLength": 1, "maxLength": 80 },
                "correcta": { "type": "boolean" }
              }
            },
            "contains": { "properties": { "correcta": { "const": true } } },
            "minContains": 1,
            "maxContains": 1
          }
        }
      }
    }
  }
}
```

**Validación en el servicio:**

```ts
import Ajv2019 from 'ajv/dist/2019'; // necesario para minContains / maxContains

const ajv = new Ajv2019({ allErrors: true });

export function validarContenido(schema: object, contenido: unknown) {
  const validar = ajv.compile(schema); // en producción: cachear por template_id
  if (!validar(contenido)) {
    throw new BadRequestException({
      title: 'Datos inválidos',
      errors: validar.errors?.map((e) => ({ field: e.instancePath, message: e.message })),
    });
  }
  // Reglas que JSON Schema no expresa bien: ids únicos
  const preguntas = (contenido as any).preguntas as { id: string; opciones: { id: number }[] }[];
  const idsPreguntas = preguntas.map((p) => p.id);
  if (new Set(idsPreguntas).size !== idsPreguntas.length) {
    throw new BadRequestException('Hay preguntas con el mismo id');
  }
  for (const p of preguntas) {
    const idsOpciones = p.opciones.map((o) => o.id);
    if (new Set(idsOpciones).size !== idsOpciones.length) {
      throw new BadRequestException(`La pregunta ${p.id} tiene opciones repetidas`);
    }
  }
}
```

El backend **siempre** revalida antes de guardar; nunca acepta JSON libre ni confía en la validación del frontend (`validarPreguntas.js` es solo para dar mensajes rápidos).

## 3.6 Envío de intentos (corregido)

Corrige cuatro problemas del ejemplo v2: puntaje inflado por respuestas repetidas, intento ajeno devuelto por idempotencia, carreras concurrentes y entregas tardías.

```ts
@Roles('ESTUDIANTE')
@Post('attempts')
async enviar(@Body() dto: EnviarIntentoDto, @CurrentUser() user: User) {
  // 1. Idempotencia por id, verificando que sea del mismo alumno
  const existente = await this.attempts.findById(dto.id);
  if (existente) {
    if (existente.studentId !== user.id) throw new ConflictException('Intento inválido');
    return existente.resultado;
  }
  // 2. Si ya hay un intento para esta asignación (otro id), devolver ese
  const previo = await this.attempts.findByAssignmentAndStudent(dto.assignmentId, user.id);
  if (previo) return previo.resultado;

  // 3. La asignación debe ser de un salón del alumno
  const a = await this.assignments.findForStudentOrFail(dto.assignmentId, user.id);
  const preguntas = a.contentSnapshot.preguntas;

  // 4. Cada pregunta exactamente una vez y todas respondidas
  const ids = dto.respuestas.map((r) => r.preguntaId);
  if (new Set(ids).size !== ids.length || ids.length !== preguntas.length) {
    throw new BadRequestException('Respuestas incompletas o repetidas');
  }

  // 5. Calificar por id de opción, nunca por índice
  const detalle = dto.respuestas.map((r) => {
    const q = preguntas.find((x) => x.id === r.preguntaId);
    if (!q) throw new BadRequestException('Pregunta desconocida');
    const opcion = q.opciones.find((o) => o.id === r.opcionId);
    if (!opcion) throw new BadRequestException('Opción desconocida');
    return {
      questionId: q.id,
      optionId: opcion.id,
      isCorrect: opcion.correcta === true,
      responseMs: r.responseMs ?? null,
    };
  });

  const score = detalle.filter((d) => d.isCorrect).length;
  const late = new Date() > a.dueDate;
  if (late && !a.allowLate) throw new ForbiddenException('La fecha límite ya pasó');

  // 6. Guardar en una transacción con ON CONFLICT DO NOTHING
  const resultado = await this.attempts.saveWithAnswers(
    { id: dto.id, assignmentId: a.id, studentId: user.id, score, total: preguntas.length, late },
    detalle,
  );

  this.events.emit('attempt.submitted', { studentId: user.id, assignmentId: a.id });
  return resultado; // { score, total, late, detalle: [{ questionId, isCorrect }] }
}
```

DTO con class-validator:

```ts
class RespuestaDto {
  @IsString() preguntaId: string;
  @IsInt() @Min(0) opcionId: number;
  @IsOptional() @IsInt() @Min(0) @Max(3_600_000) responseMs?: number;
}
class EnviarIntentoDto {
  @IsUUID('4') id: string;
  @IsUUID() assignmentId: string;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => RespuestaDto)
  respuestas: RespuestaDto[];
}
```

## 3.7 Formato único de errores (RFC 9457)

Todo error responde con `Content-Type: application/problem+json`. Un filtro global de excepciones de Nest lo produce; los campos `code` y `errors` son extensiones permitidas por el estándar.

```json
{
  "type": "https://inkluedu.mx/errores/validacion",
  "title": "Datos inválidos",
  "status": 400,
  "detail": "El campo 'pregunta' es requerido.",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "/preguntas/0/pregunta", "message": "Requerido" }]
}
```

Así la web tiene un solo `errorHandler.js` y el móvil un solo traductor de errores (hoy repetido en cada pantalla).

## 3.8 Autenticación y sesiones

- JWT de acceso de 15–30 min; refresh de mayor duración, **guardado con hash** en la base y **revocable** (dispositivo perdido, logout).
- Contraseñas con bcrypt o argon2; `PASSWORD_MIN_LENGTH = 8`, que hoy está duplicado en web y móvil (con clientes generados se puede exponer desde el backend o documentar en el schema OpenAPI).
- **Registro público con lista blanca de roles**: nunca aceptar `TUTOR` ni roles administrativos desde el cuerpo de la petición.
- Web: el refresh debe pasar a **cookie `httpOnly` + `SameSite=Strict`**; hoy vive en `sessionStorage`, legible por cualquier XSS.
- Acceso del alumno (D1): si se elige código + PIN/QR, el profesor genera las cuentas y el consentimiento del tutor es previo (8.2).

## 3.9 Eventos y badges

```ts
@OnEvent('attempt.submitted', { async: true })
async alEnviarIntento(e: { studentId: string; assignmentId: string }) {
  try {
    await this.badges.evaluarReglas(e.studentId, e.assignmentId);
  } catch (err) {
    this.logger.error('Falló la evaluación de badges', err); // nunca afecta al alumno
  }
}
```

- Reglas registradas en una lista; una regla nueva no toca el código de intentos.
- **Zona horaria**: «constancia diaria» y «racha semanal» se calculan en `America/Mexico_City`, no en UTC. Ejemplo en SQL: `(submitted_at AT TIME ZONE 'America/Mexico_City')::date`.
- Ninguna badge negativa ni comparativa. Premiar solo la velocidad invita a responder al azar: cada regla se revisa contra el propósito pedagógico.
- Badges iniciales sugeridas: *Primer paso* (primera actividad), *Constancia* (entrega el mismo día de la publicación), *Racha semanal* (actividades en semanas consecutivas), *Explorador* (abrió todo el material antes del minijuego).

## 3.10 Archivos

- La base guarda solo `key` (tabla `media`); el archivo vive en S3 (SeaweedFS en dev).
- **Hoy**: `POST /media/upload` multipart a través de Nest. Configurar Multer con almacenamiento en disco o streaming hacia S3, **nunca `memoryStorage`** con archivos de hasta 50 MB.
- **Objetivo**: URL prefirmada PUT → el archivo va directo al almacenamiento → `POST /media/:key/confirm` valida tamaño y tipo con `HeadObject` y registra la fila.
- Formatos: `pdf, txt, png, jpg, jpeg, webp, mp4, webm, mp3, m4a, ogg, wav`. Validar también el tipo real del archivo, no solo la extensión.
- URLs firmadas de lectura con caducidad corta (5–15 min); el cliente las vuelve a pedir, no las guarda.

## 3.11 Docker Compose (corregido)

```yaml
services:
  api:
    build: ./backend
    ports: ['3000:3000']
    env_file: .env
    depends_on:
      postgres:
        condition: service_healthy
      storage:
        condition: service_started
    restart: unless-stopped
    volumes:
      - ./backend:/app        # solo en desarrollo
      - /app/node_modules     # evita que el montaje tape las dependencias de la imagen

  postgres:
    image: postgres:16
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    ports: ['5432:5432']      # no exponer en producción
    volumes: ['pg_data:/var/lib/postgresql/data']
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${DB_USER} -d ${DB_NAME}']
      interval: 5s
      timeout: 3s
      retries: 10
    restart: unless-stopped

  storage:                    # compatible con S3, SOLO desarrollo
    image: chrislusf/seaweedfs:4.22   # fijar la versión verificada por el equipo
    command: server -s3 -dir=/data -ip.bind=0.0.0.0 -master.volumeSizeLimitMB=1024
    ports: ['8333:8333']
    volumes: ['storage_data:/data']
    restart: unless-stopped

volumes:
  pg_data:
  storage_data:
```

🔍 Pendiente de probar: creación del bucket y de las credenciales con `weed shell` (`s3.configure`), y la variante `weed mini`. En producción, sustituir `storage` por S3 o R2.

Variables (`.env.example`, sin valores reales):

```
DB_USER=
DB_PASSWORD=
DB_NAME=inkluedu
DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/${DB_NAME}
JWT_SECRET=
JWT_REFRESH_SECRET=
S3_ENDPOINT=http://storage:8333
S3_REGION=us-east-1
S3_BUCKET=inkluedu-material
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_FORCE_PATH_STYLE=true
PASSWORD_MIN_LENGTH=8
```

---

# Parte 4 · Aplicación web (profesor)

## 4.1 Tecnologías y estructura

- React con hooks, React Router, axios, Vite. Un único `.env` en la raíz (`envDir: '..'`); `VITE_API_URL` por defecto `/api/v1` con proxy de Vite a `http://localhost:3000`.
- Tipografía **Atkinson Hyperlegible**. ⚠️ `index.html` precarga Fredoka y Nunito desde Google Fonts sin usarlas: quitarlas y **alojar la fuente localmente** (sin peticiones a terceros, mejor privacidad y carga).

```
web/
├── index.html
├── vite.config.js
├── orval.config.js            # NUEVO
└── src/
    ├── main.jsx               # StrictMode > BrowserRouter > AuthProvider > App
    ├── App.jsx                # layout + rutas
    ├── api/generado.ts        # NUEVO (Orval)
    ├── Pages/                 # pantallas
    ├── components/            # + shared/ (utilidades)
    ├── auth/                  # authContext, AuthProvider, authService, tokenStore
    ├── routes/                # RutaPrivada, RutaPublica, ScrollAlNavegar
    ├── services/              # apiClient + servicios por dominio + orvalMutator
    └── styles/                # CSS por pantalla
```

## 4.2 Rutas

| Ruta | Pantalla | Acceso | Notas |
|---|---|---|---|
| `/` | `Inicio` o redirección a `/galeria` | Todos | — |
| `/inicio`, `/login`, `/register` | Públicas | Solo sin sesión | `RutaPublica` redirige sola tras iniciar sesión |
| `/galeria` | `Galeria` | Con sesión | Entrada tras iniciar sesión |
| `/editor` | `Editor` | Con sesión | Plantillas + «Seguir editando» |
| `/grupos`, `/grupos/:id` | `Grupos`, `Clase` | Con sesión | Detalle con pestañas |
| `/individual` | `Individual` | Con sesión | Tutorías |
| `/calendario` | `Calendario` | Con sesión | 🟡 Solo visual → mostrar `due_date` de asignaciones |
| `/salones/crear`, `/salones/tutorias/crear` | `CrearSalones` | Con sesión | `key` distinto para no reutilizar estado |
| `/actividades/nueva`, `/actividades/editar` | `CrearActividad` | Con sesión | `?plantilla=ID` / `?actividad=ID` / `?volver=` validado |
| `/actividades/previa` | `PrevisualizarActividad` | Con sesión | Una pregunta por página |
| `/salones`, `/actividades`, `/tutorias`… | Redirecciones de rutas antiguas | Con sesión | — |

## 4.3 Autenticación

- `AuthProvider` expone `haySesion`, `iniciarSesion`, `registrarse`, `cerrarSesion` y escucha `auth:logout`.
- `authService` fija `ROL_WEB = 'PROFESOR'` y rechaza tokens de otro rol con `ROL_NO_PERMITIDO`.
- `tokenStore`: access token en memoria; refresh en memoria + `sessionStorage` → **migrar a cookie `httpOnly`** (requiere que `/auth/refrescar` lea la cookie y que axios use `withCredentials: true`).
- `apiClient`: añade `Authorization`, renueva ante 401 una sola vez y comparte la promesa de refresh entre peticiones simultáneas (✅ bien resuelto).

## 4.4 Servicios (API)

| Servicio | Funciones | Cambios v3 |
|---|---|---|
| `classroomService` | `crearSalon`, `obtenerMisSalones`, `obtenerMiembros` | + `regenerarCodigo`, `quitarMiembro` |
| `activityService` | `obtenerPlantillas`, `crearActividad`, `obtenerMisActividades`, `obtenerActividad`, `editarActividad`, `publicarActividad` | `mediaUrls` → `mediaKeys`; enviar `instructions` y `settings`; `obtenerPlantillas` no debe ocultar errores devolviendo `[]` sin aviso |
| `mediaService` | `listarMaterial`, `subirMaterial` | + flujo de URL prefirmada (opcional) |
| `assignmentService` (nuevo) | `publicar`, `progresoDelSalon` | Sprint 5 |

Todos irán pasando a las funciones generadas por Orval.

## 4.5 Pantallas

| Pantalla | Qué hace | Mejoras v3 |
|---|---|---|
| `inicio.jsx` | Portada pública con secciones y llamadas a la acción | — |
| `Login.jsx` / `Register.jsx` | Formularios con mensajes diferenciados (rol, 401, 409) | Google/Apple ocultos hasta que existan |
| `Galeria.jsx` | Actividades recientes, archivos con filtros, subida y vista previa | Paginación si crece el material |
| `Editor.jsx` | Plantillas y actividades en edición | Archivar actividades |
| `CrearActividad.jsx` | Lienzo en vivo + panel (Contenido, Diseño, Ajustes) | ⚠️ **Ajustes** se guardan en `localStorage`: mandarlos como `settings`; añadir id a cada opción |
| `PrevisualizarActividad.jsx` | Vista del alumno, paginada | Leer `settings` del servidor |
| `Grupos.jsx` | Tarjetas de salón, código con copiar, miembros bajo demanda | Regenerar código |
| `Clase.jsx` | Pestañas Alumnos / Actividad-calificación / Crear actividad | ⚠️ Simplificar `handlePublicar` (el snapshot reemplaza las copias); enviar `instructions`; llenar el tablero (Sprint 5) |
| `CrearSalones.jsx` | Crear salón y catálogo de plantillas | — |
| `Individual.jsx` | Tutorías con estado y perfil del alumno | Minimizar datos del perfil |
| `Calendario.jsx` | Calendario mensual visual | Mostrar fechas límite |

## 4.6 Componentes reutilizables

| Componente | Función |
|---|---|
| `LienzoActividad` | Dibuja la actividad con el tema del skin; modo `paginado` con `aria-live`, foco al cambiar de pregunta |
| `TemplateEditor` | Editor guiado por `schemaJson`: límites, agregar/quitar, radio para la correcta, ids estables. **Generar también `id` de opción** |
| `SubirMaterial` | Arrastrar y soltar, progreso, reintentar/quitar, accesible por teclado, hasta 50 MB |
| `ElegirMaterialGaleria` | Reutiliza material ya subido (solo guarda la `key`) |

Utilidades en `components/shared/`: `ajustesLectura`, `colorSalon`, `errorHandler`, `iconosSkin`, `materialUtils`, `preguntaVacia`, `rutaInterna`, `temaSkin`, `validarPreguntas`. Con `settings` en el servidor, `ajustesLectura.js` queda solo como valor por defecto.

## 4.7 Accesibilidad web (✅ ya implementada)

Tipografía legible, tamaño de letra ajustable (100/115/130 %), alto contraste, foco visible, navegación por teclado, ARIA (`tablist`, `aria-current`, `aria-live`, `aria-pressed`, `aria-expanded`), etiquetas `solo-lectores`, `<dialog>` nativo y respeto a `prefers-reduced-motion`.

---

# Parte 5 · Aplicación móvil (alumno)

## 5.1 Dependencias objetivo

```yaml
dependencies:
  flutter:
    sdk: flutter
  dio: ^5.9.0
  flutter_secure_storage: any     # fijar versión
  hive_ce: ^2.24.0                # antes: hive
  hive_ce_flutter: ^2.3.4         # antes: hive_flutter
  connectivity_plus: any          # fijar versión
  video_player: any               # fijar versión
  just_audio: ^0.10.5
  flutter_tts: ^4.2.5
  json_annotation: any            # modelos generados

dev_dependencies:
  build_runner: any
  json_serializable: any
  swagger_parser: any
```

> Reemplazar cada `any` por la versión que el equipo instale y pruebe.

## 5.2 Navegación

```
AuthGate ──(sin sesión)──▶ LoginScreen ──▶ RegisterScreen
    │
    └──(con sesión)──▶ HomeScreen (bandeja de asignaciones)   ← CAMBIO v3
                          ├─▶ AsignacionScreen ─┬─▶ ReproductorScreen (material real)
                          │                     └─▶ MinijuegoScreen (snapshot real)
                          ├─▶ MisSalonesScreen ──▶ UnirmeSalonScreen
                          ├─▶ MisBadgesScreen
                          └─▶ AjustesScreen (letra, contraste, movimiento)  ← NUEVO
```

La pantalla principal provisional («Pagina Principal» con tres botones) se sustituye por la **bandeja**: tarjetas con título, fecha límite y estado (pendiente, en progreso, completada, atrasada) reconocible por icono y color, sin texto largo.

## 5.3 Cliente HTTP y tokens

- `ApiClient` singleton con `dio` (interceptor) y `_refreshDio` (sin interceptor). Un solo refresh simultáneo; reintento único por petición; errores de red no cierran sesión (✅ bien resuelto).
- `API_URL` por `--dart-define`; `http://` solo en desarrollo, **HTTPS en producción**.
- `TokenStorage` sobre `FlutterSecureStorage`.

## 5.4 Autenticación

- `AuthService` con `rolUsuarioA = 'ESTUDIANTE'` y `RolNoPermitidoException`.
- Mensajes claros por código (401, 400, 409, sin red) ✅. Corregir acentos: «Código del salón», «Página principal», «¡Te uniste al salón!».
- Si se elige D1 (b): pantalla «Entrar con código de salón + PIN» o escaneo de QR.

## 5.5 Minijuego

- `MinijuegoScreen` recibe la asignación real (snapshot de `/assignments/:id/play`) en lugar de las tres preguntas de prueba.
- «Pregunta X de N», barra de progreso, Anterior / Siguiente / Finalizar; Siguiente deshabilitado hasta responder ✅.
- Registrar `response_ms` por pregunta (desde que se muestra hasta que se elige).
- Pantalla de resultado según `EstadoEnvio` (éxito, pendiente, rechazado, enviando) ✅. Quitar «Intentar de nuevo» mientras D3 sea «un intento».
- `construirMinijuego` elige el widget por `type` ✅; `SeleccionarObjetivoWidget` con salto animado y `Semantics` ✅.
- **Movimiento reducido**: si `MediaQuery.of(context).disableAnimations` es `true`, usar `Duration.zero` en `AnimatedPositioned` y `AnimatedScale`.

## 5.6 Cola offline (corregida)

Corrige tres problemas: cola no ligada al alumno, respuestas duplicadas al regresar a una pregunta y éxito comparado solo con 200.

```dart
class EnvioPendiente {
  EnvioPendiente({
    required this.attemptId,
    required this.assignmentId,
    required this.studentId,          // NUEVO: dueño del envío
    Map<String, int>? respuestas,
    Map<String, int>? tiempos,
    this.rechazado = false,
  })  : respuestas = respuestas ?? {},
        tiempos = tiempos ?? {};

  final String attemptId;              // UUID v4 creado al iniciar
  final String assignmentId;
  final String studentId;
  final Map<String, int> respuestas;   // preguntaId -> opcionId (un Map evita duplicados)
  final Map<String, int> tiempos;      // preguntaId -> response_ms
  bool rechazado;

  String get clave => '${studentId}_$assignmentId';
}
```

```dart
Future<void> registrarRespuesta(
    EnvioPendiente envio, String preguntaId, int opcionId, int ms) async {
  envio.respuestas[preguntaId] = opcionId; // REEMPLAZA si ya había respuesta
  envio.tiempos[preguntaId] = ms;
  await caja.put(envio.clave, envio.toJson()); // tras CADA pregunta
}

bool _esExito(int? status) => status != null && status >= 200 && status < 300;

Future<void> sincronizarPendientes(String studentIdActual) async {
  final pendientes = caja.values
      .map((j) => EnvioPendiente.fromJson(Map<String, dynamic>.from(j)))
      .where((e) => e.studentId == studentIdActual && !e.rechazado);

  for (final e in pendientes) {
    try {
      final res = await api.dio.post('/api/v1/attempts', data: {
        'id': e.attemptId,
        'assignmentId': e.assignmentId,
        'respuestas': e.respuestas.entries
            .map((r) => {
                  'preguntaId': r.key,
                  'opcionId': r.value,
                  'responseMs': e.tiempos[r.key],
                })
            .toList(),
      });
      if (_esExito(res.statusCode)) await caja.delete(e.clave);
    } on DioException catch (err) {
      final s = err.response?.statusCode;
      final reintentable = s == null || s == 401 || s == 408 || s == 429 || s >= 500;
      if (!reintentable) {
        e.rechazado = true;
        await caja.put(e.clave, e.toJson());
      }
    }
  }
}
```

Cuándo llamar a `sincronizarPendientes`:
1. Al iniciar la app con sesión (`AuthGate`).
2. Al volver a primer plano (`AppLifecycleListener` / `didChangeAppLifecycleState` con `resumed`).
3. Al cambiar la conectividad (✅ ya existe).
4. Con un mínimo de 30 s entre intentos para cuidar la batería.

Al **cerrar sesión** no se borran los pendientes (se perderían respuestas): simplemente no se envían hasta que su dueño vuelva a entrar. Los envíos `rechazado` se muestran en una lista para que el alumno los descarte.

## 5.7 Reproductor de material

- Recibe el material real (URLs firmadas del endpoint `play`) en vez de valores de prueba.
- Lectura en voz alta (`flutter_tts`, `es-MX`), video con barra de progreso y audio con `Slider` ✅. Solo uno suena a la vez ✅.
- **Offline**: descargar el material con `dio.download` a `getApplicationSupportDirectory()` y reproducir con `VideoPlayerController.file` / `AudioSource.file`. Purgar lo de asignaciones completadas hace más de N días.

## 5.8 Skins y assets

- `SkinAssets` resuelve `assets/minigames/<skin>/{fondo,personaje,objetivo}.png` y `sonido_acierto.mp3` ✅.
- ⚠️ `assets/minigames` está vacío: llenar al menos `rana_nenufar` y `mariposa_flor`. Usar **WebP** (o PNG optimizado), máximo ~512 px por lado y sonidos cortos en `m4a`/`ogg`.

## 5.9 Accesibilidad móvil (nueva)

| Ajuste | Implementación |
|---|---|
| Tamaño de letra | `MediaQuery.withClampedTextScaling` + ajuste propio guardado en Hive; respetar además el `settings.letra` del profesor |
| Alto contraste | `ThemeData` alternativo con colores AA/AAA |
| Movimiento reducido | Leer `disableAnimations` + interruptor propio |
| Zonas táctiles | Mínimo 48×48 dp (ya hay botones de 56 px) |
| Lectura en voz alta de preguntas | Botón 🔊 en cada pregunta (reutiliza `flutter_tts`) |
| Tema propio | `ThemeData` con la paleta y la tipografía legible de la web |

---

# Parte 6 · Plan de sprints actualizado

| Sprint | Contenido | Estado |
|---|---|---|
| 0 — Cimientos | Repositorio, Docker, base migrable, tres proyectos conectados | ✅ |
| 1 — Autenticación | Registro, login, refresh, roles en ambos clientes | ✅ (pendiente cookie `httpOnly` y revocación) |
| 2 — Salones y tutorías | Crear, códigos, unirse, miembros | ✅ (pendiente regenerar código) |
| 3 — Plantillas y actividades | Catálogo, editor, material, galería, previsualización | ✅ |
| 4 — Motor de minijuegos | Widget por `type`, progreso local, cola offline | 🟡 con datos de prueba |
| **4.5 — Alineación** | Contrato v3, migraciones, correcciones de seguridad | ⏳ **NUEVO** |
| 5 — Asignaciones y tablero | Publicar, bandeja, play, intentos, tablero | ⏳ |
| 6 — Badges | Motor de reglas asíncrono | ⏳ |
| 7 — QA y demo | Pruebas, seed, empaquetado, guion | ⏳ |
| 8 — Post-concurso | Chat, tutores, nuevos tipos, PowerSync | ⏳ |

## Sprint 4.5 — Alineación de contrato y deuda técnica (3–5 días)

**Objetivo:** que backend, web y móvil hablen exactamente el mismo idioma antes de construir el Sprint 5.

- **Backend**: migraciones de 3.3 (`media`, `instructions`, `settings_json`, `archived_at`, `template_id` opcional, índices); schema con `id` de opción y validación de 3.5; lista blanca de roles en el registro; Multer sin `memoryStorage`; exportar `openapi.json` en CI.
- **Infraestructura**: MinIO → SeaweedFS con versión fijada; compose de 3.11.
- **Web**: `TemplateEditor` genera `id` de opción; `mediaUrls` → `mediaKeys`; enviar `settings` e `instructions`; Orval con `apiClient` como mutator; quitar Google Fonts.
- **Móvil**: Hive → Hive CE con cifrado; modelos con swagger_parser; `PreguntaData` lee `id` de opción; cola de 5.6 (dueño, `Map`, 2xx, sincronizar al abrir y al volver).

**Criterios de aceptación:**
- Un `contentJson` creado en la web se valida en el backend y lo lee el móvil sin transformar nombres.
- Cambiar un campo del backend sin regenerar los clientes hace fallar la CI.
- Dos alumnos en el mismo celular nunca mezclan envíos pendientes.
- `docker compose up` levanta API, Postgres y SeaweedFS sin MinIO.

## Sprint 5 — Asignaciones y tablero (1 semana)

- **Backend**: `POST /assignments` (valida dueño de actividad y salón; copia contenido, material, `type/skin`, instrucciones y ajustes); `GET /assignments/me`; `GET /assignments/:id/play` (sin `correcta`, con URLs firmadas); `POST /attempts` de 3.6; `GET /classrooms/:id/progress`.
- **Web**: flujo de publicación en `Clase.jsx` sin copias; pestaña *Actividad / calificación* con TanStack Query (`refetchInterval` 15–30 s); calendario con fechas límite.
- **Móvil**: bandeja como pantalla principal; `AsignacionScreen` con material + minijuego en cualquier orden; envío a `/attempts`; quitar `/progress`.

Consulta del tablero:

```sql
SELECT u.id AS student_id, u.email,
       a.id AS assignment_id, a.due_date,
       att.score, att.total, att.late, att.submitted_at,
       CASE WHEN att.submitted_at IS NOT NULL THEN 'completado'
            WHEN a.due_date < now()           THEN 'atrasado'
            ELSE 'pendiente' END AS estado
FROM classroom_members cm
JOIN classrooms c      ON c.id = cm.classroom_id AND c.teacher_id = $2
JOIN users u           ON u.id = cm.student_id
JOIN assignments a     ON a.classroom_id = cm.classroom_id
LEFT JOIN attempts att ON att.assignment_id = a.id AND att.student_id = u.id
WHERE cm.classroom_id = $1
ORDER BY a.due_date, u.email;
```

> El estado «en progreso» solo lo conoce el móvil (progreso local). Si el profesor lo necesita, añadir un evento ligero `POST /assignments/:id/opened`.

**Criterios:** una asignación solo es visible para los miembros del salón; el tablero se actualiza sin recargar; un profesor no puede publicar ni consultar salones ajenos (prueba explícita); una entrega tardía queda marcada.

## Sprint 6 — Badges (0,5–1 semana)

Tablas `badges` y `student_badges`; listener de 3.9; reglas en lista; zona horaria de México; perfil del alumno con badges y racha en tono positivo; resumen por salón en la web sin rankings.

**Criterios:** ninguna badge negativa ni comparativa; el cálculo nunca retrasa la respuesta; una regla nueva no toca el código de intentos.

## Sprint 7 — QA, seed y demo (1–2 semanas)

- Pruebas de integración de los flujos críticos contra PostgreSQL real (registro/login, crear actividad, unirse, publicar, enviar intento, intento duplicado, acceso cruzado entre profesores).
- Formato RFC 9457 en todos los endpoints; Sentry/GlitchTip sin datos personales.
- Web: estados de carga/vacío/error en cada pantalla; responsive para proyector; una prueba E2E con Playwright (login → crear actividad → publicar).
- Móvil: dos tamaños de pantalla; prueba manual de los flujos offline.
- Seed con datos **sintéticos** (salones, actividades, alumnos) en segundos.
- Guion de demo de 5–10 minutos ensayado; backend accesible también por red local.

## Sprint 8 — Post-concurso

Chat de dudas por actividad (primero peticiones normales); autorización de tutores con `guardian_grants`; nuevos tipos (relación de columnas, completar espacios, ordenar secuencias); evaluar PowerSync + Drift; flags con OpenFeature si hacen falta; exportar badges Open Badges 3.0 si hay un caso real.

## Día del concurso

1. Backend desplegado (Railway, Render o Fly.io 🔍 planes vigentes) **y** copia local por red.
2. Congelar la versión de la demo un día antes.
3. Video corto de respaldo.
4. Solo datos sintéticos; nunca datos reales de menores.

---

# Parte 7 · Calidad: pruebas, rendimiento y observabilidad

## 7.1 Estrategia de pruebas

| Capa | Qué se prueba | Herramienta |
|---|---|---|
| Backend unitarias | Generador de códigos, validación de contenido, cálculo de puntaje (incluye respuestas repetidas), reglas de badges con zona horaria | Jest |
| Backend integración | Endpoints críticos contra PostgreSQL efímero; idempotencia; concurrencia en tutorías; acceso cruzado | Jest + Testcontainers o el compose de CI |
| Web componentes | `TemplateEditor` (límites, una correcta, ids estables), `SubirMaterial` | React Testing Library |
| Web E2E | Login → crear actividad → publicar | Playwright |
| Móvil widget | Fábrica de minijuegos, `SeleccionarObjetivoWidget`, pantalla de resultado | `flutter_test` |
| Móvil integración | Cola offline: guardar, reemplazar respuesta, sincronizar, 2xx, dueño | `integration_test` + prueba manual sin red |

Casos de prueba obligatorios del backend:
- [ ] Contraseña incorrecta → 401 (nunca 500).
- [ ] Registro con `role: "TUTOR"` → 400.
- [ ] Alumno llama a endpoint de profesor → 403.
- [ ] Profesor A consulta salón de profesor B → 403/404.
- [ ] `contentJson` con dos correctas → 400 indicando el campo.
- [ ] Intento con la misma pregunta repetida → 400.
- [ ] Mismo intento enviado dos veces → mismo resultado, una sola fila.
- [ ] Intento de otro alumno con un UUID ajeno → 409.
- [ ] Dos alumnos se unen a la misma tutoría a la vez → solo uno entra.
- [ ] `play` nunca contiene `correcta`.

## 7.2 Rendimiento y optimización

| Área | Acción | Impacto |
|---|---|---|
| Subidas | Multer en disco o streaming; objetivo: URL prefirmada directa a S3 | Evita picos de RAM con archivos de 50 MB |
| Validación | Cachear el validador compilado de Ajv por `template_id` | Menos CPU por petición |
| Base de datos | Índices de 3.3 (`classroom_members(student_id)`, `attempts(student_id)`, `media(owner_id)`) | Bandeja, badges y galería rápidas |
| Web | `React.lazy` para `CrearActividad`, `Galeria`, `Clase`; revisar el bundle con `rollup-plugin-visualizer` | Carga inicial más rápida |
| Web | Fuente alojada localmente; quitar Fredoka y Nunito | Menos peticiones, sin terceros |
| Web | Tablero con `refetchInterval` de 15–30 s y pausa cuando la pestaña no está visible (comportamiento por defecto de TanStack Query) | Menos carga en la API |
| Móvil | Hive CE (más rápido que Hive v2); cajas cifradas pequeñas | Guardado instantáneo por pregunta |
| Móvil | Assets en WebP, ≤512 px; material descargado una vez | Menos memoria y datos móviles |
| Móvil | Sincronización con intervalo mínimo | Batería |
| Material | Limitar duración y peso del video al subir; recomendar 720p | Celulares de gama baja |

## 7.3 Observabilidad

- Sentry o GlitchTip con envío de datos personales desactivado (`sendDefaultPii: false`).
- Logs sin contraseñas, tokens ni respuestas de alumnos.
- Health check con Terminus.
- Respaldo automático de PostgreSQL incluso durante el concurso.

---

# Parte 8 · Accesibilidad, privacidad y riesgos

## 8.1 Accesibilidad para TDAH

Se adoptan **WCAG 2.2** como base y **W3C COGA** (*Making Content Usable for People with Cognitive and Learning Disabilities*) como complemento. COGA es una Nota de grupo de trabajo, no un requisito de conformidad, pero describe patrones concretos: diseño claro y familiar, evitar distracciones, ayudar a recuperar el contexto, evitar barreras de memoria (como contraseñas largas) e involucrar a personas con discapacidades cognitivas en las pruebas.

Decisiones:
- Una tarea por pantalla y progreso siempre visible («Pregunta 2 de 5»).
- Retomar donde se quedó tras una interrupción.
- Retroalimentación inmediata y siempre positiva; nada punitivo.
- Sin cronómetros obligatorios.
- Respetar movimiento reducido (`prefers-reduced-motion` en web, `disableAnimations` en Flutter).
- Lectura en voz alta, tipografía legible, zonas táctiles grandes, buen contraste.
- Errores en lenguaje simple con una acción clara.
- **Paridad**: lo que tiene la web del profesor (letra, contraste) también lo tiene la app del alumno.
- Pruebas con profesores y alumnos reales durante el desarrollo.

## 8.2 Privacidad y marco legal en México

> Resumen tomado de la documentación v2 (consultado el 2 de diciembre de 2026). **No es asesoría legal.** Confirmar con el organizador del concurso o con un asesor antes de usar datos reales de menores.

- **Marco vigente**: la nueva LFPDPPP se publicó en el DOF el 20 de marzo de 2025, entró en vigor al día siguiente y abrogó la de 2010. La autoridad es la Secretaría Anticorrupción y Buen Gobierno, que sustituyó al INAI en esta materia. Última reforma registrada: 14 de noviembre de 2025.
- **Menores (reforma en trámite)**: el 20 de octubre de 2026 el Senado aprobó por unanimidad una reforma a los artículos 8, 12 y 16 y la envió a Diputados. Según las notas, exigiría consentimiento expreso y por escrito de quien ejerza la patria potestad, verificación de edad, tratamiento limitado a lo necesario, prohibición de perfilado con fines comerciales y mecanismos simples de cancelación. Al 28 de octubre seguía en Diputados. 🔍 Verificar su estado.
- **Entornos digitales seguros**: decreto publicado en el DOF el 14 de octubre de 2026 dirigido a plataformas digitales (protección por defecto, verificación de edad, clasificación de contenidos, reporte). 🔍 Verificar si aplica.

Implicaciones de ingeniería:
- **No almacenar diagnósticos.** El sistema no necesita saber que un alumno tiene TDAH. Minimización: nombre o correo, rol y progreso.
- Consentimiento del tutor registrado (quién, versión del aviso, cuándo) antes de activar la cuenta de un menor.
- Aviso de privacidad integral y simplificado, versionado.
- Acceso de tutores solo con una fila auditable en `guardian_grants`.
- Aislamiento entre profesores; campos sensibles futuros en tablas separadas con permisos estrictos.
- Retención y borrado reales a petición del tutor.
- Sin analítica de terceros, sin publicidad, sin perfiles automatizados, **sin fuentes ni scripts de terceros** en la web.
- Datos locales del móvil cifrados (Hive CE + `flutter_secure_storage`).
- Datos de demostración siempre sintéticos.

## 8.3 Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Divergencia entre el plan y el código | Sprint 4.5; clientes generados; CI que falla si `openapi.json` cambió sin regenerar |
| Punto único de falla en el backend | Health checks, `restart: unless-stopped`, respaldos |
| Pérdida de conexión en la demo | Backend también en red local y datos precargados |
| Crecimiento descontrolado del JSONB | Validar siempre contra el schema; `additionalProperties: false` |
| Fuga de datos entre profesores | Filtro por dueño en servicios + pruebas de acceso cruzado (+ RLS opcional) |
| Envíos mezclados entre alumnos en un celular compartido | `studentId` en cada envío pendiente |
| Puntaje manipulado | Validación de respuestas únicas y completas; cálculo en el backend |
| Dependencias abandonadas (casos MinIO y Hive) | Reglas de 2.3; envolver detrás de interfaces |
| Dependencia de una sola persona por rama | Documentar decisiones y revisar código entre ramas |
| Alcance excesivo | Priorizar profesor → alumno → resultado; lo experimental detrás de flags |
| Cambios legales | Revisar 8.2 en cada hito |

## 8.4 Errores comunes a evitar

- Confiar en el resultado que envía el móvil.
- Guardar multimedia en la base de datos o en memoria del servidor.
- Lógica de negocio en controladores.
- Exponer `correcta` antes de responder.
- Validar por índice en vez de por id.
- Comparar el éxito HTTP solo con `200`.
- Guardar ajustes del alumno en el navegador del profesor.
- Dar acceso a tutores sin autorización auditable.
- Postergar las pruebas hasta el final.
- Dockerizar React o Flutter para el desarrollo diario.
- Adoptar una dependencia sin revisar su mantenimiento y licencia, o reescribir algo que ya existe.

---

# Parte 9 · Backlog priorizado de mejoras

**P0** = bloquea el Sprint 5 o es un riesgo de seguridad · **P1** = necesario para la demo · **P2** = mejora de calidad o post-concurso.

| ID | Prioridad | Área | Mejora | Criterio de terminado |
|---|---|---|---|---|
| M-01 | P0 | Contrato | Añadir `id` a cada opción (`TemplateEditor`, schema, `PreguntaData`) | El backend califica por `opcionId` |
| M-02 | P0 | Contrato | Migrar el móvil de `POST /progress` a `POST /attempts` con `assignmentId` | `/progress` eliminado |
| M-03 | P0 | Contrato | `mediaUrls` → `mediaKeys` en web y backend | Ninguna URL firmada guardada en la base |
| M-04 | P0 | Backend | Validar respuestas únicas y completas en `/attempts` | Prueba de pregunta repetida → 400 |
| M-05 | P0 | Backend | Idempotencia verifica `studentId` y usa `ON CONFLICT` | Pruebas de UUID ajeno y envío doble |
| M-06 | P0 | Móvil | Cola offline ligada al `studentId` | Dos alumnos en un celular no mezclan envíos |
| M-07 | P0 | Móvil | Éxito = cualquier 2xx | El envío se borra tras un 201 |
| M-08 | P0 | Móvil | Reemplazar respuesta por `preguntaId` (Map) | Volver y cambiar no duplica |
| M-09 | P0 | Seguridad | Lista blanca de roles en `/auth/registro` | `role: "TUTOR"` → 400 |
| M-10 | P0 | Infra | MinIO → SeaweedFS con versión fijada | `docker compose up` sin MinIO |
| M-11 | P0 | Infra | Volumen anónimo `/app/node_modules` en compose | La API arranca con el código montado |
| M-12 | P1 | Funcional | `settings_json` en actividad y snapshot | El alumno ve el tamaño de letra elegido |
| M-13 | P1 | Funcional | `instructions` en actividad y snapshot | El alumno ve las instrucciones |
| M-14 | P1 | Funcional | Bandeja del alumno como pantalla principal | Lista real con estados |
| M-15 | P1 | Funcional | Minijuego y reproductor con datos reales | Sin preguntas ni URLs de prueba |
| M-16 | P1 | Funcional | Tablero del profesor | Pestaña *Actividad / calificación* con datos |
| M-17 | P1 | Funcional | Simplificar `handlePublicar` (snapshot en vez de copias) | Publicar no crea actividades duplicadas |
| M-18 | P1 | Funcional | Decidir D2/D3 y reflejarlo (tarde, reintentos) | Botón «Intentar de nuevo» coherente |
| M-19 | P1 | Móvil | Hive → Hive CE con cifrado | Dependencias `hive_ce*` |
| M-20 | P1 | Móvil | Sincronizar al abrir y al volver a primer plano | Envío sin cambio de red |
| M-21 | P1 | Accesibilidad | Ajustes móviles: letra, contraste, movimiento reducido | Pantalla de ajustes funcional |
| M-22 | P1 | Accesibilidad | Corregir textos sin acentos | Revisión de cadenas |
| M-23 | P1 | Backend | Tabla `media` con dueño | `GET /media` filtra por profesor |
| M-24 | P1 | Backend | Multer sin `memoryStorage` | Subida de 50 MB sin pico de RAM |
| M-25 | P1 | Backend | Zona horaria de México en badges | Prueba con entrega a las 19:00 |
| M-26 | P1 | Web | Orval con `apiClient` como mutator | Servicios usan funciones generadas |
| M-27 | P1 | Móvil | Modelos con swagger_parser | `PreguntaData` generado |
| M-28 | P1 | Calidad | Pruebas del checklist 7.1 | CI verde |
| M-29 | P2 | Seguridad | Refresh en cookie `httpOnly` | Sin tokens en `sessionStorage` |
| M-30 | P2 | Web | Quitar Google Fonts y alojar la fuente | Sin peticiones a terceros |
| M-31 | P2 | Backend | URL prefirmada para subir | El archivo no pasa por Nest |
| M-32 | P2 | Móvil | Descarga de material para offline | Video sin red |
| M-33 | P2 | Móvil | Assets de skins (WebP) | Sin figuras de reserva en los skins conocidos |
| M-34 | P2 | Funcional | Calendario con fechas límite | Eventos visibles |
| M-35 | P2 | Funcional | Regenerar código, quitar alumno, archivar actividad | Endpoints y botones |
| M-36 | P2 | Móvil | Errores centralizados (RFC 9457) | Un solo traductor de errores |
| M-37 | P2 | Seguridad | HTTPS obligatorio fuera de desarrollo | Build de producción sin `http://` |
| M-38 | P2 | Web | `React.lazy` y análisis del bundle | Reporte de tamaño |
| M-39 | P2 | Backend | `min_app_version` en el catálogo | Plantilla nueva oculta en app vieja |

---

# Apéndices

## Apéndice A · Registro de cambios v2 → v3

| # | Cambio | Sección |
|---|---|---|
| 1 | Se descarta adoptar `brocoders/nestjs-boilerplate`; queda como referencia | 0.3, 2.2 |
| 2 | Se conserva `TemplateEditor`; RJSF/JSON Forms pasan a «más adelante» | 2.2 |
| 3 | Nombres en español ya implementados (`PROFESOR`, `ESTUDIANTE`, `GRUPO`, `INDIVIDUAL`) | 1.1 |
| 4 | `contentJson` v3: `pregunta` + `id` de opción | 1.6 |
| 5 | Ajustes e instrucciones fuera de `contentJson`, en columnas propias y en el snapshot | 1.6, 3.3 |
| 6 | Tabla `media`, `template_id` opcional, `archived_at`, `allow_late`, `late`, índices nuevos | 3.3 |
| 7 | Envío de intentos corregido (respuestas únicas, dueño, `ON CONFLICT`, tarde) | 3.6 |
| 8 | Ajv2019 obligatorio para `minContains`/`maxContains` | 3.5 |
| 9 | Compose corregido: `node_modules`, comando de SeaweedFS sin `weed`, versión fijada | 3.11 |
| 10 | Cola offline ligada al alumno, `Map` de respuestas, éxito 2xx, sincronizar al abrir | 5.6 |
| 11 | Hive CE con cifrado; swagger_parser en vez de swagger_to_dart; Orval en modo axios | 2.2 |
| 12 | Accesibilidad móvil y paridad con la web | 5.9, 8.1 |
| 13 | Nuevo Sprint 4.5 de alineación | Parte 6 |
| 14 | Backlog priorizado M-01…M-39 | Parte 9 |

## Apéndice B · Correcciones heredadas de v1 → v2 (resumen)

Ejemplo JSON con respuesta incorrecta corregido; `UNIQUE (type, skin)` en plantillas; `attempts`/`attempt_answers` ligados a la asignación; búsqueda por id; consulta del tablero con dueño; badges asíncronas; `crypto.randomInt` y UNIQUE global en códigos; snapshot por asignación; UUID del intento generado en el cliente; compose sin `version`, con healthcheck y sin credenciales fijas; Hive original sustituido; sección legal concreta; acceso del alumno como decisión abierta.

## Apéndice C · Glosario

| Término | Definición |
|---|---|
| Plantilla | Definición reutilizable y de solo lectura de un minijuego (`type` + `skin` + JSON Schema) |
| Actividad | Copia editable de una plantilla con contenido, material, instrucciones y ajustes del profesor |
| Asignación | Publicación de una actividad en un salón con fecha límite y snapshot |
| Snapshot | Copia inmutable tomada al publicar |
| Intento | Resultado de un alumno sobre una asignación, con detalle por pregunta |
| Salón / Tutoría | Grupo con código único / salón de un solo alumno |
| `type` / `skin` | Mecánica de interacción / tema visual |
| JSON Schema | Estándar para describir y validar la forma de un JSON |
| JSONB | Tipo de PostgreSQL que guarda JSON indexable |
| Idempotencia | Repetir una operación produce el mismo resultado sin duplicar efectos |
| JWT | Token firmado para autenticación sin sesión de servidor |
| RBAC | Control de acceso basado en roles |
| RLS | Row Level Security: reglas de acceso por fila en PostgreSQL |
| OpenAPI | Especificación estándar de una API REST; permite generar clientes |
| Mutator (Orval) | Función propia que Orval usa para hacer las peticiones (aquí, el `apiClient`) |
| URL prefirmada | URL temporal que permite subir o leer un objeto en S3 sin credenciales |
| RFC 9457 | Estándar de formato de errores HTTP (`application/problem+json`) |
| Feature flag | Interruptor para activar una función sin desplegar código |

## Apéndice D · Fuentes

**Consultadas el 5 de diciembre de 2026 (revisión de repositorios):**
- brocoders/nestjs-boilerplate — https://github.com/brocoders/nestjs-boilerplate
- react-jsonschema-form (releases) — https://newreleases.io/project/github/rjsf-team/react-jsonschema-form/release/v6.10.1
- JSON Forms (@jsonforms/react) — https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/@jsonforms%2Freact
- Hive CE — https://pub.dev/packages/hive_ce · https://pub.dev/documentation/hive_ce/2.24.0/ · https://pub.dev/documentation/hive_ce/2.8.0
- hive_ce_flutter — https://pub.dev/packages/hive_ce_flutter/score
- Orval — https://docsearch.algolia.com/mcp/docs/repo/orval-labs/orval · https://classic.yarnpkg.com/en/package/orval
- SeaweedFS — https://raw.githubusercontent.com/chrislusf/seaweedfs/master/README.md · https://gitea.mediatoday.ru/viaprog/seaweedfs/wiki/Getting-Started · https://railway.com/deploy/seaweedfs.md
- Estado de MinIO — https://ca.unraid.net/apps/seaweedfs-0f9mbrl17bnwv1
- swagger_parser — https://pub.dev/documentation/swagger_parser/1.44.1/
- openapi_retrofit_generator — https://pub.dev/documentation/openapi_retrofit_generator/latest/
- swagger_to_dart — https://pub.dev/documentation/swagger_to_dart/5.0.0/
- Drift — https://pub.dev/documentation/drift/2.35.3/
- flutter_tts — https://packages.ecosyste.ms/registries/pub.dev/packages/flutter_tts/versions
- just_audio — https://packages.ecosyste.ms/registries/pub.dev/packages/just_audio/versions

**Heredadas de la v2 (consultadas el 2 de diciembre de 2026):**
- H5P para Node.js — https://lumieducation.github.io/H5P-Nodejs-library/documents/Overview.html
- PowerSync — https://github.com/powersync-ja
- Flutter, almacenamiento local — https://docs.flutter.dev/get-started/fwe/local-caching
- Open Badges 3.0 — https://www.imsglobal.org/spec/ob/v3p0/impl
- Kolibri — https://learningequality.org/kolibri/
- W3C COGA — https://www.w3.org/TR/coga-usable/
- LFPDPPP vigente — https://www.diputados.gob.mx/LeyesBiblio/ref/lfpdppp.htm
- Nueva LFPDPPP y autoridad — https://www.ey.com/content/dam/ey-unified-site/ey-com/es-mx/technical/tax/documents/ey-law-flash-nueva-lfpdppp.pdf
- Reforma sobre menores — https://www.canaldelcongreso.gob.mx/noticias/10333 · https://acsan.mx/proteccion-datos-menores-reforma-mexico/
- SIPINNA — https://www.gob.mx/sipinna/articulos/posicionamiento-sobre-reforma-aprobada-por-el-senado-sobre-proteccion-datos-personales-de-ninas-ninos-y-adolescentes-en-entornos-digitales

**Mencionadas por conocimiento general, sin fuente consultada (verificar antes de adoptar):** RFC 9457, Ajv, TanStack Query, Testcontainers, Playwright, Sentry, GlitchTip, OpenFeature, Unleash, GrowthBook, BullMQ, Uppy, Radix UI, React Aria, rollup-plugin-visualizer.
