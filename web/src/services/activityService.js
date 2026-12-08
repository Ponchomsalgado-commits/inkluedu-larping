import * as api from '../api/endpoints';
import { apiRequest } from './orvalMutator';

// Los errores se propagan: la UI decide cómo mostrarlos (nunca se oculta con []).
export const obtenerPlantillas = () => api.listarPlantillas();
/** Biblioteca del profesor. `archivadas: true` devuelve solo las archivadas. */
export const obtenerMisActividades = ({ archivadas = false } = {}) =>
  apiRequest({ url: '/activities', method: 'GET', params: { archived: archivadas } });
export const obtenerActividad = (id) => api.obtenerActividadPorId(id);

const cuerpo = ({ templateId, title, contentJson, mediaKeys, instructions, settings }) => ({
  ...(templateId ? { templateId } : {}),
  title,
  ...(contentJson ? { contentJson } : {}),
  mediaKeys: mediaKeys || [],
  ...(instructions !== undefined ? { instructions } : {}),
  ...(settings ? { settings } : {}),
});

export const crearActividad = (datos) => api.crearActividadApi(cuerpo(datos));
export const editarActividad = (id, datos) => api.editarActividadApi(id, cuerpo(datos));
/** «Borrar» = archivar. Lo ya publicado no cambia. */
export const archivarActividad = (id) => api.archivarActividadApi(id);
export const restaurarActividad = (id) => apiRequest({ url: `/activities/${id}/unarchive`, method: 'POST' });
export const duplicarActividad = (id) => apiRequest({ url: `/activities/${id}/duplicate`, method: 'POST' });
// Publicar = POST /assignments (el backend congela el snapshot; no se crean copias).
export const publicarActividad = ({ activityId, classroomId, dueDate, allowLate = true }) =>
  api.crearAsignacion({ activityId, classroomId, dueDate, allowLate });
