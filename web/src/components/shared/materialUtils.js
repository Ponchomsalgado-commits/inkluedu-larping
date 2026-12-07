export const MAX_BYTES = 50 * 1024 * 1024;
export const EXTENSIONES = ['pdf', 'txt', 'png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'mp3', 'm4a', 'ogg', 'wav'];

export const extensionDe = (nombre = '') => (nombre.includes('.') ? nombre.split('.').pop().toLowerCase() : '');

export function tipoDeMaterial(item) {
  const ct = item?.contentType || '';
  const ext = extensionDe(item?.name);
  if (ct.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'imagen';
  if (ct.startsWith('video/') || ['mp4', 'webm'].includes(ext)) return 'video';
  if (ct.startsWith('audio/') || ['mp3', 'm4a', 'ogg', 'wav'].includes(ext)) return 'audio';
  return 'documento';
}

export function formatearTamano(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** @returns {string|null} mensaje de error o null si es válido */
export function validarArchivo(file, maxBytes = MAX_BYTES) {
  if (!file) return 'No se eligió ningún archivo.';
  if (!EXTENSIONES.includes(extensionDe(file.name))) {
    return `«${file.name}»: formato no permitido. Usa ${EXTENSIONES.join(', ')}.`;
  }
  if (file.size <= 0) return `«${file.name}» está vacío.`;
  if (file.size > maxBytes) return `«${file.name}» pesa ${formatearTamano(file.size)}; el máximo es ${formatearTamano(maxBytes)}.`;
  return null;
}
