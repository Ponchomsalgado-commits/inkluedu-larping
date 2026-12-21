export const MAX_BYTES = 50 * 1024 * 1024;
export const EXTENSIONES = ['pdf', 'docx', 'txt', 'png', 'jpg', 'jpeg', 'webp', 'mp4', 'mp3', 'm4a', 'wav'];

export const extensionDe = (nombre = '') => (nombre.includes('.') ? nombre.split('.').pop().toLowerCase() : '');

export function tipoDeMaterial(item) {
  const ct = item?.contentType || '';
  const ext = extensionDe(item?.name);
  if (ct === 'text/uri-list') return 'enlace';
  if (ct === 'text/html' || ext === 'docx') return 'word';
  if (ct.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'imagen';
  if (ct.startsWith('video/') || ['mp4'].includes(ext)) return 'video';
  if (ct.startsWith('audio/') || ['mp3', 'm4a', 'wav'].includes(ext)) return 'audio';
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

export const ICONO_TIPO = { imagen: '🖼️', video: '🎬', audio: '🎵', word: '📝', enlace: '🔗', documento: '📄' };

export const AYUDA_FORMATOS = 'Word (.docx) se convierte automáticamente; para PowerPoint o Excel sube un PDF.';

/** Solo http/https. @returns {string|null} URL normalizada o null */
export function urlSegura(texto) {
  try {
    const u = new URL(String(texto || '').trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}
