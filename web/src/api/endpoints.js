// Capa de API escrita a mano según CONTRATO-API.md.
// Sustituir por ./generado.ts (Orval, `npm run api:generar`) cuando exista
// ../backend/openapi.json. Misma forma: funciones que usan el mutator `apiRequest`.
import { apiRequest } from '../services/orvalMutator';

export const crearSalon = (data) => apiRequest({ url: '/classrooms', method: 'POST', data });
export const listarMisSalones = () => apiRequest({ url: '/classrooms/mine', method: 'GET' });
export const listarMiembros = (id) => apiRequest({ url: `/classrooms/${id}/members`, method: 'GET' });
export const regenerarCodigoSalon = (id) => apiRequest({ url: `/classrooms/${id}/regenerate-code`, method: 'POST' });
export const quitarMiembroSalon = (id, studentId) =>
  apiRequest({ url: `/classrooms/${id}/members/${studentId}`, method: 'DELETE' });
export const obtenerProgresoSalon = (id) => apiRequest({ url: `/classrooms/${id}/progress`, method: 'GET' });
export const obtenerBadgesSalon = (id) => apiRequest({ url: `/classrooms/${id}/badges-summary`, method: 'GET' });

export const listarPlantillas = () => apiRequest({ url: '/templates', method: 'GET' });
export const listarActividades = () => apiRequest({ url: '/activities', method: 'GET' });
export const obtenerActividadPorId = (id) => apiRequest({ url: `/activities/${id}`, method: 'GET' });
export const crearActividadApi = (data) => apiRequest({ url: '/activities', method: 'POST', data });
export const editarActividadApi = (id, data) => apiRequest({ url: `/activities/${id}`, method: 'PATCH', data });
export const archivarActividadApi = (id) => apiRequest({ url: `/activities/${id}/archive`, method: 'POST' });

export const listarMedia = () => apiRequest({ url: '/media', method: 'GET' });
export const renombrarMedia = (key, name) => apiRequest({ url: `/media/${encodeURIComponent(key)}`, method: 'PATCH', data: { name } });
export const borrarMedia = (key) => apiRequest({ url: `/media/${encodeURIComponent(key)}`, method: 'DELETE' });
export const subirMedia = (formData, { onUploadProgress, signal } = {}) =>
  apiRequest({
    url: '/media/upload',
    method: 'POST',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 10 * 60_000,
    onUploadProgress,
    signal,
  });

// TODO: migrar al cliente generado por orval cuando /media/link esté en openapi.json.
export const crearEnlaceMedia = (data) => apiRequest({ url: '/media/link', method: 'POST', data });

export const crearAsignacion = (data) => apiRequest({ url: '/assignments', method: 'POST', data });
export const obtenerSalud = () => apiRequest({ url: '/health', method: 'GET' });
