import * as api from '../api/endpoints';

export const listarMaterial = () => api.listarMedia();
/** Quita el archivo de «Mi material»; las actividades que ya lo usan lo conservan. */
export const borrarMaterial = (key) => api.borrarMedia(key);

export function subirMaterial(file, { onProgress, signal } = {}) {
  const fd = new FormData();
  fd.append('file', file);
  return api.subirMedia(fd, {
    signal,
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
}
