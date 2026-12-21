import * as api from '../api/endpoints';

export const listarMaterial = () => api.listarMedia();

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

export const anadirEnlace = (url, name) => api.crearEnlaceMedia(name ? { url, name } : { url });
