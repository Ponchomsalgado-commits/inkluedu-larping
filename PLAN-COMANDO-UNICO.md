# Plan: comando único para prender y apagar InkluEdu

Estado: **implementado** en `inicio.ps1` y `emergencia.ps1` (raíz del proyecto), escritos pero aún sin probar de punta a punta. Hoy se levanta a mano con `setup.ps1` + `npm run dev` + `flutter run` (ver `SETUP.md`).

## `inicio.ps1`
Uso: `.\inicio.ps1 [-Movil chrome|emulador|telefono|ninguno]` (por omisión `chrome`).

1. Comprueba que Docker Desktop esté en marcha. Si no, lo abre y espera (máx. 2 min) o avisa con un mensaje claro.
2. Corre `setup.ps1` (crea `.env`, levanta API 3100, Postgres 5433, S3 8333, siembra datos, espera `/health`).
3. Si faltan dependencias de la web, `npm install` en `web/`.
4. Abre la web (`npm run dev`, puerto 5174) en una ventana propia.
5. Lanza el móvil según `-Movil` con el `API_URL` correcto:
   - `chrome` → `http://localhost:3100`
   - `emulador` → `http://10.0.2.2:3100`
   - `telefono` → detecta la IP Wi‑Fi del PC (`http://<IP>:3100`) y avisa si el puerto 3100 no está abierto en el firewall.
6. Guarda los PID de lo que lanzó en `.inklu-procesos.json` (ignorado por git).
7. Imprime un resumen: URLs, cuentas de demo (`profe@demo.test` / `Demo12345`) y cómo apagar.

## `emergencia.ps1`
- **Sin parámetros**: apaga. Cierra solo los procesos listados en `.inklu-procesos.json` (y sus hijos) y corre `docker compose down`.
- **`-Reiniciar`**: apaga y vuelve a llamar a `inicio.ps1` con el mismo destino de móvil.
- **`-Limpio`**: `docker compose down -v` + `up -d --build -V` (borra datos y volúmenes; para dependencias viejas del contenedor). Pide confirmación escrita antes de borrar datos.
- **`-CerrarDocker`** (opcional): además cierra Docker Desktop. Por omisión **no** lo cierra.
- Nunca mata procesos que no haya registrado `inicio.ps1`.

## Reglas comunes
- Idempotente: correr `inicio.ps1` dos veces no duplica nada (si el puerto ya responde, lo reutiliza).
- Cada paso imprime qué hace y falla con un mensaje accionable.
- Las pruebas del backend usan su propio Postgres (55432) y no forman parte de este flujo.

## Decisiones pendientes del usuario
1. Destino de móvil habitual (se asume `chrome` hasta que se diga otro).
2. Si el apagado debe cerrar también Docker Desktop (se asume que **no**).
