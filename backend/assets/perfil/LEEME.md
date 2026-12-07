# Fotos y banners de perfil

Solo el desarrollador puede añadir imágenes aquí (por código o montando esta carpeta en el contenedor).
La API **no tiene ninguna ruta para subir imágenes**: los alumnos únicamente eligen entre lo que haya en esta carpeta.

## Cómo añadir una imagen

Copia el archivo con el nombre exacto de su espacio:

| Tipo | Carpeta | Nombres válidos | Cantidad por defecto |
|---|---|---|---|
| Foto de perfil | `avatares/` | `avatar-01.png` … `avatar-20.png` | 20 (`PERFIL_AVATARES`) |
| Banner | `banners/` | `banner-01.png` … `banner-10.png` | 10 (`PERFIL_BANNERS`) |

- Formatos: `.png`, `.webp`, `.jpg`, `.jpeg` (no SVG, por seguridad).
- Fotos: cuadradas, mínimo 256×256 px, recomendado 512×512. Banners: 3:1, p. ej. 1200×400.
- Peso recomendado: menos de 300 KB cada una (la app las baja por red móvil).
- Un espacio sin archivo aparece **en blanco y no se puede elegir**. En cuanto copies el archivo, aparece sin reiniciar la API ni tocar código.
- Para reemplazar una imagen, sobrescribe el archivo: las apps la actualizan solas (la URL lleva la fecha de modificación).

## Con Docker

En desarrollo, `backend/` ya está montado en el contenedor: basta copiar los archivos aquí.
En producción la carpeta se incluye en la imagen; para cambiarla sin reconstruir, monta un volumen de solo lectura:

```yaml
    volumes:
      - ./mis-perfiles:/app/assets/perfil:ro
```

Más espacios: `PERFIL_AVATARES=30` y `PERFIL_BANNERS=15` en `.env`.
