# Diseño "Calma" · reglas para web (React) y móvil (Flutter)

Una sola identidad visual para las dos apps. Los valores viven en `tokens.json`
(colores, radios, espacios, tipografía, movimiento). Nunca pongas un color, radio o tamaño "a ojo":
usa el token (`var(--primario)` en web, `Paleta`/`Tokens` en Flutter).
Tras editar `tokens.json`: `node design/generar-tokens.mjs`.

## Para quién
Alumnos con TDAH (móvil) y sus profesores (web). Cada decisión reduce carga cognitiva y distracciones.

## Reglas
1. **Una tarea por pantalla y una acción principal.** Un solo botón relleno (primario) por pantalla; lo demás
   es secundario (`btn-sec` / `OutlinedButton`) o texto.
2. **Lo siguiente, primero.** En la bandeja del alumno destaca "Tu siguiente actividad" arriba; el resto, debajo y más discreto.
3. **Pocas cosas a la vista.** Máximo ~5 destinos de navegación, siempre con icono **y** etiqueta de texto
   (nunca iconos solos). Agrupa ajustes; no los repartas por la cabecera.
4. **Estado = icono + color + texto** (completada/pendiente/atrasada). Nunca solo color.
5. **Tono positivo y calmado.** Sin rojo agresivo ni lenguaje de castigo; "Atrasada" se muestra en ámbar/aviso, no en alarma,
   salvo errores reales. Cero rankings ni comparaciones entre alumnos.
6. **Objetivos táctiles ≥ 52 px** (`objetivoTactil`), espaciado generoso (`esp*`), texto base 17 px, interlineado 1.5, Atkinson Hyperlegible.
7. **Respuesta inmediata**: al presionar, feedback visible en <100 ms (escala `presion` 0.97). Transiciones cortas (`movRapido` 120 ms /
   `movNormal` 220 ms, curva `curva`). Nada de animaciones largas, parpadeos ni auto-reproducción.
8. **Movimiento reducido y alto contraste** siempre respetados (web: `prefers-reduced-motion` y `data-contraste='alto'`;
   Flutter: `MediaQuery.disableAnimations` y `Paleta.alto`). Con movimiento reducido no hay escalas ni deslizamientos: solo cambio de estado.
9. **Progreso visible** ("Pregunta 2 de 5"), sin cronómetros obligatorios, retomar donde se quedó.
10. **Errores en lenguaje simple con una acción clara** ("Reintentar"). Estados vacíos amables que dicen qué hacer.
11. **Privacidad**: no mostrar correos de alumnos en la web del profesor; sin fuentes ni scripts de terceros.

## Fotos y banners de perfil (alumno)
- El alumno elige entre **20 fotos y 10 banners** del catálogo del servidor (`GET /api/v1/profile/catalog`).
  **Nunca sube imágenes**; solo el desarrollador las añade en `backend/assets/perfil/` (ver su `LEEME.md`).
- Espacios sin imagen (`available: false`) se muestran **en blanco** (círculo/rectángulo suave con borde discontinuo y el número),
  no se pueden elegir y se anuncian como "Espacio vacío".
- Imagen: `GET {API}/api/v1/profile/assets/{id}?v={version}` (pública). Si falla la carga, mostrar la inicial del nombre.
- Elegir: `PUT /api/v1/profile/me` con `{ avatarId?, bannerId? }` (`null` quita la elección). Solo rol ESTUDIANTE.
- El usuario (`user`) trae `avatarId` y `bannerId` (o `null`) en login/registro y en `GET /api/v1/profile/me`.
- En la web, el profesor ve la foto de cada alumno (`avatarId` en miembros y tablero), sin poder cambiarla.
