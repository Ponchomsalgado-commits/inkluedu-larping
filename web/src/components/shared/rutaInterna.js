/** Devuelve `destino` solo si es una ruta interna segura; si no, `porDefecto`. */
export function rutaInterna(destino, porDefecto = '/actividades') {
  if (typeof destino !== 'string' || !destino) return porDefecto;
  if (!destino.startsWith('/') || destino.startsWith('//') || destino.includes('\\')) return porDefecto;
  if (/[\u0000-\u001f]/.test(destino) || /^\/[a-z][a-z0-9+.-]*:/i.test(destino)) return porDefecto;
  return destino;
}
